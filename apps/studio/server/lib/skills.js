import fs from 'node:fs';
import path from 'node:path';
import { P, HttpError, parseFrontmatter, stringifyFrontmatter, readJson, writeText, assertSlug, slugify,
  safeJoin, trash, listFiles, isProbablyText } from './util.js';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);

/** Find every folder under `dir` that holds a SKILL.md (not descending into skills). */
export function findSkillDirs(dir, depth = 6) {
  const out = [];
  const walk = (d, lvl) => {
    if (lvl > depth) return;
    let ents = [];
    try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    if (ents.some((e) => e.isFile() && e.name === 'SKILL.md')) { out.push(d); return; }
    for (const e of ents) {
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      const full = path.join(d, e.name);
      let isDir = e.isDirectory();
      if (e.isSymbolicLink()) { try { isDir = fs.statSync(full).isDirectory(); } catch { isDir = false; } }
      if (isDir) walk(full, lvl + 1);
    }
  };
  walk(dir, 0);
  return out;
}

function readSkill(dir, source) {
  const text = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8');
  const { data, body } = parseFrontmatter(text);
  const name = String(data.name || path.basename(dir));
  const id = source === 'user' ? `user:${name}` : source === 'project' ? `project:${name}`
    : path.relative(P.library, dir).split(path.sep).join('/');
  return {
    id, name, source,
    description: String(data.description || '').trim(),
    path: dir,
    bodyPreview: body.trim().slice(0, 400),
    origin: readJson(path.join(dir, '.origin.json')),
    fileCount: listFiles(dir, { max: 200 }).length,
    readOnly: source === 'user',
  };
}

function enabledMap() {
  const map = {};
  let ents = [];
  try { ents = fs.readdirSync(P.enabledSkillsDir, { withFileTypes: true }); } catch { return map; }
  for (const e of ents) {
    const full = path.join(P.enabledSkillsDir, e.name);
    if (e.isSymbolicLink()) {
      try { map[e.name] = fs.realpathSync(full); } catch { map[e.name] = null; }
    }
  }
  return map;
}

export function listSkills(agents = []) {
  const enabled = enabledMap();
  const skills = [];
  for (const src of ['core', 'learned', 'vendor']) {
    for (const d of findSkillDirs(path.join(P.library, src))) {
      try { skills.push(readSkill(d, src)); } catch { /* unreadable skill */ }
    }
  }
  // Skills placed straight in .claude/skills (real folders, not our symlinks).
  try {
    for (const e of fs.readdirSync(P.enabledSkillsDir, { withFileTypes: true })) {
      const full = path.join(P.enabledSkillsDir, e.name);
      if (e.isDirectory() && fs.existsSync(path.join(full, 'SKILL.md'))) skills.push(readSkill(full, 'project'));
    }
  } catch { /* none */ }
  // The user's own skills (~/.claude/skills): available to every session, read-only here.
  for (const d of findSkillDirs(P.userSkills, 1)) {
    try { skills.push(readSkill(d, 'user')); } catch { /* skip */ }
  }
  for (const s of skills) {
    const real = (() => { try { return fs.realpathSync(s.path); } catch { return s.path; } })();
    s.enabled = s.source === 'user' || s.source === 'project' || enabled[s.name] === real;
    s.nameTaken = !s.enabled && enabled[s.name] !== undefined;
    s.usedBy = agents.filter((a) => (a.skills || []).includes(s.name)).map((a) => a.name);
  }
  return skills;
}

export function getSkill(id) {
  const s = listSkills().find((x) => x.id === id);
  if (!s) throw new HttpError(404, `Skill not found: ${id}`);
  return s;
}

export function skillFiles(id) {
  const s = getSkill(id);
  return listFiles(s.path, { max: 300 });
}

export function readSkillFile(id, rel) {
  const s = getSkill(id);
  const p = safeJoin(s.path, rel);
  const buf = fs.readFileSync(p);
  if (!isProbablyText(buf)) return { binary: true, size: buf.length };
  return { content: buf.toString('utf8').slice(0, 400_000) };
}

export function setEnabled(id, on) {
  const s = getSkill(id);
  if (s.source === 'user' || s.source === 'project') throw new HttpError(400, 'This skill is always available; nothing to toggle.');
  const link = path.join(P.enabledSkillsDir, s.name);
  let exists = false;
  try { fs.lstatSync(link); exists = true; } catch { /* none */ }
  if (on) {
    if (exists) {
      const st = fs.lstatSync(link);
      if (!st.isSymbolicLink()) throw new HttpError(409, `A real folder named "${s.name}" is already in .claude/skills.`);
      const cur = (() => { try { return fs.realpathSync(link); } catch { return null; } })();
      if (cur && cur !== fs.realpathSync(s.path)) throw new HttpError(409, `Another skill named "${s.name}" is already enabled. Disable it first.`);
      fs.unlinkSync(link);
    }
    fs.mkdirSync(P.enabledSkillsDir, { recursive: true });
    fs.symlinkSync(path.relative(P.enabledSkillsDir, s.path), link);
  } else if (exists && fs.lstatSync(link).isSymbolicLink()) {
    fs.unlinkSync(link);
  }
  return getSkill(id);
}

export function createSkill({ name, description, body, enable = true }) {
  const slug = slugify(name);
  assertSlug(slug, 'Skill name');
  if (!description?.trim()) throw new HttpError(400, 'A description is required: Claude uses it to decide when to load the skill.');
  const dir = path.join(P.library, 'core', slug);
  if (fs.existsSync(dir)) throw new HttpError(409, `A core skill "${slug}" already exists.`);
  writeText(path.join(dir, 'SKILL.md'), stringifyFrontmatter({ name: slug, description: description.trim() }, body || `# ${name}\n`));
  const id = `core/${slug}`;
  if (enable) setEnabled(id, true);
  return getSkill(id);
}

export function saveSkillFile(id, rel, content) {
  const s = getSkill(id);
  if (s.readOnly) throw new HttpError(400, 'Skills in ~/.claude/skills are read-only here.');
  const p = safeJoin(s.path, rel || 'SKILL.md');
  if (path.basename(p) === 'SKILL.md') {
    const { data } = parseFrontmatter(content);
    if (!data.name && !data.description) throw new HttpError(400, 'SKILL.md needs front matter with name and description.');
  }
  writeText(p, content);
  return getSkill(id);
}

export async function deleteSkill(id) {
  const s = getSkill(id);
  if (s.readOnly) throw new HttpError(400, 'Skills in ~/.claude/skills are not managed here.');
  try { setEnabled(id, false); } catch { /* fine */ }
  const where = await trash(s.path);
  return { trashedTo: where };
}

/** Compare a vendor skill's pinned commit with the latest one on GitHub. */
export async function checkUpdates(id) {
  const s = getSkill(id);
  const o = s.origin;
  if (!o?.repoUrl) throw new HttpError(400, 'This skill was not imported from GitHub.');
  const ref = o.ref || 'HEAD';
  const { stdout } = await run('git', ['ls-remote', o.repoUrl, ref], { timeout: 30000 });
  const latest = stdout.split(/\s+/)[0] || null;
  return { pinned: o.sha, latest, upToDate: !!latest && latest === o.sha, compareUrl: latest && o.sha
    ? `${o.repoUrl.replace(/\.git$/, '')}/compare/${o.sha.slice(0, 12)}...${latest.slice(0, 12)}` : null };
}
