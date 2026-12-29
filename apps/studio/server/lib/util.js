import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

// Suite root: apps/studio/server/lib -> four levels up.
export const ROOT = process.env.SUITE_ROOT
  ? path.resolve(process.env.SUITE_ROOT)
  : path.resolve(fileURLToPath(new URL('../../../../', import.meta.url)));

export const P = {
  root: ROOT,
  claudeDir: path.join(ROOT, '.claude'),
  agentsDir: path.join(ROOT, '.claude', 'agents'),
  enabledSkillsDir: path.join(ROOT, '.claude', 'skills'),
  library: path.join(ROOT, 'library', 'skills'),
  rules: path.join(ROOT, 'rules'),
  pipelines: path.join(ROOT, 'pipelines'),
  projects: path.join(ROOT, 'projects'),
  studio: path.join(ROOT, '.studio'),
  sidecars: path.join(ROOT, '.studio', 'agents'),
  quarantine: path.join(ROOT, '.studio', 'quarantine'),
  trash: path.join(ROOT, '.studio', 'trash'),
  schedules: path.join(ROOT, '.studio', 'schedules.json'),
  userSkills: path.join(os.homedir(), '.claude', 'skills'),
};

export function ensureDirs() {
  for (const d of [P.agentsDir, P.enabledSkillsDir, P.rules, P.pipelines, P.projects, P.sidecars,
    P.quarantine, P.trash, path.join(P.library, 'core'), path.join(P.library, 'learned'), path.join(P.library, 'vendor')]) {
    fs.mkdirSync(d, { recursive: true });
  }
}

export class HttpError extends Error {
  constructor(status, message, extra) { super(message); this.status = status; if (extra) this.extra = extra; }
}

export const slugify = (s) => String(s || '').toLowerCase().trim()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64);

export function assertSlug(s, what = 'name') {
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(s || '')) {
    throw new HttpError(400, `${what} must be lowercase letters, numbers and dashes (got "${s}")`);
  }
}

/** Resolve a path and refuse anything that escapes `base`. */
export function safeJoin(base, rel) {
  const p = path.resolve(base, rel || '.');
  if (p !== base && !p.startsWith(base + path.sep)) throw new HttpError(400, 'Path escapes its folder');
  return p;
}

export function parseFrontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text || '');
  if (!m) return { data: {}, body: text || '' };
  let data = {};
  try { data = YAML.parse(m[1]) || {}; } catch { data = {}; }
  return { data, body: m[2] };
}

export function stringifyFrontmatter(data, body) {
  const clean = Object.fromEntries(Object.entries(data).filter(([, v]) =>
    v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0)));
  return `---\n${YAML.stringify(clean, { lineWidth: 0 }).trimEnd()}\n---\n\n${(body || '').trim()}\n`;
}

export const readText = (p) => fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
export const readJson = (p, fallback = null) => {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return fallback; }
};
export function writeJson(p, obj) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tmp = `${p}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2));
  fs.renameSync(tmp, p);
}
export function writeText(p, text) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, text);
}

export const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
export const rid = (n = 6) => crypto.randomBytes(n).toString('hex').slice(0, n);

/** Move a file or folder to .studio/trash instead of deleting it. */
export async function trash(p) {
  if (!fs.existsSync(p)) return null;
  const dest = path.join(P.trash, `${new Date().toISOString().replace(/[:.]/g, '-')}-${path.basename(p)}`);
  await fsp.rename(p, dest);
  return dest;
}

export function listFiles(dir, { max = 500, skip = ['.git', 'node_modules'] } = {}) {
  const out = [];
  const walk = (d) => {
    if (out.length >= max) return;
    let ents = [];
    try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (skip.includes(e.name)) continue;
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.isFile()) {
        out.push({ path: path.relative(dir, full), size: fs.statSync(full).size });
        if (out.length >= max) return;
      }
    }
  };
  walk(dir);
  return out;
}

export function isProbablyText(buf) {
  const n = Math.min(buf.length, 4000);
  for (let i = 0; i < n; i++) if (buf[i] === 0) return false;
  return true;
}

// Variables that say which AI account a program uses, or where it sends its requests. Nothing here is handed down from
// whatever started the Studio (a shell profile, or a Claude Code session): a program only ever gets its own connection's.
const AI_VAR = /^(ANTHROPIC|OPENAI|AZURE_OPENAI|CODEX|OPENROUTER|GEMINI|GOOGLE_GENAI|GOOGLE_GENERATIVE_AI|GOOGLE_AI|CLAUDE_CODE_USE|CLAUDE_CODE_OAUTH)_/;
const AI_VARS = new Set(['GOOGLE_API_KEY', 'AWS_BEARER_TOKEN_BEDROCK', 'CLAUDE_CODE_SDK_HAS_HOST_AUTH_REFRESH',
  'CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'CLAUDE_CODE_SESSION_ID', 'CLAUDE_CODE_HOST_SESSION_ID', 'CLAUDE_CODE_CHILD_SESSION',
  'CLAUDE_CODE_MESSAGING_SOCKET', 'CLAUDE_CODE_MESSAGING_TOKEN', 'CLAUDE_PID']);
export const isAiVar = (k) => (AI_VAR.test(k) && !/_BIN$/.test(k)) || AI_VARS.has(k);
/** Environment for every program the Studio starts, without any AI account in it. Claude Code then signs in with the Claude
 *  plan (`claude auth login`) and `claude auth logout` really stops it. `own` holds the chosen connection's variables: they
 *  are added last, and only connections.js makes them. */
export function subscriptionEnv(extra = {}, own = {}) {
  // BROWSER/HF_NO_BROWSER: agents run unattended, so tools like `hyperframes preview` must never open or take over the user's browser tab.
  const env = Object.fromEntries(Object.entries({ ...process.env, BROWSER: 'none', HF_NO_BROWSER: '1', ...extra }).filter(([k]) => !isAiVar(k)));
  return { ...env, ...own };
}

/** What a crashed program said, without its stack trace: "Error: no such file", not twenty lines of "at …". Other text stays as it is. */
export function crashLine(text) {
  const t = String(text ?? ''); if (!/^\s+at .+[:(]|^Traceback \(most recent/m.test(t)) return t;
  const l = [...t.matchAll(/^(?:Uncaught )?[\w.]*(?:Error|Exception)(?: \[[\w ]+\])?: (.+)$/gm)].at(-1);
  return l ? l[1] : 'The program stopped by itself. The full text is in the log of this step.';
}
