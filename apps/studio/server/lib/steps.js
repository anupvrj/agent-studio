// Two kinds of pipeline stage that are not a single agent session:
//   tool:    a script (node, python or shell) does the work. No Claude session, no tokens. Used for mechanical
//            steps such as downloading, scene cuts, voice generation, retiming, mixing and checks.
//   forEach: one small agent session per item (for example per scene), run side by side, at most `maxParallel`
//            at a time. Each item has its own versions, so changing one scene
//            runs only that scene again.
// Both finish through finishStage, so the run page, chats and retries treat them like any other stage.
import fs from 'node:fs';
import path from 'node:path';
import { apiValue } from '../../lib/cost.js';
import { spawn } from 'node:child_process';
import { P, readJson, writeJson, subscriptionEnv, crashLine } from './util.js';
import { getAgent } from './agents.js';
import * as vault from './vault.js';
import { saysOk, isRender, isNetworkError, RETRY_DELAYS, setAsideHandoff, asText, readHandoff, questionsOf } from './stages.js';
import { startSession, place, capFor } from './sessions.js';
import { itemInputs, modelFor, settleRefs } from './inputs.js';
import { sessionHome, costLine } from './turns.js';
import * as history from './history.js';
import * as ledger from './ledger.js';
import * as approvals from './approvals.js';
import { limitsFor, usesCredits } from './limits.js';
import * as away from './away.js';
import { mayUseKeys, spendEnv } from './permissions.js';

const short = (t, n = 300) => { const s = String(t ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n)}…` : s; };

export const stageDef = (run, s) => run.pipeline.stages.find((x) => x.id === s.id);

/** Absolute paths of this stage's inputs, keyed "<stage>.<output>". */
export function inputPaths(runner, run, s) {
  const p = run.pipeline; const def = stageDef(run, s);
  const refs = def.inputs?.length ? def.inputs : def.needs.flatMap((n) => (p.stages.find((x) => x.id === n)?.outputs || []).map((o) => `${n}.${o.name}`));
  const out = {};
  for (const ref of refs) {
    const [from, name] = ref.split('.');
    const src = p.stages.find((x) => x.id === from); const st = run.stages.find((x) => x.id === from);
    const o = src?.outputs.find((x) => x.name === name);
    if (o && st) out[ref] = path.join(runner.runDir(run.id), st.folder, o.file);
  }
  return out;
}

export const addUsage = (a = {}, b = {}) => Object.fromEntries(['turns', 'ms', 'input', 'output', 'cacheRead', 'cacheWrite'].map((k) => [k, (a[k] || 0) + (b[k] || 0)]));

/** Close a tool or fan-out stage: check outputs and handoff, set the status, then let the run carry on. */
export function finishStage(runner, run, s, { problems = [], summary } = {}) {
  const dir = path.join(runner.runDir(run.id), s.folder);
  delete s.pid; runner.procs.delete(`${run.id}/${s.id}`);
  s.finishedAt = new Date().toISOString();
  runner.addUp(run);
  if (s.status === 'cancelled') { runner.save(run); runner.tick(run); return; }
  if (approvals.holds(runner, run, s)) { runner.save(run); runner.tick(run); return; } // an item asked for the user's OK
  const handoff = readHandoff(dir);
  // The step needs the user to choose something: it waits, and the other branches keep going.
  if (!problems.length && handoff?.status === 'needs_input') {
    s.status = 'needs_input'; s.summary = handoff.summary;
    s.questions = handoff.questions?.length ? handoff.questions : [handoff.summary || 'What should this step do next?'];
    runner.log(run, { stage: s.id, kind: 'gate', text: `"${s.id}" asks: ${short(questionsOf(s).map((q) => q.text).join(' / '))}` });
    runner.save(run); runner.tick(run); return;
  }
  if (isRender(s) && handoff?.status !== 'skipped' && !runner.noteVideo(run, s)) problems.push('No video file was made.');
  if (handoff?.status && !saysOk(handoff.status) && handoff.status !== 'skipped') problems.push(`Step reported: ${short(handoff.summary || handoff.status)}`);
  const def = stageDef(run, s);
  const missing = handoff?.status === 'skipped' ? [] : (def?.outputs || []).filter((o) => !fs.existsSync(path.join(dir, o.file))).map((o) => o.file);
  if (missing.length) problems.push(`Missing outputs: ${missing.join(', ')}`);
  s.say = asText(handoff?.for_user);
  s.summary = handoff?.summary || summary;
  if (problems.length) {
    s.status = 'failed'; s.error = problems.join(' ');
    runner.log(run, { stage: s.id, kind: 'error', text: `"${s.id}" failed: ${s.error}` });
  } else {
    s.status = 'done'; for (const k of ['netRetries', 'awayRounds', 'restarts']) delete s[k];
    runner.log(run, { stage: s.id, kind: 'result', text: `"${s.id}" done${s.summary ? `: ${short(s.summary, 240)}` : ''}` });
    history.saveFinished(runner, run, s);
  }
  runner.save(run);
  runner.tick(run);
}

/** Run a tool step. Exit 0 = done, 3 = nothing to do (skipped), 2 = cannot do it here (falls back to the
 *  stage's fallbackAgent when it has one), anything else = failed. */
export function launchTool(runner, run, s, def, { NODE_PATH }) {
  const dir = path.join(runner.runDir(run.id), s.folder);
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(path.join(runner.runDir(run.id), 'logs'), { recursive: true });
  const script = path.resolve(P.root, def.tool);
  if (!script.startsWith(P.root) || !fs.existsSync(script)) {
    s.status = 'failed'; s.error = `Tool script not found: ${def.tool}`;
    runner.log(run, { stage: s.id, kind: 'error', text: s.error }); runner.save(run); return;
  }
  const cmd = /\.py$/.test(script) ? 'python3' : /\.sh$/.test(script) ? 'bash' : 'node';
  const env = subscriptionEnv({
    PATH: NODE_PATH, SUITE_ROOT: P.root, RUN_ID: run.id, RUN_DIR: runner.runDir(run.id), STAGE_ID: s.id, STAGE_DIR: dir,
    INPUTS: JSON.stringify(inputPaths(runner, run, s)), STAGE_ARGS: JSON.stringify(def.args || {}),
    STAGE_NOTES: (s.notes || []).join('\n'),
    // App keys from the vault (only for tool steps, which call the app's API directly), when this step may use credits.
    ...(mayUseKeys(limitsFor(run, s)) && vault.secret('elevenlabs') ? { ELEVENLABS_API_KEY: vault.secret('elevenlabs') } : {}),
    ...(mayUseKeys(limitsFor(run, s)) && vault.secret('heygen') ? { HEYGEN_API_KEY: vault.secret('heygen') } : {}),
    ...spendEnv(limitsFor(run, s)),
  });
  s.status = 'running'; s.startedAt = new Date().toISOString(); s.kind = 'tool'; s.model = 'tool'; delete s.error; delete s.finishedAt;
  s.costUsd = 0; s.usage = { turns: 0, ms: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  s.command = `${cmd} ${path.relative(P.root, script)}`;
  runner.log(run, { stage: s.id, kind: 'info', text: `Starting "${s.id}" as a tool step (${path.relative(P.root, script)}), no Claude session` });
  runner.save(run);
  const t0 = Date.now(); const credits = ledger.creditsIn(dir);
  const child = spawn(cmd, [script], { cwd: P.root, env, stdio: ['ignore', 'pipe', 'pipe'] });
  runner.procs.set(`${run.id}/${s.id}`, child);
  s.pid = child.pid;
  const raw = fs.createWriteStream(path.join(runner.runDir(run.id), 'logs', `${s.folder}.log`), { flags: 'a' });
  let buf = ''; let errTail = '';
  child.stdout.on('data', (c) => {
    raw.write(c); buf += c.toString();
    let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (line) runner.log(run, { stage: s.id, kind: 'text', text: short(line, 500) }); }
  });
  child.stderr.on('data', (c) => { raw.write(c); errTail = (errTail + c.toString()).slice(-4000); });
  child.on('error', (e) => runner.log(run, { stage: s.id, kind: 'error', text: `Could not start ${cmd}: ${e.message}` }));
  child.on('close', (code) => {
    raw.end();
    s.usage.ms = Date.now() - t0;
    ledger.add(runner.runDir(run.id), { stage: s.id, kind: 'tool', status: s.status === 'cancelled' ? 'stopped' : [0, 3].includes(code) ? 'ok' : code === 2 ? 'handed to an agent' : 'failed', ms: s.usage.ms, costUsd: 0, credits: ledger.creditsIn(dir) - credits || undefined });
    if (s.status === 'cancelled') return finishStage(runner, run, s);
    if (code === 2 && def.fallbackAgent) {
      runner.procs.delete(`${run.id}/${s.id}`); delete s.pid;
      s.toolFallback = true; if (s.forced) s.force = true; s.agent = def.fallbackAgent; s.status = 'pending';
      runner.log(run, { stage: s.id, kind: 'info', text: `The tool step can't do this one (${short(errTail.split('\n').filter(Boolean).pop() || 'no reason given')}), so agent ${def.fallbackAgent} does it instead.` });
      runner.save(run); runner.tick(run); return;
    }
    if (code === 3) {
      if (!fs.existsSync(path.join(dir, 'handoff.json'))) writeJson(path.join(dir, 'handoff.json'), { status: 'skipped', summary: 'Nothing to do for this run.' });
      return finishStage(runner, run, s, { summary: 'Skipped: nothing to do for this run.' });
    }
    // The script could not reach the internet: it is tried again by itself, except when that could cost credits twice.
    if (code !== 0 && isNetworkError(errTail) && !/127\.0\.0\.1|localhost/.test(errTail)) {
      const why = short(crashLine(errTail), 200); runner.procs.delete(`${run.id}/${s.id}`); delete s.pid; if (s.forced) s.force = true;
      if (!usesCredits(run, s) && runner.retryLater(run, s, why)) runner.noInternet(run, s, why); else runner.hold(run, s, why);
      runner.save(run); runner.tick(run); return;
    }
    const problems = code === 0 ? [] : [`Tool exited with code ${code}. ${short(crashLine(errTail), 600)}`];
    finishStage(runner, run, s, { problems });
  });
}

/** Read the list a forEach stage works through: { from: "<stage>.<output>", path: "scenes", where: { key: value } }. */
function itemsFor(runner, run, s, def) {
  const fe = def.forEach || {};
  const file = inputPaths(runner, run, s)[fe.from];
  let data = file ? readJson(file) : null;
  for (const k of String(fe.path || '').split('.').filter(Boolean)) data = data?.[k];
  let items = Array.isArray(data) ? data : [];
  if (fe.where) items = items.filter((it) => Object.entries(fe.where).every(([k, v]) => (Array.isArray(v) ? v.includes(it?.[k]) : it?.[k] === v)));
  return items;
}

/** A name for each item that stays the same when the list changes: its id, scene or key, else its place in the list. */
function keysFor(items) {
  const used = new Set();
  return items.map((it, i) => {
    let k = String(it?.id ?? it?.scene ?? it?.key ?? i + 1);
    if (used.has(k)) k = `${k}-${i + 1}`;
    used.add(k); return k;
  });
}

const folderOf = (dir, index) => path.join(dir, 'items', String(index + 1).padStart(2, '0'));

/** Give every item its own folder again when the list changed. Folders of other items move to previous/. */
function arrangeFolders(runner, run, s, dir, keys) {
  const before = s.itemOrder || [];
  const aside = path.join(dir, 'previous', `items-${new Date().toISOString().replace(/[:.]/g, '-')}`);
  let names = []; try { names = fs.readdirSync(path.join(dir, 'items')); } catch { /* first time */ }
  const moved = new Set();
  for (const n of names) {
    const i = Number(n) - 1;
    if (!before.length || (before[i] !== undefined && before[i] === keys[i])) continue;
    fs.mkdirSync(aside, { recursive: true });
    fs.renameSync(path.join(dir, 'items', n), path.join(aside, n)); moved.add(i);
  }
  keys.forEach((k, i) => {
    if (fs.existsSync(folderOf(dir, i))) return;
    const old = before.indexOf(k);
    const from = path.join(aside, String(old + 1).padStart(2, '0'));
    if (old >= 0 && moved.has(old) && fs.existsSync(from)) fs.cpSync(from, folderOf(dir, i), { recursive: true });
    else if (s.vers?.items?.[k]?.current) { fs.mkdirSync(folderOf(dir, i), { recursive: true }); history.placeItem(runner, run, s, k, i); }
  });
  s.itemOrder = keys;
}

/** One item: keep its earlier result when nothing it uses changed, else run its session. A dropped connection is tried
 *  again by itself, in the same session, waiting longer each time. Never rejects. */
async function runItem(runner, run, s, agent, o) {
  const { item, index, key, choice, sleepers } = o;
  const runDir = runner.runDir(run.id);
  const itemDir = folderOf(path.join(runDir, s.folder), index);
  const now = itemInputs(run, s, runDir, item, key);
  const base = { index, key, model: choice.model || undefined };
  const stopped = { ...base, status: 'cancelled', costUsd: 0, usage: {} };
  const finished = s.keepItems?.includes(key) && history.currentVersion(runner, run, s, key);
  if (finished) {
    if (s.forceItems) s.forceItems = s.forceItems.filter((k) => k !== key);
    return { ...base, model: finished.model, status: 'done', costUsd: 0, usage: {}, summary: finished.summary, reused: true };
  }
  const forced = s.forceItems?.includes(key);
  let open = s.itemRun?.[key];
  if (open && open.key !== now.key) open = null;
  if (!forced && !open) {
    const m = history.reuseItem(runner, run, s, key, index, now.key);
    if (m) {
      runner.log(run, { stage: s.id, kind: 'result', text: `Item ${key} kept version ${m.v}: nothing it uses has changed.` });
      return { ...base, status: 'done', costUsd: 0, usage: {}, summary: m.summary, reused: true };
    }
  }
  if (s.status !== 'running') return stopped;
  const fork = s.itemFork?.[key]; if (s.itemFork) delete s.itemFork[key];
  const startedAt = new Date().toISOString();
  let resumeId = open?.sessionId && sessionHome(open.connection, open.provider) === choice.connection ? open.sessionId : undefined;
  if (open?.sessionId && !resumeId) runner.oldSession(run, s, open.connection, open.provider, key);
  let forkId = !resumeId && fork?.sessionId && sessionHome(fork.connection, fork.provider) === choice.connection ? fork.sessionId : undefined;
  if (fork?.sessionId && !resumeId && !forkId) runner.oldSession(run, s, fork.connection, fork.provider, key);
  let costUsd = 0; let usage = {}; let r; let why = 'The Agent Studio was restarted or paused';
  for (let n = 0; ;) {
    r = await itemSession(runner, run, s, agent, { ...o, itemDir, inputKey: now.key, resumeId, forkId, from: fork?.v, why });
    if (!r) return { ...stopped, costUsd, usage };
    costUsd += r.costUsd || 0; usage = addUsage(usage, r.usage);
    if (s.status !== 'running') break;
    if (r.lostSession) {
      runner.log(run, { stage: s.id, kind: 'info', text: `The earlier session of item ${key} is gone, so it starts a new one.` });
      resumeId = undefined; forkId = undefined; continue;
    }
    if (!r.network || o.paid || n >= RETRY_DELAYS.length) break;
    runner.log(run, { stage: s.id, kind: 'info', text: `The connection dropped for item ${key}. Trying it again in ${Math.round(RETRY_DELAYS[n] / 1000)} s (${n + 1} of ${RETRY_DELAYS.length}).` });
    await new Promise((done) => {
      const wake = () => { clearTimeout(t); sleepers.delete(wake); done(); };
      const t = setTimeout(wake, RETRY_DELAYS[n]);
      sleepers.add(wake); // stopping the run wakes it, so it ends at once
    });
    if (s.status !== 'running') break;
    n += 1; resumeId = r.sessionId; forkId = undefined; why = 'Your connection dropped';
  }
  // Stopped by the user: the session is remembered, so Continue picks this item up where it was.
  if (s.status !== 'running') return { ...stopped, costUsd, usage };
  const limit = !r.ok && away.isLimit(r.said); const far = r.network || limit; // on hold: its session is kept
  if (s.itemRun && !far) delete s.itemRun[key];
  const h = readHandoff(itemDir);
  const ok = r.ok && (!h?.status || h.status === 'ok');
  const out = { ...base, model: r.models?.[0] || base.model, status: ok ? 'done' : 'failed', costUsd, usage, summary: h?.summary || (ok ? undefined : short(r.error || r.startError || r.stderr || `exit ${r.code}`)),
    signInLost: r.signInLost, error: r.error, network: !ok && r.network, limit: limit ? r.said : undefined,
    questions: r.ok && h?.status === 'needs_input' && h.questions?.length ? h.questions : undefined };
  if (ok) {
    if (s.forceItems) { s.forceItems = s.forceItems.filter((k) => k !== key); if (!s.forceItems.length) delete s.forceItems; }
    const settled = settleRefs(now.parts, itemInputs(run, s, runDir, item, key).parts);
    history.saveItem(runner, run, s, key, index, { by: 'agent', ...settled, summary: out.summary, sessionId: r.sessionId, provider: choice.provider, connection: choice.connection, model: out.model, costUsd, usage, startedAt, finishedAt: new Date().toISOString() });
  }
  runner.log(run, { stage: s.id, kind: ok ? 'result' : 'error', text: `Item ${key} ${ok ? 'done' : 'failed'} · ${((Date.now() - Date.parse(startedAt)) / 1000).toFixed(0)}s · ${apiValue(costUsd)}${out.summary ? ` · ${short(out.summary, 160)}` : ''}` });
  runner.save(run);
  return out;
}

/** One agent session for one item, on whichever provider the step uses. Resolves with its result, or null when the user stopped
 *  the run while the item was still waiting for a free place. */
async function itemSession(runner, run, s, agent, { item, index, key, total, basePrompt, kids, sleepers, NODE_PATH, choice, itemDir, inputKey, resumeId, forkId, from, why }) {
  const free = await place(choice.connection, sleepers);
  if (!free) return null;
  if (s.status !== 'running') { free(); return null; }
  try {
    fs.mkdirSync(itemDir, { recursive: true });
    if (!resumeId) setAsideHandoff(itemDir);
    const notes = s.itemNotes?.[key]?.length ? `\n\n## Notes and answers from the user for this item (follow these; they override earlier choices)\n\n${s.itemNotes[key].map((n) => `- ${n}`).join('\n')}` : '';
    const prompt = resumeId
      ? `${why} while you were working on this item. Continue exactly where you left off: check what is already in ${itemDir}, redo only what is missing, then write its handoff.json as before.`
      : forkId
        ? `the user looked at version ${from} of this item and wants another direction from it. ${itemDir} holds exactly that version again. Change what the notes ask, keep the rest, then write its files and handoff.json as before.${notes}`
        : `${basePrompt}\n\n## Your item: ${index + 1} of ${total}\n\nYou handle only this one item. The other items run in parallel in other sessions, so never touch their folders.\n\n\`\`\`json\n${JSON.stringify(item, null, 2)}\n\`\`\`${notes}\n\nWrite everything for this item into ${itemDir}, and finish with ${path.join(itemDir, 'handoff.json')}.\n`;
    if (!resumeId) fs.writeFileSync(path.join(itemDir, 'prompt.md'), prompt);
    const session = startSession({
      provider: choice.provider, connection: choice.connection, agent, model: choice.model, effort: choice.effort, prompt, label: `${run.id} · ${s.id} · ${key}`,
      env: { PATH: NODE_PATH, AGENT_STUDIO_RUN: run.id, AGENT_STUDIO_STAGE: `${s.id}#${key}` },
      limits: limitsFor(run, s),
      rawFile: path.join(runner.runDir(run.id), 'logs', `${s.folder}-${String(index + 1).padStart(2, '0')}.jsonl`),
      resumeId: resumeId || forkId, fork: !!forkId,
      onSession: (sid) => { s.itemRun ||= {}; s.itemRun[key] = { key: inputKey, sessionId: sid, provider: choice.provider, connection: choice.connection, pid: session.child.pid }; runner.save(run); },
    });
    kids.add(session.child);
    const r = await session.done;
    kids.delete(session.child);
    if (s.itemRun?.[key]) delete s.itemRun[key].pid;
    ledger.add(runner.runDir(run.id), { stage: s.id, item: key, kind: 'session', ...costLine(s, choice), model: r.models?.[0] || choice.model || undefined, sessionId: r.sessionId, resumed: !!resumeId || undefined, forkedFrom: forkId,
      status: s.status === 'cancelled' ? 'stopped' : r.ok ? 'ok' : 'failed', ms: r.ms, usage: r.usage, costUsd: r.costUsd ?? null, billing: r.billing, estimated: r.estimated });
    return r;
  } finally { free(); }
}

/** One agent session per item, up to `maxParallel` side by side, then close the stage. */
export async function launchFanOut(runner, run, s, def, { NODE_PATH }) {
  const dir = path.join(runner.runDir(run.id), s.folder);
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(path.join(runner.runDir(run.id), 'logs'), { recursive: true });
  const agent = getAgent(s.agent);
  if (!agent) { s.status = 'failed'; s.error = `Agent "${s.agent}" not found.`; runner.log(run, { stage: s.id, kind: 'error', text: s.error }); runner.save(run); return; }
  delete s.resumeSession; delete s.resumeWhy;
  const items = itemsFor(runner, run, s, def); const keys = keysFor(items);
  const choice = modelFor(run, s, def, agent);
  const spent = s.itemRun ? s.costUsd || 0 : 0; // carrying on after a stop: what the stopped sessions cost stays counted
  s.status = 'running'; s.startedAt = new Date().toISOString(); s.kind = 'fanout'; delete s.error; delete s.finishedAt;
  s.costUsd = spent; s.items = [];
  if (s.forced) { s.forceItems = keys; delete s.itemRun; }
  const max = Math.max(1, Math.min(8, def.maxParallel || 4, capFor(choice.connection)));
  runner.log(run, { stage: s.id, kind: 'info', text: items.length ? `Starting "${s.id}": ${items.length} item(s), up to ${max} at a time, agent ${agent.name}` : `"${s.id}": no items to work on.` });
  runner.save(run);
  const paid = usesCredits(run, s); const kids = new Set(); const sleepers = new Set();
  runner.procs.set(`${run.id}/${s.id}`, { kill: (sig) => { for (const k of kids) k.kill(sig); for (const wake of [...sleepers]) wake(); } });
  const results = [];
  try {
    arrangeFolders(runner, run, s, dir, keys);
    if (!items.length) {
      writeJson(path.join(dir, 'handoff.json'), { status: 'skipped', summary: 'No items needed this step.' });
      writeJson(path.join(dir, 'items.json'), []);
      return finishStage(runner, run, s, { summary: 'No items needed this step.' });
    }
    const basePrompt = runner.buildPrompt(run, s);
    // A plain pool: `max` workers take the next item until none are left. (LangGraph 1.8 did this before; limited to one
    // at a time it dropped items without an error.)
    let next = 0;
    const worker = async () => {
      while (next < items.length) {
        const index = next; next += 1;
        const o = { item: items[index], index, key: keys[index], total: items.length, basePrompt, kids, sleepers, NODE_PATH, choice, paid };
        // One item's problem stays its own: the other items carry on.
        try { results[index] = await runItem(runner, run, s, agent, o); } catch (e) { results[index] = { index, key: o.key, status: 'failed', costUsd: 0, usage: {}, summary: `The Studio could not finish this item: ${short(e.message)}` }; }
      }
    };
    await Promise.all(Array.from({ length: Math.min(max, items.length) }, worker));
  } catch (e) {
    runner.log(run, { stage: s.id, kind: 'error', text: `Fan-out failed: ${short(e.message, 400)}` });
    return finishStage(runner, run, s, { problems: [`Fan-out failed: ${short(e.message, 400)}`] });
  }
  s.items = results.map(({ index, key, status, costUsd, summary, questions, reused }) => ({ index, key, status, costUsd, summary, questions, reused }));
  s.costUsd = spent + results.reduce((a, r) => a + (r.costUsd || 0), 0);
  s.usage = results.reduce((a, r) => addUsage(a, r.usage), {});
  s.model = [...new Set(results.map((r) => r.model).filter(Boolean))].join(', ') || undefined;
  if (s.status === 'cancelled') return finishStage(runner, run, s);
  // Only what the next steps need: costs and times here would make unchanged work look changed.
  writeJson(path.join(dir, 'items.json'), s.items.map(({ index, key, status, summary }) => ({ index, key, status, summary })));
  const failed = results.filter((r) => r.status !== 'done');
  // The sign-in was refused part-way: the backup does the items that are left, or the step waits for the user.
  const lost = failed.find((r) => r.signInLost);
  if (lost && runner.handOver(run, s, def, lost)) {
    s.keepItems = results.filter((r) => r.status === 'done').map((r) => r.key);
    delete s.itemRun; delete s.pid; runner.procs.delete(`${run.id}/${s.id}`);
    runner.addUp(run); runner.save(run); runner.tick(run); return;
  }
  delete s.keepItems;
  // Only the internet or the plan was in the way: the step waits, and later does only the items that are left.
  const far = failed.filter((r) => r.network || r.limit);
  if (far.length && !failed.some((r) => !far.includes(r) && !r.questions) && !(far.some((r) => r.limit) && runner.otherBackup(s, def))) {
    const l = far.find((r) => r.limit); delete s.pid; runner.procs.delete(`${run.id}/${s.id}`); runner.addUp(run);
    runner.hold(run, s, far[0].error || far[0].summary, l ? { kind: 'limit', until: away.limitEnds(l.limit) } : {}); runner.save(run); runner.tick(run); return;
  }
  const list = s.items.map(({ questions, ...i }) => i);
  // Items that only wait for the user's choice make the whole step ask, instead of failing it.
  const asking = failed.filter((r) => r.questions);
  if (asking.length && asking.length === failed.length) {
    writeJson(path.join(dir, 'handoff.json'), { status: 'needs_input', summary: `${results.length - failed.length} of ${results.length} item(s) done, ${asking.length} waiting for your answer.`, questions: asking.flatMap((r) => r.questions), items: list });
    return finishStage(runner, run, s);
  }
  if (!failed.length) delete s.itemRun;
  if (!fs.existsSync(path.join(dir, 'handoff.json'))) {
    writeJson(path.join(dir, 'handoff.json'), { status: failed.length ? 'failed' : 'ok', summary: `${results.length - failed.length} of ${results.length} item(s) done.`, items: list });
  }
  finishStage(runner, run, s, { problems: failed.length ? [`${failed.length} item(s) failed: ${failed.map((f) => f.key).join(', ')}`] : [] });
}
