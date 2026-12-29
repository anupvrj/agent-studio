// Account and connectors, only through the unmodified `claude` CLI and Anthropic's own sign-in flow.
// The Studio never asks for, reads, stores or forwards Claude passwords, tokens, codes or session cookies,
// and never reads the credential store. This file is about the plan sign-in only: claudeEnv leaves every API key
// out, and an Anthropic API key is a connection of its own (connections.js).
// Everything here is a `claude auth ...` or `claude mcp ...` command; MCP config is never written by hand.
import { spawn, execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { P, HttpError } from './util.js';
import { claudeEnv } from './claude-home.js';
import { pageOpener } from './system.js';

const CLAUDE = process.env.CLAUDE_BIN || 'claude';
const run = (args, timeout = 60000) => new Promise((resolve) => {
  execFile(CLAUDE, args, { cwd: P.root, env: claudeEnv(), timeout, maxBuffer: 4 * 1024 * 1024 }, (e, stdout, stderr) => resolve({ code: e ? (e.code ?? 1) : 0, out: String(stdout || ''), err: String(stderr || '') }));
});
const maskEmail = (e) => (typeof e === 'string' && e.includes('@') ? `${e[0]}…@${e.split('@')[1]}` : null);
const maskText = (s) => String(s || '').replace(/([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, '$1…@$2');

// ---------- account ----------
const PLAN = { max_5x: 'Max 5x', max_20x: 'Max 20x', max: 'Max', pro: 'Pro', team: 'Team', enterprise: 'Enterprise', free: 'Free' };
export async function status() {
  const r = await run(['auth', 'status', '--json'], 20000);
  let j;
  try { j = JSON.parse(r.out); } catch { throw new HttpError(502, `claude auth status failed: ${maskText(r.err || r.out).slice(0, 300) || `exit ${r.code}`}`); }
  // Only these fields leave the server; ids, folders and anything else in the status are dropped.
  return {
    signedIn: !!j.loggedIn,
    method: j.authMethod || null, // claude.ai = a Claude plan; console = API billing
    billing: j.authMethod === 'claude.ai' ? 'subscription' : (j.loggedIn ? 'api' : null),
    plan: PLAN[j.planTier] || PLAN[j.subscriptionType] || j.subscriptionType || null,
    org: maskText(j.orgName) || null,
    email: maskEmail(j.email),
    expiresAt: j.loginExpiresAt || null,
    provider: j.apiProvider || null,
  };
}

// Sign-in runs `claude auth login` and shows its output (the sign-in link). The browser does the rest with Anthropic.
// If the CLI asks for a code, the user pastes it in the Studio and it goes straight to the CLI's stdin (never stored or logged).
const jobs = new Map(); // id -> { kind, lines, done, code, startedAt, child }
// Called when a sign-in or sign-out finishes, so the provider gate checks again instead of trusting its cache.
let authChanged = () => {};
export const onAuthChange = (fn) => { authChanged = fn; };

/** Start a CLI job whose output (sign-in links) the UI polls. The codex CLI uses it too, with its own environment. */
export function startCliJob(kind, bin, args, env = claudeEnv(), onClose) { const id = startJob(kind, args, bin, env); if (onClose && jobs.has(id)) jobs.get(id).onClose = onClose; return id; }
function startJob(kind, args, bin = CLAUDE, env = claudeEnv()) {
  for (const j of jobs.values()) if (!j.done && j.kind === kind) return j.id; // one at a time
  const id = crypto.randomBytes(6).toString('hex');
  const job = { id, kind, lines: [], done: false, code: null, startedAt: Date.now() };
  if (kind === 'login' || kind === 'mcp-login') {
    // The CLI opens its sign-in page through $BROWSER. This tiny opener records that URL (it returns to the CLI on
    // localhost, so sign-in finishes by itself, no code) and opens it in the default browser.
    job.urlFile = path.join(os.tmpdir(), `studio-login-${id}.url`);
    const script = path.join(os.tmpdir(), 'studio-login-open.sh');
    fs.writeFileSync(script, '#!/bin/sh\nprintf "%s" "$1" > "$STUDIO_URL_FILE"\n[ "$STUDIO_OPEN" = 1 ] && $STUDIO_OPENER "$1" >/dev/null 2>&1\nexit 0\n', { mode: 0o755 });
    env = { ...env, BROWSER: script, STUDIO_URL_FILE: job.urlFile, STUDIO_OPENER: pageOpener(), STUDIO_OPEN: kind === 'login' ? '1' : '0' }; // Apps opens its own tab
  }
  // Sign-in keeps stdin open only so the code the user pastes in the Studio reaches the CLI. Nothing else is ever typed.
  const child = spawn(bin, args, { cwd: P.root, env, stdio: [kind === 'login' || kind === 'mcp-login' ? 'pipe' : 'ignore', 'pipe', 'pipe'] });
  job.child = child;
  const add = (c) => {
    for (const l of String(c).replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').split(/\r?\n/)) if (l.trim()) job.lines.push(maskText(l.trimEnd()));
    if (job.lines.length > 200) job.lines.splice(0, job.lines.length - 200);
  };
  child.stdout.on('data', add); child.stderr.on('data', add);
  if (kind === 'mcp-login') child.stdout.on('data', (c) => {
    // The CLI stays at its paste prompt after it prints the result, so the Studio ends it here.
    const t = String(c);
    if (/Authenticated with/i.test(t)) { job.authOk = true; setTimeout(() => child.kill('SIGTERM'), 300); }
    else if (/Couldn't complete authentication/i.test(t)) { job.refused = true; setTimeout(() => child.kill('SIGTERM'), 300); }
  });
  child.on('error', (e) => { job.lines.push(`Could not start ${path.basename(bin)}: ${e.message}`); job.done = true; job.code = 1; });
  child.on('close', (code) => { job.done = true; job.code = code; delete job.child; if (kind === 'login') authChanged(kind, code); if (!job.superseded) job.onClose?.(job.authOk ? 0 : job.refused ? 1 : code); });
  const ms = ['login', 'mcp-login', 'connector-add', 'openai-login', 'gemini-login'].includes(kind) ? 15 * 60000 : 2 * 60000; // sign-ins wait for the user; 2 min was killing Figma's
  setTimeout(() => { if (!job.done) { job.child?.kill('SIGTERM'); job.lines.push('Stopped after waiting too long. Start again when ready.'); } }, ms).unref();
  jobs.set(id, job);
  for (const [k, j] of jobs) if (j.done && Date.now() - j.startedAt > 3600000) jobs.delete(k);
  return id;
}
/** `claude mcp login <name>` for apps whose sign-in only accepts approved clients such as Claude Code (Figma).
 *  Resolves with the sign-in URL the CLI opened (it returns to the CLI on localhost) once it appears. */
export async function mcpLogin(name, onClose) {
  // `claude mcp login` only runs in a terminal, so Python's pty module gives it one.
  // Its exit code must come along: on Linux Python ends by itself, and without it a refused sign-in would look like a good one.
  // One sign-in at a time: an older `mcp login` would overwrite the client this one registers, and Figma's answer
  // would then fail with "Existing OAuth client information is required".
  for (const j of jobs.values()) if (!j.done && j.kind === 'mcp-login') { j.superseded = true; j.child?.kill('SIGTERM'); j.done = true; j.code = 1; }
  await new Promise((r) => setTimeout(r, 800));
  const id = startJob('mcp-login', ['-c', 'import os,pty,sys; s = pty.spawn(sys.argv[1:]); sys.exit(os.WEXITSTATUS(s) if os.WIFEXITED(s) else 1)', CLAUDE, 'mcp', 'login', name], '/usr/bin/python3');
  const j = jobs.get(id); j.onClose = onClose;
  for (let i = 0; i < 100 && !j.done; i++) {
    try { const u = fs.readFileSync(j.urlFile, 'utf8').trim(); if (/^https?:\/\//.test(u)) return { id, url: u }; } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  if (j.authOk) return { id, connected: true };
  // Nobody waits for this try any more, so its end must not be reported as a second problem.
  j.superseded = true; if (!j.done) { j.child?.kill('SIGTERM'); j.done = true; j.code = 1; }
  throw cliTrouble(j.lines.join(' '), 'mcp login');
}
/** What went wrong in words a person can act on. The program's own words go to the server log only. */
function cliTrouble(said, what) {
  const t = maskText(said).trim();
  console.error(`[apps] claude ${what}: ${t.slice(-600) || 'no answer'}`);
  if (/ENOENT|command not found|no such file or directory|could not start/i.test(t)) return Object.assign(new HttpError(502, 'Claude Code is not installed on this computer.'), { why: 'missing' });
  if (/ENOTFOUND|EAI_AGAIN|ECONN|ETIMEDOUT|network|fetch failed|getaddrinfo/i.test(t)) return Object.assign(new HttpError(502, 'There is no answer from the internet.'), { why: 'offline' });
  return Object.assign(new HttpError(502, 'The sign-in page did not open.'), { why: 'other' });
}
const sameUrl = (a, b) => String(a || '').replace(/\/+$/, '') === String(b || '').replace(/\/+$/, '');
/** Make sure Claude Code knows a server under a name the Studio owns. Never changes an entry that is already there. */
export async function mcpEnsure(name, url) {
  const r = await run(['mcp', 'add', '--transport', 'http', '-s', 'user', name, url], 60000);
  if (r.code === 0) { cache = null; return; }
  if (!/already exists/i.test(r.out + r.err)) throw cliTrouble(`${r.code} ${r.err} ${r.out}`, 'mcp add');
  const g = await run(['mcp', 'get', name], 60000);
  const at = /URL:\s*(\S+)/.exec(g.out)?.[1];
  if (at && !sameUrl(at, url)) throw Object.assign(new HttpError(409, 'Claude Code already has another server under the name the Studio uses.'), { why: 'taken' });
}
/** Take the Studio's own entry away again. Only ever called with a name the Studio owns. */
export async function mcpForget(name) { await mcpLogout(name); await run(['mcp', 'remove', name, '-s', 'user'], 30000); cache = null; }
/** The connection to this address in the person's Claude account, or null. Null `list` = Claude Code gave no answer. */
export async function accountServer(url, o) {
  const d = await connectors(o);
  if (d.error) return { known: false, server: null };
  const c = d.connectors.filter((x) => x.scope === 'account' && sameUrl(x.target, url)).sort((a, b) => (b.status === 'connected') - (a.status === 'connected'))[0];
  return { known: true, server: c ? { name: c.name, connected: c.status === 'connected', toolPrefix: c.toolPrefix } : null };
}
export async function mcpServerConnected(name) {
  const r = await run(['mcp', 'get', name], 60000);
  return /✔|connected/i.test(r.out) && !/needs authentication|failed/i.test(r.out);
}
export async function mcpLogout(name) { await run(['mcp', 'logout', name], 30000); }
export function job(id) {
  const j = jobs.get(id);
  if (!j) throw new HttpError(404, 'That sign-in job is gone. Start again.');
  const text = j.lines.join('\n');
  let links = [...new Set(text.match(/https:\/\/[^\s"'<>)]+/g) || [])];
  let autoLink = null;
  if (j.urlFile) { try { autoLink = fs.readFileSync(j.urlFile, 'utf8').trim() || null; } catch {} }
  if (autoLink) links = [autoLink]; // the page that finishes sign-in by itself; the manual code page is only a fallback
  const wantsCode = /paste|enter (the )?code|authorization code/i.test(text);
  return { id: j.id, kind: j.kind, lines: j.lines, links, autoLink: !!autoLink, wantsCode, done: j.done, ok: j.done ? j.code === 0 : null };
}
/** The user pastes the sign-in code from Anthropic's page; it goes straight into `claude auth login` and is never stored or logged. */
export function sendCode(id, code) {
  const j = jobs.get(id);
  if (!j || j.done || !j.child?.stdin) throw new HttpError(409, 'That sign-in is no longer waiting. Start again.');
  const c = String(code || '').trim();
  if (!c || c.length > 2000 || /\s/.test(c)) throw new HttpError(400, 'Paste the code from the sign-in page.');
  j.child.stdin.write(c + '\n');
  j.lines.push('Code sent. Finishing sign-in…');
  return { ok: true };
}
export function cancel(id) { const j = jobs.get(id); if (j && !j.done) j.child?.kill('SIGTERM'); return { ok: true }; }

export function login({ console: useConsole } = {}) {
  // --claudeai is the default (a Claude plan). Console sign-in (API billing) only when asked for.
  return { id: startJob('login', ['auth', 'login', useConsole ? '--console' : '--claudeai']) };
}
export async function logout() {
  const r = await run(['auth', 'logout'], 30000);
  authChanged('logout', r.code);
  if (r.code !== 0) throw new HttpError(502, `claude auth logout failed: ${maskText(r.err || r.out).slice(0, 300)}`);
  return status();
}

// ---------- connectors ----------
/** The sign-in moved to another folder, so what was read from the old one is forgotten. */
export const forget = () => { cache = null; };
// `claude mcp list` health-checks every server (about 15 s), so its answer is kept for five minutes.
let cache = null; let pending = null;
const toolName = (s) => s.replace(/[^A-Za-z0-9_-]/g, '_');
function parseList(text) {
  const out = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const m = /^(.+?):\s+(\S.*?)?\s+-\s+(✔|✓|!|✘|✗|-|⏸)\s*(.*)$/.exec(line);
    if (!m) continue;
    let [, name, target = '', mark, rest] = m;
    let scope = 'local';
    let kind = 'stdio';
    if (/\((HTTP|SSE)\)$/.test(target)) { kind = target.match(/\((HTTP|SSE)\)$/)[1].toLowerCase(); target = target.replace(/\s*\((HTTP|SSE)\)$/, ''); }
    if (name.startsWith('claude.ai ')) { scope = 'account'; name = name.slice('claude.ai '.length); kind = 'http'; }
    else if (name.startsWith('plugin:')) scope = 'plugin';
    else if (/^https?:/.test(target)) kind = kind === 'stdio' ? 'http' : kind;
    const status = mark === '✔' || mark === '✓' ? 'connected' : mark === '!' ? 'needs-auth' : mark === '⏸' ? 'pending' : mark === '-' ? 'not-configured' : 'failed';
    // Tool names as agents see them (checked against run logs: mcp__claude_ai_elevenlabs__creative_create_flow).
    const prefix = scope === 'account' ? `mcp__claude_ai_${toolName(name)}__`
      : scope === 'plugin' ? `mcp__plugin_${toolName(name.slice(7).replace(':', '_'))}__` : `mcp__${toolName(name)}__`;
    out.push({ name, target: /^https?:/.test(target) ? target : target.split(' ')[0], kind, scope, status, detail: maskText(rest).slice(0, 200) || null, toolPrefix: prefix, tools: `${prefix}*` });
  }
  return out;
}
async function scopesFor(list) {
  // `mcp list` does not say whether a Claude Code server is user, project or local; `mcp get` does.
  await Promise.all(list.filter((c) => c.scope === 'local').map(async (c) => {
    const r = await run(['mcp', 'get', c.name], 30000);
    const s = /Scope:\s*(\w+)/.exec(r.out)?.[1]?.toLowerCase();
    if (s) c.scope = s;
  }));
  return list;
}
export async function connectors({ fresh } = {}) {
  if (!fresh && cache && Date.now() - cache.at < 300000) return cache.data;
  if (pending) return pending;
  pending = (async () => {
    const r = await run(['mcp', 'list'], 90000);
    const list = await scopesFor(parseList(r.out));
    const data = { connectors: list, checkedAt: new Date().toISOString(), error: list.length || r.code === 0 ? null : maskText(r.err || r.out).slice(0, 300) };
    cache = { at: Date.now(), data };
    return data;
  })().finally(() => { pending = null; });
  return pending;
}

// Presets: only URLs documented by the provider, the installed skills or `claude mcp list` on this Mac.
export const PRESETS = [
  { id: 'heygen', name: 'HeyGen', url: 'https://mcp.heygen.com/mcp/v1/', auth: 'OAuth', description: 'HeyGen avatar videos, voices and translations from agents.', cost: 'Free to connect. Generating avatar videos spends HeyGen credits from your HeyGen plan.' },
  { id: 'hyperframes', name: 'HyperFrames by HeyGen', url: 'https://mcp.heygen.com/mcp/hyperframes', auth: 'OAuth', description: 'HyperFrames cloud projects: effects on your clips, share pages and cloud renders.', cost: 'Free to connect. Cloud renders and generations use your HeyGen account. The Studio renders locally without it.' },
  { id: 'higgsfield', name: 'Higgsfield', url: 'https://mcp.higgsfield.ai/mcp', auth: 'OAuth', description: 'AI video and image generation (camera moves, effects).', cost: 'Needs a paid Higgsfield plan. Every generation spends Higgsfield credits.' },
  { id: 'elevenlabs', name: 'ElevenLabs', url: 'https://api.elevenlabs.io/v1/mcp', auth: 'OAuth', description: 'Voice-over in your voice, sound effects, music and transcription.', cost: 'Free to connect. Speech, music and sound effects spend ElevenLabs credits.' },
  { id: 'canva', name: 'Canva', url: 'https://mcp.canva.com/mcp', auth: 'OAuth', description: 'Create and edit Canva designs, thumbnails and brand kits.', cost: 'Free to connect. What it can do depends on your Canva plan.' },
  { id: 'figma', name: 'Figma', url: 'https://mcp.figma.com/mcp', auth: 'OAuth', description: 'Read Figma designs and write frames, components and diagrams.', cost: 'Free to connect. What it can do depends on your Figma plan and seat.' },
];

const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 _.-]{0,47}$/;
export function addConnector({ name, url, scope } = {}) {
  name = String(name || '').trim(); url = String(url || '').trim();
  if (!NAME_RE.test(name)) throw new HttpError(400, 'Name: letters, numbers, spaces, dot, dash or underscore (48 max).');
  let u; try { u = new URL(url); } catch { throw new HttpError(400, 'That is not a valid URL.'); }
  if (u.protocol !== 'https:') throw new HttpError(400, 'Connector URLs must start with https://.');
  if (u.username || u.password) throw new HttpError(400, 'Leave sign-in details out of the URL; the connector signs in with OAuth.');
  // account: a claude.ai connector (every device and claude.ai); user: Claude Code on this Mac only.
  const args = scope === 'user' ? ['mcp', 'add', '--transport', 'http', '-s', 'user', name, u.href] : ['mcp', 'add', '--web', name, u.href];
  cache = null;
  return { id: startJob('connector-add', args), command: `claude ${args.join(' ')}` };
}
export function removeConnector({ name, scope } = {}) {
  name = String(name || '').trim();
  if (!NAME_RE.test(name)) throw new HttpError(400, 'Unknown connector name.');
  if (scope === 'plugin') throw new HttpError(400, 'Plugin connectors come with their plugin. Turn the plugin off instead.');
  if (scope === 'account') throw new HttpError(400, 'claude.ai connectors are removed at claude.ai > Settings > Connectors; the CLI cannot remove them.');
  const args = ['mcp', 'remove', name, ...(['user', 'project', 'local'].includes(scope) ? ['-s', scope] : [])];
  cache = null;
  return { id: startJob('connector-remove', args), command: `claude ${args.join(' ')}` };
}
