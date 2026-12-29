// A blind comparison: the same script step, written once by each of several models, shown to the user under letters.
// Everything is in .studio/compare/<id>/: compare.json (what the user may see), <label>/ (the files), compare.md (to read),
// and hidden/mapping.json (who wrote what, its cost and its logs), which stays closed until the user picks one.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { P, HttpError, readJson, writeJson, assertSlug } from './util.js';
import { getAgent } from './agents.js';
import { startSession } from './sessions.js';
import { inputPaths, stageDef } from './steps.js';
import * as providers from './providers.js';
import * as connections from './connections.js';
import * as openrouter from './openrouter.js';
import * as settings from './settings.js';
import * as ledger from './ledger.js';

const DIR = path.join(P.studio, 'compare');
export const LIMIT_USD = 2;
// One request each, so a model that thinks for long can not run past this.
const MAX_TOKENS = 32000;
export const WRITERS = [
  { name: 'Claude', provider: 'claude' }, // the step's own agent and model, on the user's Claude plan
  { name: 'GPT-6.3 Astra', provider: 'openrouter', model: 'openai/gpt-6.3-astra' },
  { name: 'Kimi K3.1 Pro', provider: 'openrouter', model: 'moonshotai/kimi-k3.1-pro' },
  { name: 'DeepSeek V4.1 Flash', provider: 'openrouter', model: 'deepseek/deepseek-v4.1-flash-1214' },
];
/** GPT through the user's own ChatGPT plan. It joins only when Codex is really signed in. */
export const CODEX_WRITER = { name: 'GPT-6.3 Astra (Codex, ChatGPT plan)', provider: 'openai', model: 'gpt-6.3-astra' };
export async function writersNow() { return (await providers.status('openai', { fresh: true })).method === 'ChatGPT account' ? [...WRITERS, CODEX_WRITER] : WRITERS; }
// The connection each kind of writer needs, and why it is left out when that connection is not ready.
const NEEDS = { claude: ['claude-plan', 'Your Claude plan'], openai: ['codex-plan', 'Your ChatGPT plan'], openrouter: ['openrouter-key', 'OpenRouter credits'] };
const WHY = { 'claude-plan': 'Claude is not signed in.', 'codex-plan': 'ChatGPT is not signed in.', 'openrouter-key': 'OpenRouter is not connected.' };
/** Every writer there is, with who pays, and for the ones that can't join the reason: [{ name, pays, ready, reason }]. */
export async function everyone() {
  return Promise.all([...WRITERS, CODEX_WRITER].map(async (w) => {
    const [id, pays] = NEEDS[w.provider]; const st = await connections.status(id);
    const ready = !!st.signedIn && (w.provider !== 'openai' || st.method === 'ChatGPT account');
    return { ...w, pays, connection: id, ready, reason: ready ? null : st.stopped ? 'You stopped using Claude in the Studio.' : st.expired ? 'Its sign-in ended.' : WHY[id] };
  }));
}
/** What the page shows before Start. Nothing is written or paid; only OpenRouter's public price list is read. */
export async function quote(runId, opts) {
  const all = await everyone(); const writers = all.filter((w) => w.ready);
  const e = await estimate(runId, { ...opts, writers });
  const blocked = writers.length < 2 ? 'A comparison needs at least two models. Connect another account first.'
    : running() ? 'Another comparison is being written. Wait until it is done.' : refusal(e, LIMIT_USD);
  return { limitUsd: LIMIT_USD, likely: e.likely, most: e.most, blocked, writers: all.map(({ name, pays, ready, reason, connection }) => ({ name, pays, connection, ready, reason, ...(ready ? e.writers.find((x) => x.name === name) : {}) })) };
}
/** Why this may not start, or null. */
function refusal(est, limitUsd) {
  const { monthlyPaidUsd: month, permissions } = settings.get(); const spent = ledger.paidThisMonth().usd;
  if (est.most > 0 && permissions.spend === 'never') return 'Paid models are switched off in Settings. Nothing was sent.';
  if (month != null && est.most > 0 && spent + est.most > month) return `This could cost up to $${est.most.toFixed(2)}, and $${spent.toFixed(2)} of this month's $${month.toFixed(2)} limit is used. Nothing was sent.`;
  if (est.most > limitUsd) return `This could cost up to $${est.most.toFixed(2)}, over the $${limitUsd.toFixed(2)} limit. Nothing was sent.`;
  return null;
}
const active = new Map(); // id -> the sessions of a comparison this Studio is writing
let starting = false;
const running = () => starting || active.size > 0;
/** The Start button: only for the price that was shown. Answers as soon as the writing is under way. */
export async function begin(runId, { most, ...opts } = {}) {
  if (typeof most !== 'number' || !Number.isFinite(most)) throw new HttpError(400, 'Look at the price first.');
  if (running()) throw new HttpError(409, 'Another comparison is being written. Wait until it is done.');
  starting = true;
  try {
    const writers = (await everyone()).filter((w) => w.ready);
    if (writers.length < 2) throw new HttpError(400, 'A comparison needs at least two models. Nothing was sent.');
    return await new Promise((ok, no) => {
      start(runId, { ...opts, writers, shownUsd: most, onStart: (id) => ok({ id }) }).catch((e) => { if (!e.status) console.error('Comparison:', e.message); no(e); });
    });
  } finally { starting = false; }
}
/** Stop the writers that are still busy. What is finished can still be read and picked. */
export function stop(id) {
  load(id); const s = active.get(id);
  if (!s) throw new HttpError(409, 'This comparison is not being written any more.');
  for (const x of s) x.cancel();
  return { ok: true };
}
const dirOf = (id) => { assertSlug(id, 'Comparison'); return path.join(DIR, id); };

/** What every writer gets: the step's own prompt from the run, pointed at an empty folder. */
function job(runId, stageId) {
  assertSlug(runId, 'Run');
  const runDir = path.join(P.projects, runId);
  const run = readJson(path.join(runDir, 'run.json'));
  const s = run?.stages.find((x) => x.id === stageId);
  if (!s) throw new HttpError(404, `No step "${stageId}" in run ${runId}.`);
  const from = path.join(runDir, s.folder);
  if (!fs.existsSync(path.join(from, 'prompt.md'))) throw new HttpError(400, `"${stageId}" has not run yet in this run.`);
  const agent = getAgent(s.agent);
  if (!agent) throw new HttpError(404, `Agent "${s.agent}" not found.`);
  const text = fs.readFileSync(path.join(from, 'prompt.md'), 'utf8');
  return { agent, from, outputs: stageDef(run, s).outputs, inputs: inputPaths({ runDir: () => runDir }, run, s),
    prompt: (dir) => `${text.replaceAll(from, dir)}\n\n## This is a fresh draft\n\nWrite it from scratch, from the brief, the notes and the input files. Notes that speak of an earlier version say what the user wants; do not look for or open that earlier version. Write only the listed outputs and handoff.json, and do not mention which AI you are.\n` };
}

/** What it will cost, before anything is sent: { writers: [{ name, likely, most }], likely, most } in dollars. */
export async function estimate(runId, { stageId = 'script', writers = WRITERS } = {}) {
  const j = job(runId, stageId); if (!writers.some((w) => w.provider === 'openrouter')) return { writers: writers.map((w) => ({ name: w.name, likely: 0, most: 0 })), likely: 0, most: 0 };
  const list = await openrouter.prices().catch(() => { throw new HttpError(502, 'Could not read the prices from OpenRouter. Nothing was sent. Try again in a moment.'); });
  const rows = writers.map((w) => {
    if (w.provider !== 'openrouter') return { name: w.name, likely: 0, most: 0 };
    const p = list[w.model];
    if (!p || !(p.in >= 0) || !(p.out >= 0)) throw new HttpError(400, `OpenRouter has no price for ${w.model}.`);
    const chars = openrouter.messages({ agent: j.agent, prompt: j.prompt('/x'), io: { dir: '/x', outputs: j.outputs, inputs: j.inputs } }).reduce((n, m) => n + m.content.length, 0);
    const input = Math.ceil(chars / 3); // on the high side: English is nearer 4 characters a token
    return { name: w.name, likely: input * p.in + 18000 * p.out, most: input * p.in + MAX_TOKENS * p.out };
  });
  return { writers: rows, likely: rows.reduce((n, r) => n + r.likely, 0), most: rows.reduce((n, r) => n + r.most, 0) };
}

/** Run all writers side by side. Resolves when every one has ended. */
export async function start(runId, { stageId = 'script', writers = WRITERS, limitUsd = LIMIT_USD, shownUsd = null, onStart } = {}) {
  const est = await estimate(runId, { stageId, writers });
  const no = refusal(est, limitUsd);
  if (no) throw new HttpError(400, no);
  if (shownUsd != null && est.most > shownUsd + 0.005) throw new HttpError(409, `The price went up to $${est.most.toFixed(2)} at most. Nothing was sent. Look at it again first.`);
  const j = job(runId, stageId);
  const id = `${new Date().toISOString().slice(0, 16).replace(/[-T:]/g, '')}-${crypto.randomBytes(2).toString('hex')}`;
  const root = dirOf(id); const hidden = path.join(root, 'hidden');
  fs.mkdirSync(hidden, { recursive: true, mode: 0o700 });
  const order = [...writers];
  for (let i = order.length - 1; i > 0; i--) { const k = crypto.randomInt(i + 1); [order[i], order[k]] = [order[k], order[i]]; }
  const labels = order.map((_, i) => String.fromCharCode(65 + i));
  const state = { id, runId, stageId, createdAt: new Date().toISOString(), status: 'running', pid: process.pid, labels: labels.map((label) => ({ label, ok: null })) };
  const mapping = Object.fromEntries(labels.map((l, i) => [l, { name: order[i].name, provider: order[i].provider, model: order[i].model || j.agent.model }]));
  const keep = () => { writeJson(path.join(root, 'compare.json'), state); writeJson(path.join(hidden, 'mapping.json'), mapping); };
  keep();
  const folders = []; const sessions = []; active.set(id, sessions); onStart?.(id);
  try { await Promise.all(order.map(async (w, i) => {
    const label = labels[i]; const kept = path.join(root, label); fs.mkdirSync(kept);
    // Agents can not open the Studio's own folder, so each writes in a folder of its own. The result is moved here afterwards.
    const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'draft-')));
    folders.push(dir);
    const web = w.provider === 'openrouter';
    const model = w.model || j.agent.model;
    if (/fable/i.test(model || '')) throw new HttpError(400, 'Fable models are not used.');
    const session = startSession({
      provider: w.provider, agent: j.agent, model, effort: web ? 'medium' : j.agent.effort, prompt: j.prompt(dir), label: `compare ${id} ${label}`,
      deny: ['WebSearch', 'WebFetch', `Read(/${j.from}/**)`], noRead: [j.from], io: { dir, outputs: j.outputs, inputs: j.inputs }, maxTokens: MAX_TOKENS, rawFile: path.join(hidden, `${label}.jsonl`),
    });
    sessions.push(session); const r = await session.done;
    // Claude is kept away from the script that exists. Codex has no such switch, so its log is checked afterwards.
    const peeked = w.provider === 'openai' && [`${path.basename(j.from)}/`, 'hidden/', ...folders.filter((f) => f !== dir).map((f) => path.basename(f))].some((x) => fs.readFileSync(path.join(hidden, `${label}.jsonl`), 'utf8').includes(x));
    fs.cpSync(dir, kept, { recursive: true }); fs.rmSync(dir, { recursive: true, force: true });
    const missing = j.outputs.filter((o) => !fs.existsSync(path.join(kept, o.file)));
    state.labels[i].ok = r.ok && !missing.length && !peeked;
    Object.assign(mapping[label], { model: r.models?.[0] || model, costUsd: r.costUsd, paid: web, ms: r.ms, usage: r.usage, error: state.labels[i].ok ? undefined : peeked ? 'It opened a script it should not see.' : r.error || `Missing ${missing.map((o) => o.file).join(', ')}` });
    keep();
  })); } finally { active.delete(id); state.status = 'ready'; keep(); }
  fs.writeFileSync(path.join(root, 'compare.md'), markdown(root, state));
  return { id, dir: root, finished: state.labels.filter((l) => l.ok).length, of: labels.length, spentUsd: Object.values(mapping).filter((m) => m.paid).reduce((n, m) => n + (m.costUsd || 0), 0) };
}

/** One script the way the user reads it: the same plain table for every writer, so the layout gives nothing away. */
function script(root, label) {
  const dir = path.join(root, label);
  const raw = readJson(path.join(dir, 'beats.json'));
  const list = Array.isArray(raw) ? raw : raw?.beats || [];
  const s = (v) => (Array.isArray(v) ? v.join(' / ') : String(v ?? '')).trim();
  const beats = list.map((b) => ({ say: s(b.vo_text ?? b.vo ?? b.voiceover), show: s(b.on_screen_text ?? b.on_screen), picture: s(b.visual_idea ?? b.visual) }));
  const words = beats.map((b) => b.say.replace(/\[[^\]]*\]/g, '')).join(' ').split(/\s+/).filter(Boolean).length;
  let full = ''; try { full = fs.readFileSync(path.join(dir, 'script.md'), 'utf8'); } catch { /* did not finish */ }
  return { beats, words, seconds: Math.round((words / 178) * 60), full };
}

function markdown(root, state) {
  const cell = (t) => t.replace(/\s+/g, ' ').replaceAll('|', '/');
  return [`# Which script is best?`, '', 'The same brief, written by different AIs. Read them and pick a letter. The names stay hidden until you pick.', '',
    ...state.labels.flatMap(({ label, ok }) => {
      if (!ok) return [`## ${label}`, '', 'This one did not finish.', ''];
      const x = script(root, label);
      return [`## ${label}`, '', `${x.words} words, about ${x.seconds} s`, '', '| | Voice | On screen |', '|---|---|---|', ...x.beats.map((b, i) => `| ${i + 1} | ${cell(b.say)} | ${cell(b.show)} |`), ''];
    })].join('\n');
}

const alive = (pid) => { if (!pid) return false; try { process.kill(pid, 0); return true; } catch { return false; } };
/** A comparison whose Studio was closed in the middle is over: what was finished can be read, the rest did not finish. */
const settled = (s) => (s && s.status === 'running' && !active.has(s.id) && (s.pid === process.pid || !alive(s.pid)) ? { ...s, status: 'ready' } : s);
const load = (id) => { const state = settled(readJson(path.join(dirOf(id), 'compare.json'))); if (!state) throw new HttpError(404, 'That comparison does not exist.'); return state; };

export function list() {
  let names = []; try { names = fs.readdirSync(DIR); } catch { /* none yet */ }
  return names.sort().reverse().map((n) => settled(readJson(path.join(DIR, n, 'compare.json')))).filter(Boolean);
}

/** What the user sees. Who wrote which is added only after the pick. */
export function view(id) {
  const root = dirOf(id); const state = load(id);
  const scripts = state.labels.map((l) => ({ ...l, ...(l.ok ? script(root, l.label) : {}) }));
  const map = state.pick ? readJson(path.join(root, 'hidden', 'mapping.json')) : null;
  return { ...state, pid: undefined, labels: undefined, scripts, writers: map ? Object.fromEntries(Object.entries(map).map(([k, m]) => [k, { name: m.name, model: m.model, costUsd: m.paid ? m.costUsd ?? null : 0, ms: m.ms }])) : undefined };
}

export function pick(id, label) {
  const state = load(id);
  if (state.status !== 'ready') throw new HttpError(409, 'The scripts are still being written.');
  if (state.pick) throw new HttpError(409, `You already picked ${state.pick}.`);
  if (!state.labels.some((l) => l.label === label && l.ok)) throw new HttpError(400, 'Pick one of the finished scripts.');
  writeJson(path.join(dirOf(id), 'compare.json'), { ...state, pick: label, pickedAt: new Date().toISOString() });
  return view(id);
}
