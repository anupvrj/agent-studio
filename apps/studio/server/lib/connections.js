// The Studio's AI connections. Each one is checked, tested, signed in and signed out alone, and none can change another:
//   claude-plan     Claude Code's own sign-in, in its normal folder, or in a folder of the Studio's own when the user asks
//                   for that (claude-home.js). The Studio never reads it.
//   claude-key      an Anthropic API key from the vault, with a Claude Code folder of its own (.studio/claude-key), so it
//                   can neither use nor change the plan's sign-in, settings or sessions.
//   codex-plan      a ChatGPT sign-in made by `codex login` in the Studio's own Codex folder (.studio/codex). The Codex app
//                   and ~/.codex are never read, copied or signed out.
//   openai-key      an OpenAI API key from the vault (a key saved before connections existed is this one), run by Codex in a
//                   third folder (.studio/openai-key), so it never falls back to the plan or replaces it.
//   openrouter-key  an OpenRouter key from the vault.
//   gemini          as before: the gemini CLI's own sign-in, or a Gemini key.
// envFor(id) is the only place where an account's variables are made (see subscriptionEnv in util.js).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { P, HttpError, subscriptionEnv, readJson, writeJson } from './util.js';
import * as account from './account.js';
import * as claudeHome from './claude-home.js';
import * as vault from './vault.js';
import * as openrouter from './openrouter.js';
import { CONNECTIONS, IDS, DEFAULT_FOR } from './refs.js';

export const CLAUDE = process.env.CLAUDE_BIN || 'claude';
export const CODEX = process.env.CODEX_BIN || 'codex';
export const GEMINI = process.env.GEMINI_BIN || 'gemini';
/** Codex leaves out the user's personal settings and starts no background server: less memory, and nothing stays open. */
export const QUIET = ['--skip-git-repo-check', '--ignore-user-config', '--disable', 'daemon_auto_start'];

const HOMES = { 'claude-key': 'claude-key', 'codex-plan': 'codex', 'openai-key': 'openai-key' };
export const homeOf = (id) => (HOMES[id] ? path.join(P.studio, HOMES[id]) : null);
/** The connection's own folder, open to this user only. */
function home(id) {
  const d = homeOf(id);
  fs.mkdirSync(d, { recursive: true, mode: 0o700 }); fs.chmodSync(d, 0o700);
  return d;
}

const KEYS = { 'claude-key': 'anthropic', 'openai-key': 'openai', 'openrouter-key': 'openrouter', gemini: 'gemini' };
const keyOf = (id) => vault.secret(KEYS[id]);
const saveKey = (id, apiKey) => vault.set(`key.${KEYS[id]}`, { apiKey: String(apiKey).trim(), savedAt: new Date().toISOString() });

export function def(id) {
  const c = CONNECTIONS[id];
  if (!c) throw new HttpError(404, `There is no AI connection called "${id}".`);
  return c;
}

/** The variables of one connection, and of no other. Only for a program the Studio starts itself. */
export function envFor(id) {
  const key = KEYS[id] ? keyOf(id) : null;
  if (def(id).kind === 'key' && !key) throw new SignedOutError(id);
  if (id === 'claude-plan') { if (claudeHome.stopped()) throw new SignedOutError(id); return claudeHome.planEnv(); }
  if (id === 'claude-key') return { ANTHROPIC_API_KEY: key, CLAUDE_CONFIG_DIR: home(id) };
  if (id === 'codex-plan') return { CODEX_HOME: home(id) };
  if (id === 'openai-key') return { CODEX_HOME: home(id), OPENAI_API_KEY: key, CODEX_API_KEY: key };
  if (id === 'openrouter-key') return process.env.OPENROUTER_URL === openrouter.BASE ? { OPENROUTER_URL: openrouter.BASE } : {}; // the stand-in on this Mac, in tests
  if (id === 'gemini' && key) return { GEMINI_API_KEY: key };
  return {};
}

const run = (bin, args, id, { timeout = 15000, input, cwd } = {}) => new Promise((resolve) => {
  const child = execFile(bin, args, { timeout, cwd, maxBuffer: 8 * 1024 * 1024, env: subscriptionEnv({}, id ? envFor(id) : {}) }, (e, out, err) => resolve({ ok: !e, missing: e?.code === 'ENOENT', out: String(out || ''), err: String(err || '') }));
  child.stdin?.on('error', () => {}); child.stdin?.end(input || '');
});
/** Is this program installed, and which version? */
export async function program(bin, args = ['--version']) {
  const r = await run(bin, args);
  return { installed: r.ok, version: r.ok ? r.out.trim().split('\n')[0].slice(0, 80) : null };
}

/** Free, read-only checks of an API key (list endpoints only; nothing is generated or billed). */
async function listCheck(url, headers) {
  try {
    const r = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(15000) });
    if (r.ok) return { ok: true };
    return { ok: false, refused: r.status === 401 || r.status === 403, error: r.status === 401 || r.status === 403 ? 'The key was refused.' : `The service answered ${r.status}.` };
  } catch (e) { return { ok: false, error: `Could not reach the service: ${e.message}` }; }
}
const CHECK = {
  'claude-key': (k) => listCheck('https://api.anthropic.com/v1/models?limit=1', { 'x-api-key': k, 'anthropic-version': '2023-06-01' }),
  'openai-key': (k) => listCheck('https://api.openai.com/v1/models', { Authorization: `Bearer ${k}` }),
  gemini: (k) => listCheck('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', { 'x-goog-api-key': k }),
  'openrouter-key': async (k) => { const r = await openrouter.checkKey(k); return { ...r, refused: /refused/.test(r.error || '') }; },
};

// ---------- what the Studio remembers about a connection (no secrets) ----------
// A program can say "logged in" while its service refuses the sign-in. What a real session found out is kept here.
const stateFile = path.join(P.studio, 'connections.json');
const memo = (id) => readJson(stateFile)?.[id] || {};
function remember(id, o) { const all = readJson(stateFile) || {}; writeJson(stateFile, { ...all, [id]: { ...all[id], ...o } }); }

// What each program says when its sign-in is refused. Kept narrow for Claude, whose agents can quote other sites' errors.
const REFUSED = {
  claude: /not logged in|please run \/login|oauth (access )?token (has )?(expired|been revoked)|failed to authenticate|authentication_error|invalid (x-)?api[- ]key|invalid bearer token|invalid authentication credentials|API Error: 401/i,
  openai: /not logged in|log ?in again|sign in again|token could not be refreshed|failed to refresh token|incorrect api key|invalid api key|401 unauthorized/i,
  gemini: /please set an auth method|api key not valid|invalid authentication credentials|failed to login/i,
  openrouter: /OpenRouter refused the key|no OpenRouter key is saved/i,
};
export const signInRefused = (text, provider = 'claude') => !!REFUSED[provider]?.test(text || '');
/** A session was refused because of its sign-in: this connection, and only this one, needs the user to sign in again. */
export function signInFailed(id) {
  const st = cache.get(id)?.st || {};
  // `mark`: a plan signed in again outside the Studio gets another end date, and then this no longer counts.
  remember(id, { expired: true, at: new Date().toISOString(), mark: st.expiresAt || null });
  cache.set(id, { at: Date.now(), st: { ...st, signedIn: false, expired: true, method: null } });
}
const readyFns = new Set();
/** Called with the connection's id after the user signed in, so the steps that waited for it can carry on. */
export const onReady = (fn) => { readyFns.add(fn); return () => readyFns.delete(fn); };
function signedInNow(id) { if (id === 'claude-plan' && claudeHome.stopped()) claudeHome.setStopped(false); signInWorks(id); for (const fn of readyFns) fn(id); }
function signInWorks(id) { if (memo(id).expired) remember(id, { expired: false }); bust(id); }
/** A session finished well on this connection. */
export function worked(id) {
  const m = memo(id);
  if (m.expired || !m.lastWorkedAt || Date.now() - Date.parse(m.lastWorkedAt) > 60000) remember(id, { expired: false, lastWorkedAt: new Date().toISOString() });
}

// ---------- one check per connection ----------
// -> { installed, version, signedIn, expired, method, account, plan, expiresAt, error }
const keyStatus = async (id, bin) => {
  const p = bin ? await program(bin) : { installed: true, version: null };
  const saved = !!keyOf(id); const expired = saved && !!memo(id).expired;
  return { ...p, saved, expired: expired || undefined, signedIn: saved && p.installed && !expired, method: saved && !expired ? 'API key (vault)' : null };
};
const STATUS = {
  async 'claude-plan'() {
    if (claudeHome.stopped()) return { ...(await program(CLAUDE)), signedIn: false, stopped: true };
    let st;
    try { st = await account.status(); } catch (e) {
      const p = await program(CLAUDE);
      if (!p.installed) return { ...p, signedIn: false };
      throw e;
    }
    const m = memo('claude-plan');
    const old = st.signedIn && !!m.expired && (m.mark || null) === (st.expiresAt || null);
    return { installed: true, signedIn: st.signedIn && !old, expired: old || undefined, account: st.email, plan: st.plan, expiresAt: st.expiresAt,
      method: old ? null : st.method === 'claude.ai' ? 'Claude account' : st.method === 'console' ? 'Anthropic Console' : null };
  },
  'claude-key': () => keyStatus('claude-key', CLAUDE),
  async 'codex-plan'() {
    const p = await program(CODEX);
    const s = p.installed ? await run(CODEX, ['login', 'status'], 'codex-plan') : { ok: false, out: '', err: '' };
    const saved = s.ok && /logged in/i.test(`${s.out}${s.err}`);
    const old = saved && !!memo('codex-plan').expired; // the CLI says "logged in" even when OpenAI no longer accepts it
    return { ...p, signedIn: saved && !old, expired: old || undefined, method: saved && !old ? 'ChatGPT account' : null };
  },
  'openai-key': () => keyStatus('openai-key', CODEX),
  'openrouter-key': () => keyStatus('openrouter-key'),
  async gemini() {
    const p = await program(GEMINI); const saved = !!keyOf('gemini');
    // Only whether Google sign-in files exist is checked. The Studio never opens or reads them.
    const google = fs.existsSync(path.join(os.homedir(), '.gemini', 'oauth_creds.json'));
    const old = (saved || google) && !!memo('gemini').expired;
    return { ...p, signedIn: (saved || google) && !old, expired: old || undefined, method: old ? null : saved ? 'API key (vault)' : google ? 'Google account' : null };
  },
};

const TTL = 30000;
const cache = new Map(); // id -> { at, st, pending }
const methods = new Map(); // id -> how it was signed in when last seen, so who pays is never forgotten
/** What is known about a connection, checked at most every 30 seconds. Never rejects. */
export async function status(id, { fresh = false } = {}) {
  def(id);
  const c = cache.get(id);
  if (!fresh && c?.st && Date.now() - c.at < TTL) return c.st;
  if (c?.pending) return c.pending;
  const mine = {};
  mine.pending = STATUS[id]().catch((e) => ({ signedIn: false, error: e.message })).then((st) => {
    if (st.method) methods.set(id, st.method);
    // A sign-in, sign-out or refusal while this check ran makes its answer old: it is given back, but not kept.
    if (cache.get(id)?.pending === mine.pending) cache.set(id, { at: Date.now(), st });
    return st;
  });
  cache.set(id, { ...(c || {}), pending: mine.pending });
  return mine.pending;
}
export function bust(id) { if (id) cache.delete(id); else cache.clear(); }
/** Last known state without waiting: true, false, or null when it was never checked. Refreshes in the background. */
export function known(id) {
  const c = cache.get(id);
  if (!c?.st || Date.now() - c.at >= TTL) status(id).catch(() => {});
  return c?.st ? !!c.st.signedIn : null;
}
export const lastStatus = (id) => cache.get(id)?.st || null;
/** Is work on this connection charged per use? A Claude sign-in through the Anthropic Console is, although it is no key. */
export function paid(id) {
  if (def(id).kind === 'key') return true;
  return /API key|Console/i.test(methods.get(id) || '');
}

export class SignedOutError extends HttpError {
  constructor(id, more = {}) {
    const c = CONNECTIONS[id] || { name: id };
    super(401, more.message || (id === 'claude-plan' && claudeHome.stopped() ? 'You stopped using Claude in the Studio, so agents and chats that use it will not start. Turn it on again under AI models.' : id === 'claude-plan'
      ? 'You are signed out of Claude, so the Studio will not start agents or answer chats that use it. Sign in with Claude to continue.'
      : `${c.name} is not connected, so agents that use it cannot start. Connect it under AI models.`));
    this.extra = { signedOut: true, provider: c.provider, connection: id, ...(more.steps ? { steps: more.steps } : {}) };
  }
}
/** Throws 401 unless this connection is ready. */
export async function requireReady(id) {
  const st = await status(id);
  if (!st.signedIn) throw new SignedOutError(id);
  return st;
}

// ---------- sign in ----------
const jobs = new Map(); // job id -> connection
const MISSING = { 'claude-plan': 'Claude Code', 'claude-key': 'Claude Code', 'codex-plan': 'Codex', 'openai-key': 'Codex' };

/** With a key: checked first, then saved. Without: the program's own sign-in starts, as a job. */
export async function signIn(id, { apiKey } = {}) {
  const c = def(id);
  if (c.kind === 'key' || (id === 'gemini' && apiKey)) {
    const key = String(apiKey || '').trim();
    if (!key) throw new HttpError(400, `Paste your ${id === 'openrouter-key' ? 'OpenRouter API key' : id === 'claude-key' ? 'Anthropic API key' : `${c.name}`} first.`);
    const t = await CHECK[id](key);
    if (!t.ok) throw new HttpError(400, `Key not saved: ${t.error}`);
    saveKey(id, key); signedInNow(id);
    return { ok: true, ...(t.detail ? { detail: t.detail } : {}) };
  }
  if (id === 'gemini') return { ok: false, terminal: 'gemini', hint: 'Run gemini in Terminal and pick "Login with Google". Come back and press Check again.' };
  const st = await status(id);
  if (st.installed === false) throw new HttpError(400, `${MISSING[id]} is not installed on this computer yet.`);
  // `codex login` opens OpenAI's own sign-in page and listens on its own local callback; the Studio only shows its link.
  const jobId = id === 'claude-plan' ? account.login({}).id
    : account.startCliJob('openai-login', CODEX, ['login'], subscriptionEnv({}, envFor(id)), (code) => { if (code === 0) signedInNow(id); });
  jobs.set(jobId, id);
  let j = account.job(jobId);
  for (let i = 0; i < 32 && !j.links.length && !j.done; i++) { await new Promise((r) => setTimeout(r, 250)); j = account.job(jobId); }
  return { jobId, url: j.links[0] || null };
}
account.onAuthChange((kind, code) => { if (kind === 'login' && code === 0) signedInNow('claude-plan'); else if (kind === 'logout') signInWorks('claude-plan'); else bust('claude-plan'); });

/** A sign-in on its way: { id, connection, url, wantsCode, done, ok, message }. */
export function job(jobId) {
  const connection = jobs.get(jobId);
  if (!connection) throw new HttpError(404, 'That sign-in is gone. Start again.');
  const j = account.job(jobId);
  return { id: jobId, connection, url: j.links[0] || null, wantsCode: j.wantsCode, done: j.done, ok: j.ok, message: j.done && !j.ok ? (j.lines.filter((l) => !/https?:/.test(l)).at(-1) || 'The sign-in did not finish.') : null };
}
export const sendCode = (jobId, code) => { job(jobId); return account.sendCode(jobId, code); };
export const cancel = (jobId) => { job(jobId); return account.cancel(jobId); };

// ---------- sign out ----------
const HINT = { 'codex-plan': 'Signed out here only. The Codex app on this computer keeps its own sign-in.', 'openai-key': 'Key removed from the vault.', 'claude-key': 'Key removed from the vault.', 'openrouter-key': 'Key removed from the vault.' };
export async function signOut(id) {
  def(id);
  let hint = id === 'claude-plan' ? (claudeHome.place() === 'separate' ? 'Signed out here only. Claude Code on this computer keeps its own sign-in.' : 'Signed out of Claude Code on this computer.') : HINT[id];
  if (id === 'claude-plan') { await account.logout(); claudeHome.setStopped(false); }
  else if (id === 'codex-plan') {
    const st = await status(id, { fresh: true });
    if (st.installed) { const r = await run(CODEX, ['logout'], id); if (!r.ok && !/not logged in/i.test(`${r.out}${r.err}`)) throw new HttpError(502, 'Codex could not sign out. Try again.'); }
  } else {
    vault.del(`key.${KEYS[id]}`);
    if (id === 'gemini') hint = fs.existsSync(path.join(os.homedir(), '.gemini', 'oauth_creds.json')) ? 'API key removed. To sign out of Google too, run gemini in Terminal and use /auth.' : undefined;
  }
  signInWorks(id); // nothing left that could have expired
  return { ok: true, hint };
}

// ---------- the Claude plan: whose sign-in, and used at all ----------
/** Stop using Claude in the Studio. The sign-in stays as it is; a session that is running now finishes. */
export function stopClaude() { claudeHome.setStopped(true); bust('claude-plan'); return { ok: true }; }
/** Use it again, with the sign-in that is still there. */
export async function startClaude() {
  claudeHome.setStopped(false); bust('claude-plan');
  if ((await status('claude-plan', { fresh: true })).signedIn) signedInNow('claude-plan');
  return { ok: true };
}
export const claudePlace = (busy) => ({ place: claudeHome.place(), losses: claudeHome.losses(), blocked: busy ? 'Claude is working right now. Wait until its steps are done, or stop them first.' : null });
/** Move between the computer's own Claude Code sign-in and one only for the Studio. Neither is signed in, out or copied. */
export async function setClaudePlace(place, busy) {
  if (place !== claudeHome.place()) {
    const { blocked } = claudePlace(busy);
    if (blocked) throw new HttpError(409, blocked);
    for (const [jobId, c] of jobs) if (c === 'claude-plan') account.cancel(jobId); // a sign-in on its way belongs to the old place
    claudeHome.setPlace(place); account.forget(); bust('claude-plan');
    if ((await status('claude-plan', { fresh: true })).signedIn) signedInNow('claude-plan');
  }
  return { ok: true, losses: claudeHome.losses() };
}

// ---------- test ----------
/** Does it really work? A key is checked for free. A plan answers one tiny question, because its program does not notice a
 *  sign-in that ended. Only a clear answer changes what the Studio believes about the sign-in. */
export async function test(id) {
  const c = def(id);
  const key = KEYS[id] ? keyOf(id) : null;
  if (key) {
    const t = await CHECK[id](key);
    if (t.ok) worked(id); else if (t.refused) signInFailed(id);
    if (t.ok) bust(id);
    return t.ok ? { ok: true, detail: t.detail || 'The key works (checked for free).' } : { ok: false, error: t.error };
  }
  if (c.kind === 'key') return { ok: false, error: 'No key saved yet.' };
  const st = await status(id, { fresh: true });
  if (st.installed === false) return { ok: false, error: `${MISSING[id] || 'The gemini CLI'} is not installed.` };
  if (!st.signedIn && !st.expired) return { ok: false, error: st.error || 'Not signed in.' };
  if (id === 'gemini') return { ok: true, detail: 'Google sign-in found. The CLI checks it when an agent starts.' };
  const r = id === 'codex-plan'
    ? await run(CODEX, ['exec', '--json', '--ephemeral', '--no-subagents', ...QUIET, '-C', os.tmpdir(), '-s', 'read-only', '-m', 'gpt-6-luna', '--effort', 'low', '-'], id, { timeout: 90000, input: 'Answer with the word: ready' })
    : await run(CLAUDE, ['-p', '--output-format', 'json', '--model', 'haiku', '--no-session-persistence', '--strict-mcp-config', '--disable-slash-commands', '--tools', '', '--system-prompt', 'Reply with OK.'], id, { timeout: 90000, input: 'ping', cwd: P.studio });
  const good = r.ok && (id === 'codex-plan' ? /"turn\.completed"/.test(r.out) : /"is_error":\s*false/.test(r.out));
  if (good) { worked(id); bust(id); return { ok: true, detail: id === 'codex-plan' ? 'Codex answered on your ChatGPT plan.' : `Claude answered${st.plan ? ` on your ${st.plan} plan` : ''}.` }; }
  if (signInRefused(`${r.out}${r.err}`, c.provider)) { signInFailed(id); return { ok: false, error: `The ${id === 'codex-plan' ? 'ChatGPT' : 'Claude'} sign-in has expired. Sign in again.` }; }
  return { ok: false, error: `${c.name} did not answer. Try again in a minute.` };
}

// ---------- for the pages ----------
const SAY = {
  'claude-plan': 'Signed in with your Claude account.', 'codex-plan': 'Signed in with your ChatGPT plan, only for Agent Studio.', 'claude-key': 'API key saved on this computer. Agents that pick it are charged per use.',
  'openai-key': 'API key saved on this computer. Agents that pick it are charged per use.', 'openrouter-key': 'API key saved on this computer. For text steps only.', gemini: 'Connected.',
};
function view(id, st, checkedAt, limitUsd) {
  const c = CONNECTIONS[id];
  const claude = id === 'claude-plan' ? { place: claudeHome.place(), stopped: !!st?.stopped } : {};
  const state = !st ? 'checking' : st.signedIn ? 'ready' : st.expired ? 'expired' : st.error || (st.saved && st.installed === false) ? 'problem' : 'off';
  const message = !st ? 'Checking…' : state === 'ready' ? (claude.place === 'separate' ? 'Signed in with your Claude account, only for Agent Studio.' : SAY[id])
    : state === 'expired' ? (st.saved ? 'The key was refused. Add a new one. Your settings are kept.' : `Your ${id === 'codex-plan' ? 'ChatGPT' : c.name} sign-in ended. Your settings are kept.`)
      : st.installed === false ? `Install ${c.cli} first.` : st.stopped ? 'You stopped using Claude in the Studio. Your sign-in is still there.' : state === 'problem' ? `Could not check it: ${st.error}` : c.kind === 'key' ? 'No key saved.' : 'Not signed in.';
  return { id, provider: c.provider, kind: c.kind, name: c.name, letter: c.letter, status: state, installed: st ? st.installed !== false : null,
    account: st?.signedIn ? st.account || st.method || null : null, plan: st?.plan || null, pays: paid(id) ? 'paid' : 'plan', paysText: paid(id) && c.kind === 'plan' ? 'Pay per use' : c.paysText, textOnly: !!c.textOnly, beta: !!c.beta,
    limitUsd: paid(id) ? limitUsd ?? null : null, checkedAt: checkedAt ? new Date(checkedAt).toISOString() : null, lastWorkedAt: memo(id).lastWorkedAt || null, message, ...claude };
}
/** Every connection, without secrets. One that takes long to check shows as "checking" instead of holding up the page. */
export async function list({ fresh = false, waitMs = 6000, limitUsd = null } = {}) {
  return Promise.all(IDS.map(async (id) => {
    let timer; const late = new Promise((r) => { timer = setTimeout(r, waitMs, null); });
    const st = await Promise.race([status(id, { fresh }), late]); clearTimeout(timer);
    return view(id, st, cache.get(id)?.at, limitUsd);
  }));
}
/** Check all of them once in the background, so the first run does not have to guess. */
export function warmUp() { for (const id of IDS) status(id).catch(() => {}); }
export const forProvider = (provider) => DEFAULT_FOR[provider] || 'claude-plan';
