// Bring skills in from GitHub or from uploaded files. Everything lands in a quarantine
// folder first, gets scanned, and is only copied into the library when the owner picks it.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { P, HttpError, rid, readJson, writeJson, parseFrontmatter, stringifyFrontmatter, slugify,
  safeJoin, listFiles, isProbablyText, writeText } from './util.js';
import { findSkillDirs, setEnabled, getSkill } from './skills.js';
const run = promisify(execFile);

const RISKS = [
  [/\brm\s+-[a-z]*r[a-z]*f|\brm\s+-[a-z]*f[a-z]*r/i, 'Deletes files recursively'],
  [/\b(curl|wget)\b[^\n|]*\|\s*(ba|z)?sh\b/i, 'Downloads and runs a script'],
  [/\b(curl|wget|fetch\(|requests\.(get|post)|axios|http\.request|urllib)/i, 'Makes network calls'],
  [/~\/\.ssh|id_rsa|\.aws\/credentials|\.netrc/i, 'Touches SSH or cloud credentials'],
  [/\bsecurity\s+(find|dump)-|keychain/i, 'Reads the macOS keychain'],
  [/(^|[^\w])\.env\b|process\.env|os\.environ|\$\{?[A-Z_]*(TOKEN|KEY|SECRET|PASSWORD)/, 'Reads environment variables or secrets'],
  [/\bsudo\b/, 'Uses sudo'],
  [/(^|[^.\w])(eval|exec|execSync|spawn)\s*\(|child_process|subprocess\.|os\.system|new Function\(/, 'Runs arbitrary code or commands'],
  [/base64\s+(-d|--decode)|atob\(/i, 'Decodes hidden (base64) content'],
  [/chmod\s+\+x|chmod\s+7/i, 'Makes files executable'],
  [/git\s+push|npm\s+publish/i, 'Publishes or pushes code'],
  [/--dangerously-skip-permissions|bypassPermissions/i, 'Turns off Claude permission checks'],
];

function scanFile(full, rel) {
  const flags = [];
  let buf;
  try { buf = fs.readFileSync(full); } catch { return flags; }
  if (!isProbablyText(buf)) {
    if (/\.(sh|py|js|mjs|ts|rb|pl|exe|bin|dylib|so)$/i.test(rel) || buf.length > 0) {
      if (!/\.(png|jpe?g|gif|webp|svg|ico|mp3|wav|mp4|mov|woff2?|ttf|otf|pdf)$/i.test(rel)) {
        flags.push({ file: rel, line: 0, text: '(binary file)', why: 'Binary file that cannot be reviewed as text' });
      }
    }
    return flags;
  }
  const text = buf.toString('utf8');
  const lines = text.split('\n');
  // Minified bundles (e.g. gsap.min.js) cannot be read line by line: flag once instead of per match.
  if (/\.min\.(js|css)$/i.test(rel) || lines.some((l) => l.length > 2000)) {
    return [{ file: rel, line: 0, text: `(minified, ${Math.round(buf.length / 1024)} KB)`, why: 'Minified code that cannot be reviewed by eye; prefer the official package' }];
  }
  lines.forEach((ln, i) => {
    for (const [re, why] of RISKS) {
      if (re.test(ln)) { flags.push({ file: rel, line: i + 1, text: ln.trim().slice(0, 200), why }); break; }
    }
  });
  return flags.slice(0, 50);
}

function describeCandidates(repoDir, scopeDir) {
  return findSkillDirs(scopeDir, 7).map((dir) => {
    const { data } = parseFrontmatter(fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8'));
    const files = listFiles(dir, { max: 300 });
    const flags = files.flatMap((f) => scanFile(path.join(dir, f.path), f.path));
    return {
      relPath: path.relative(repoDir, dir).split(path.sep).join('/') || '.',
      name: slugify(data.name || path.basename(dir)) || path.basename(dir),
      description: String(data.description || '').trim(),
      files, flags,
      hasScripts: files.some((f) => /\.(sh|py|js|mjs|ts|rb)$/i.test(f.path)),
    };
  });
}

/** Accepts github.com/owner/repo, .../tree/<ref>/<path>, .../blob/<ref>/<path>/SKILL.md, or owner/repo. */
export function parseGithubUrl(input) {
  let s = String(input || '').trim().replace(/\.git$/, '').replace(/\/$/, '');
  if (/^[\w.-]+\/[\w.-]+$/.test(s)) s = `https://github.com/${s}`;
  const m = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+)(?:\/(tree|blob)\/([^/]+)(?:\/(.*))?)?$/.exec(s);
  if (!m) throw new HttpError(400, 'That does not look like a GitHub link (expected github.com/owner/repo…).');
  const [, owner, repo, kind, ref, rest] = m;
  let subpath = rest || '';
  if (kind === 'blob' && subpath) subpath = path.posix.dirname(subpath);
  if (subpath === '.') subpath = '';
  return { owner, repo, ref: ref || null, subpath, repoUrl: `https://github.com/${owner}/${repo}.git` };
}

export async function importFromGithub(url) {
  const g = parseGithubUrl(url);
  const id = `gh-${g.owner}-${g.repo}-${rid(4)}`.toLowerCase();
  const qdir = path.join(P.quarantine, id);
  const repoDir = path.join(qdir, 'repo');
  fs.mkdirSync(qdir, { recursive: true });
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0' };
  const clone = async (ref) => run('git', ['clone', '--depth', '1', '--quiet', ...(ref ? ['--branch', ref] : []), g.repoUrl, repoDir],
    { timeout: 120000, env });
  try {
    await clone(g.ref);
  } catch (e) {
    if (!g.ref) { await fsp.rm(qdir, { recursive: true, force: true }); throw new HttpError(400, `Could not clone ${g.repoUrl}: ${String(e.stderr || e.message).trim()}`); }
    // Ref might contain slashes (e.g. feature/x); fall back to the default branch.
    await fsp.rm(repoDir, { recursive: true, force: true });
    try { await clone(null); } catch (e2) {
      await fsp.rm(qdir, { recursive: true, force: true });
      throw new HttpError(400, `Could not clone ${g.repoUrl}: ${String(e2.stderr || e2.message).trim()}`);
    }
  }
  const { stdout } = await run('git', ['-C', repoDir, 'rev-parse', 'HEAD']);
  const commit = stdout.trim();
  const scope = g.subpath ? safeJoin(repoDir, g.subpath) : repoDir;
  if (!fs.existsSync(scope)) throw new HttpError(400, `Folder "${g.subpath}" not found in the repo.`);
  const meta = {
    id, source: 'github', url, ...g, sha: commit, createdAt: new Date().toISOString(),
    plugin: fs.existsSync(path.join(repoDir, '.claude-plugin', 'plugin.json')),
    marketplace: fs.existsSync(path.join(repoDir, '.claude-plugin', 'marketplace.json')),
    candidates: describeCandidates(repoDir, scope),
  };
  writeJson(path.join(qdir, 'meta.json'), meta);
  return meta;
}

/** files: [{ path: 'my-skill/SKILL.md', base64 }] from a file picker, folder picker or a .zip. */
export async function importFromUpload(files) {
  if (!Array.isArray(files) || !files.length) throw new HttpError(400, 'No files received.');
  const id = `up-${rid(6)}`;
  const qdir = path.join(P.quarantine, id);
  const repoDir = path.join(qdir, 'repo');
  fs.mkdirSync(repoDir, { recursive: true });
  for (const f of files) {
    const rel = String(f.path || f.name || '').replace(/^\/+/, '');
    if (!rel) continue;
    const dest = safeJoin(repoDir, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, Buffer.from(f.base64 || '', 'base64'));
  }
  // Unpack zips.
  for (const f of listFiles(repoDir)) {
    if (/\.zip$/i.test(f.path)) {
      const zp = path.join(repoDir, f.path);
      const out = path.join(repoDir, f.path.replace(/\.zip$/i, ''));
      await run('unzip', ['-q', '-o', zp, '-d', out], { timeout: 60000 });
      fs.rmSync(zp);
      fs.rmSync(path.join(out, '__MACOSX'), { recursive: true, force: true });
    }
  }
  // Loose markdown files with no SKILL.md: treat each as a one-file skill.
  if (!findSkillDirs(repoDir, 7).length) {
    for (const f of listFiles(repoDir).filter((x) => /\.md$/i.test(x.path))) {
      const full = path.join(repoDir, f.path);
      const text = fs.readFileSync(full, 'utf8');
      const { data, body } = parseFrontmatter(text);
      const name = slugify(data.name || path.basename(f.path, '.md')) || `skill-${rid(3)}`;
      const firstLine = body.split('\n').find((l) => l.trim() && !l.startsWith('#'))?.trim() || '';
      const dir = path.join(repoDir, '_skills', name);
      writeText(path.join(dir, 'SKILL.md'), stringifyFrontmatter({
        name, description: data.description || firstLine.slice(0, 200) || `Uploaded skill ${name}`,
      }, body));
      fs.rmSync(full);
    }
  }
  const meta = {
    id, source: 'upload', createdAt: new Date().toISOString(),
    candidates: describeCandidates(repoDir, repoDir),
  };
  writeJson(path.join(qdir, 'meta.json'), meta);
  return meta;
}

export function getImport(id) {
  if (!/^[\w-]+$/.test(id)) throw new HttpError(400, 'Bad import id');
  const meta = readJson(path.join(P.quarantine, id, 'meta.json'));
  if (!meta) throw new HttpError(404, 'Import not found (it may have been installed or discarded).');
  return meta;
}

export function readImportFile(id, rel) {
  getImport(id);
  const p = safeJoin(path.join(P.quarantine, id, 'repo'), rel);
  const buf = fs.readFileSync(p);
  if (!isProbablyText(buf)) return { binary: true, size: buf.length };
  return { content: buf.toString('utf8').slice(0, 300_000) };
}

export async function installImport(id, { picks = [], enable = true } = {}) {
  const meta = getImport(id);
  const repoDir = path.join(P.quarantine, id, 'repo');
  const chosen = meta.candidates.filter((c) => picks.includes(c.relPath));
  if (!chosen.length) throw new HttpError(400, 'Pick at least one skill to install.');
  const installed = [];
  for (const c of chosen) {
    const src = safeJoin(repoDir, c.relPath);
    const dest = meta.source === 'github'
      ? path.join(P.library, 'vendor', meta.owner, `${meta.repo}@${meta.sha.slice(0, 7)}`, c.name)
      : path.join(P.library, 'core', c.name);
    if (fs.existsSync(dest)) throw new HttpError(409, `${path.relative(P.root, dest)} already exists. Delete it first or rename the skill.`);
    await fsp.cp(src, dest, { recursive: true, filter: (s) => !s.split(path.sep).includes('.git') });
    writeJson(path.join(dest, '.origin.json'), meta.source === 'github' ? {
      source: 'github', url: meta.url, repoUrl: meta.repoUrl, owner: meta.owner, repo: meta.repo,
      ref: meta.ref, path: c.relPath, sha: meta.sha, importedAt: new Date().toISOString(),
      flagsAtImport: c.flags.length,
    } : { source: 'upload', importedAt: new Date().toISOString(), flagsAtImport: c.flags.length });
    const skillId = path.relative(P.library, dest).split(path.sep).join('/');
    let enableError = null;
    if (enable) { try { setEnabled(skillId, true); } catch (e) { enableError = e.message; } }
    installed.push({ ...getSkill(skillId), enableError });
  }
  await discardImport(id);
  return { installed };
}

export async function discardImport(id) {
  getImport(id);
  await fsp.rm(path.join(P.quarantine, id), { recursive: true, force: true });
  return { ok: true };
}

export function quarantineDir(id) { getImport(id); return path.join(P.quarantine, id, 'repo'); }
