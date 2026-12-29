// One agent session on any provider. The runner (a whole step) and the fan-out (one item) both start sessions here, so
// Claude, Codex and Gemini get the same treatment: live log, resume, fork, stop, and usage in one shape.
// What differs per provider lives in its adapter in providers.js: launch(options) and read(event, state).
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { P, subscriptionEnv } from './util.js';
import { permissionsFor } from './agents.js';
import { mcpConfigFor } from './gateway.js';
import { directTools } from './apps.js';
import { isNetworkError } from './stages.js';
import * as providers from './providers.js';
import * as ledger from './ledger.js';
import * as connections from './connections.js';
import * as settings from './settings.js';
import * as permissions from './permissions.js';
import * as sandbox from './sandbox.js';
import * as web from './web-pictures.js';
import { endGrant } from './google/tools.js';
import { CONNECTIONS, DEFAULT_FOR } from './refs.js';

// ---------- how many sessions may run side by side ----------
// Two limits: one per connection (Codex allows two at most), and one for the whole computer, from its memory or the user's own
// choice in Settings. OpenRouter is one small web request, so it does not count toward the computer's limit.
const CAPS = { claude: 6, openai: 2, gemini: 2, openrouter: 4, ...JSON.parse(process.env.STUDIO_SESSION_CAPS || '{}') };
const connOf = (id) => (CONNECTIONS[id] ? id : DEFAULT_FOR[id] || id);
export const capFor = (id) => CAPS[connOf(id)] || CAPS[CONNECTIONS[connOf(id)]?.provider] || 2;
const light = (c) => !!CONNECTIONS[c]?.textOnly;
export const capForAll = () => CAPS.all || settings.get().concurrency;
const active = new Map(); let queue = []; const listeners = new Set();
const count = (c) => active.get(c) || 0;
const total = () => [...active].reduce((n, [c, k]) => n + (light(c) ? 0 : k), 0);
/** Is a session of this connection running or waiting for a place? */
export const busy = (id) => count(connOf(id)) > 0 || queue.some((q) => q.c === connOf(id));
/** Is there room for one more session on this connection? */
export const hasRoom = (id) => { const c = connOf(id); return count(c) < capFor(c) && (light(c) || total() < capForAll()); };
/** Called whenever a session ended, so steps that wait for room can start. Returns a function that stops listening. */
export const onFree = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
/** Take a place without waiting (ask hasRoom first). Returns a function that frees it again. */
export function takePlace(id) {
  const c = connOf(id); active.set(c, count(c) + 1);
  let once = false;
  return () => {
    if (once) return; once = true;
    active.set(c, count(c) - 1);
    for (const q of [...queue]) if (hasRoom(q.c)) { queue = queue.filter((x) => x !== q); q.go(takePlace(q.c)); }
    setImmediate(() => { for (const fn of listeners) fn(); });
  };
}
/** Wait for a free place. Resolves with a function that frees it again, or null when `sleepers` woke it (the run was stopped). */
export function place(id, sleepers) {
  const c = connOf(id);
  if (hasRoom(c)) return Promise.resolve(takePlace(c));
  return new Promise((resolve) => {
    const q = { c, go: (free) => { sleepers?.delete(wake); resolve(free); } };
    const wake = () => { if (queue.includes(q)) { queue = queue.filter((x) => x !== q); q.go(null); } };
    queue.push(q); sleepers?.add(wake);
  });
}

const LOST = /no conversation found|session (id )?.{0,60}not found|no (rollout|session|thread) found|thread not found/i;

/**
 * Start a session. Options: { provider, connection (whose account; default: the provider's plan), agent, model, effort, prompt, label, env, rawFile, resumeId, fork, deny, allowExtra,
 * noRead (folders it may not look into), limits: { test, askFirst, can, spendOk } (permissions.js), budgetUsd, onLog(entry), onSession(id), io: { dir, outputs, inputs }, maxTokens }. The last two are for text-only providers.
 * Returns { child, command, cancel(signal), done }. `done` never rejects:
 *   { ok, code, signal, error, text, sessionId, usage, costUsd, billing, estimated, models, network, lostSession, signInLost, stderr, ms }
 */
export function startSession(o) {
  const prov = providers.get(o.provider || 'claude');
  const connection = o.connection || DEFAULT_FOR[prov.id];
  let own; // the only account this program gets
  try { own = connections.envFor(connection); } catch (e) {
    // Its key was removed a moment ago: nothing starts, and the step hears why.
    const r = { ok: false, code: 1, signal: null, error: e.message, startError: '', text: '', sessionId: undefined, usage: { turns: 0, ms: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, costUsd: 0, connection, signInLost: true, billing: 'plan', stderr: '', ms: 0, network: false, lostSession: false, said: e.message };
    return { child: { pid: undefined, kill() {} }, provider: prov, connection, command: prov.name, cancel() {}, done: Promise.resolve(r) };
  }
  // An agent whose commands nothing holds back gets no tool that acts outside this computer.
  const held = prov.textOnly || sandbox.fenced(o.agent, prov.id);
  const limits = { ...o.limits, ...(held ? {} : { unfenced: true, spendOk: false }) };
  if (!held) o.onLog?.({ kind: 'info', text: `${prov.name} can not hold this agent's commands in a sandbox here, so its sending, publishing and paid tools are switched off for this step.` });
  // Nobody works without limits, also when an older agent file asks for it.
  const agent = o.agent.permissionMode === 'bypassPermissions' ? { ...o.agent, permissionMode: 'acceptEdits' } : o.agent;
  const perms = permissionsFor(agent);
  // Apps Claude reaches by itself never pass the Studio, so their tools are taken away here when they may not run.
  const direct = prov.id === 'claude' ? directTools(o.agent.apps) : [];
  const noDirect = permissions.directDenied([...perms.allowed, ...direct], limits);
  // A test run has no shell and no web page access: with those it could send something past the Studio.
  const off = limits.test ? ['Bash', 'WebFetch', 'Agent'] : [];
  const allowed = [...perms.allowed, ...direct, ...(o.allowExtra?.(perms.allowed) || [])].filter((t) => !noDirect.includes(t) && !off.some((x) => t === x || t.startsWith(`${x}(`)));
  const pictures = !prov.textOnly && web.offered(o.agent, { project: o.env?.AGENT_STUDIO_RUN, test: limits.test }) && !(o.deny || []).includes('WebFetch') && !Array.isArray(limits.can);
  const prompt = pictures ? `${o.prompt}\n\n${web.HINT}` : o.prompt;
  const mcpConfig = prov.textOnly ? null : mcpConfigFor(o.agent.name, [...(o.agent.apps || []), ...(pictures ? ['web'] : [])], { project: o.env?.AGENT_STUDIO_RUN, step: o.env?.AGENT_STUDIO_STAGE, limits });
  if (mcpConfig) allowed.push(mcpConfig.toolPattern);
  const resumeId = prov.canResume ? o.resumeId : undefined;
  const spec = prov.launch({ agent, claudeApps: direct.some((t) => !noDirect.includes(t)), model: o.model, effort: o.effort, label: o.label, resumeId, fork: !!(resumeId && o.fork),
    allowed, denied: [...perms.denied, ...noDirect, ...off, ...(o.deny || [])], addDirs: [...perms.addDirs, ...(o.env?.AGENT_STUDIO_RUN || !o.io?.dir ? [] : [o.io.dir])], fence: { project: o.env?.AGENT_STUDIO_RUN, dir: o.io?.dir, noRead: o.noRead, shell: !limits.test && sandbox.hasShell(agent) }, budgetUsd: o.budgetUsd, mcpConfig, prompt, io: o.io, maxTokens: o.maxTokens });
  // Claude Code loads the agent file itself. Other providers get it in front of the task (a resumed session already has it).
  const stdin = spec.stdin ?? (spec.prefix && !resumeId ? `# Your agent instructions\n\n${spec.prefix}\n\n# Your task\n\n${prompt}` : prompt);
  const t0 = Date.now();
  const child = spawn(spec.cmd, spec.args, { cwd: P.root, env: subscriptionEnv({ ...o.env, ...permissions.spendEnv(limits) }, { ...spec.env, ...own }), stdio: ['pipe', 'pipe', 'pipe'] });
  child.stdin.on('error', () => { /* the program ended before it read the prompt; its exit says why */ });
  child.stdin.end(stdin);
  const st = { sessionId: undefined, usage: null, costUsd: null, text: '', error: null, models: undefined, ended: false };
  let raw = null;
  if (o.rawFile) { fs.mkdirSync(path.dirname(o.rawFile), { recursive: true }); raw = fs.createWriteStream(o.rawFile, { flags: 'a' }); }
  let buf = ''; let stderr = '';
  const line = (l) => {
    if (!l) return;
    raw?.write(`${l}\n`);
    let ev; try { ev = JSON.parse(l); } catch { o.onLog?.({ kind: 'text', text: l.slice(0, 500) }); return; }
    if (!ev || typeof ev !== 'object') return;
    const had = st.sessionId;
    for (const e of prov.read(ev, st) || []) o.onLog?.(e);
    if (st.sessionId && st.sessionId !== had) o.onSession?.(st.sessionId);
  };
  child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
  child.stdout.on('data', (c) => { buf += c; let i; while ((i = buf.indexOf('\n')) >= 0) { line(buf.slice(0, i).trim()); buf = buf.slice(i + 1); } });
  child.stderr.on('data', (c) => { stderr = (stderr + c).slice(-20000); });
  const done = new Promise((resolve) => {
    let startError = '';
    child.on('error', (e) => { startError = `Could not start ${prov.name}: ${e.message}`; o.onLog?.({ kind: 'error', text: startError }); if (child.pid === undefined) finish(1, null); });
    let over = false;
    const finish = (code, signal) => {
      if (over) return; over = true;
      line(buf.trim()); buf = ''; raw?.end();
      if (mcpConfig) endGrant(mcpConfig.token); // worth nothing from now on
      if (mcpConfig && o.env?.AGENT_STUDIO_STAGE) for (const f of [mcpConfig.file, mcpConfig.file.replace(/\.json$/, '.gemini.json')]) fs.rmSync(f, { force: true }); // the note was for this session only
      const failed = code !== 0 || !!st.error;
      const said = failed ? [st.error, startError, stderr].filter(Boolean).join(' ').trim() : '';
      const signInLost = failed && connections.signInRefused(said, prov.id);
      if (signInLost) connections.signInFailed(connection); else if (!failed) connections.worked(connection);
      const model = st.models?.[0] || o.model;
      let { costUsd } = st; let estimated;
      if (costUsd == null && prov.id === 'claude' && st.usage) { costUsd = ledger.estimate(model, st.usage); estimated = costUsd != null || undefined; }
      resolve({ ok: !failed, code, signal, error: st.error, startError, text: st.text, sessionId: st.sessionId || resumeId, usage: { turns: 0, ms: Date.now() - t0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, ...(st.usage || {}) },
        costUsd, connection, signInLost, billing: connections.paid(connection) ? 'api' : 'plan', estimated, models: st.models, stderr, ms: Date.now() - t0, network: !signInLost && failed && isNetworkError(said), lostSession: failed && !!resumeId && LOST.test(said), said });
    };
    child.on('close', finish);
  });
  const shown = spec.args.map((a) => (/[\s,()*]/.test(a) ? JSON.stringify(a) : a)).join(' ');
  return { child, provider: prov, connection, command: `${path.basename(spec.cmd)} ${shown}`, cancel: (sig = 'SIGTERM') => child.kill(sig), done };
}
