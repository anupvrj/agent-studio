// What the engine does with versions: save one when a step finishes, keep an earlier result when nothing changed,
// go back and forward, and mark the steps whose inputs are no longer the ones they were made from.
// Pointers in run.json: stage.vers = { current, count, undo: [], redo: [], items: { <item>: { current, count, undo, redo } } }.
import path from 'node:path';
import { HttpError } from './util.js';
import { nameOf, isRender, asText } from './stages.js';
import * as versions from './versions.js';
import { stageInputs, settleRefs, changes } from './inputs.js';
import * as ledger from './ledger.js';

const short = (t, n) => { const x = String(t ?? '').replace(/\s+/g, ' ').trim(); return x.length > n ? `${x.slice(0, n)}…` : x; };
const dirOf = (runner, run, s) => path.join(runner.runDir(run.id), s.folder);
const itemDir = (runner, run, s, index) => path.join(dirOf(runner, run, s), 'items', String(index + 1).padStart(2, '0'));

/** The pointer record of a step, or of one of its items. */
export function pointer(s, item) {
  s.vers ||= { current: 0, count: 0, undo: [], redo: [] };
  if (item == null) return s.vers;
  s.vers.items ||= {};
  return (s.vers.items[item] ||= { current: 0, count: 0, undo: [], redo: [] });
}

function moveTo(p, v) {
  if (p.current && p.current !== v) p.undo = [...p.undo, p.current].slice(-100);
  p.current = v; p.redo = [];
}

export function currentVersion(runner, run, s, item) {
  const p = item == null ? s.vers : s.vers?.items?.[item];
  if (!p?.current) return null;
  try { return versions.read(runner.runDir(run.id), s.id, p.current, item); } catch { return null; }
}

const itemPointers = (s) => Object.fromEntries(Object.entries(s.vers?.items || {}).map(([k, p]) => [k, p.current]));
/** What a version remembers about its step, so going back brings all of it back. */
const about = (s) => ({ summary: s.summary, notes: s.notes, itemNotes: s.itemNotes, items: s.items, itemOrder: s.itemOrder, itemVersions: itemPointers(s), sessionId: s.sessionId, provider: s.provider, model: s.model,
  connection: s.connection, asked: s.asked, used: s.used, backupUsed: s.backupUsed, backupWhy: s.backupWhy, paid: s.paid,
  costUsd: s.costUsd || 0, usage: s.usage, attemptAt: s.attemptAt, startedAt: s.startedAt, finishedAt: s.finishedAt, warnings: s.warnings });

function save(runner, run, s, meta, { move = true } = {}) {
  const m = versions.capture(runner.runDir(run.id), dirOf(runner, run, s), s.id, null, { ...about(s), ...meta });
  const p = pointer(s); p.count = m.v;
  if (move) moveTo(p, m.v);
  return m;
}

/** A problem with saving a version is logged. It never costs the user the finished work. */
function guarded(runner, run, s, what, fn) {
  try { return fn(); } catch (e) { runner.log(run, { stage: s.id, kind: 'error', text: `${what}: ${e.message}` }); return null; }
}

/** The step just finished well: its work becomes the current version. */
export function saveFinished(runner, run, s) {
  if (s.skipped) return null;
  return guarded(runner, run, s, 'Could not save a version', () => {
    const by = s.kind === 'tool' && !s.toolFallback ? 'tool' : 'agent';
    if (s.inputParts) { const x = settleRefs(s.inputParts, stageInputs(run, s, runner.runDir(run.id)).parts); s.inputKey = x.key; s.inputParts = x.parts; }
    // A check that ran out of time is not a result to rely on next time.
    const m = save(runner, run, s, { by, key: s.capped ? null : s.inputKey || null, parts: s.inputParts });
    delete s.stale; delete s.reused;
    return m;
  });
}

/** Keep what is on disk before it can change: the user's own edits (for example in HyperFrames), the result of a run from
 *  before versions existed, or the half-done files of a step that failed. */
export function saveEdits(runner, run, s) {
  if (s.skipped || ['running', 'pending', 'waiting_approval'].includes(s.status)) return null;
  const dir = dirOf(runner, run, s);
  if (!versions.walk(dir, { work: true }).length) return null;
  return guarded(runner, run, s, 'Could not save a version', () => {
    const cur = currentVersion(runner, run, s);
    if (cur && cur.tree === versions.treeHash(dir)) return null;
    const last = versions.list(runner.runDir(run.id), s.id).at(-1);
    if (last && last.tree === versions.treeHash(dir) && last.by === 'unfinished') return null;
    if (s.status !== 'done') return save(runner, run, s, { by: 'unfinished', key: null, summary: s.error || s.summary }, { move: false });
    if (cur) return save(runner, run, s, { by: 'you', key: cur.key, parts: cur.parts, summary: 'Your own edits' });
    // First version of a step that finished before versions existed. If something it was made from is newer, its inputs are unknown.
    const older = s.needs.some((n) => { const d = run.stages.find((x) => x.id === n); return d?.finishedAt && s.startedAt && d.finishedAt > s.startedAt; });
    const now = older ? { key: null, parts: undefined } : stageInputs(run, s, runner.runDir(run.id));
    return save(runner, run, s, { by: 'before', ...now });
  });
}

/** Save the user's edits in every step of the run, before something changes. */
export function saveAllEdits(runner, run) { for (const s of run.stages) saveEdits(runner, run, s); }

/** Bring a version's facts back onto the step. */
function adopt(runner, run, s, m) {
  for (const k of ['summary', 'say', 'notes', 'itemNotes', 'items', 'itemOrder', 'sessionId', 'provider', 'model', 'connection', 'asked', 'used', 'backupUsed', 'backupWhy', 'paid', 'usage', 'attemptAt', 'startedAt', 'finishedAt', 'warnings']) { if (m[k] === undefined) delete s[k]; else s[k] = structuredClone(m[k]); }
  s.inputKey = m.key || undefined; s.inputParts = m.parts;
  for (const [k, v] of Object.entries(m.itemVersions || {})) { const p = pointer(s, k); if (p.current !== v) moveTo(p, v); }
  for (const k of ['error', 'questions', 'needsInput', 'stale', 'capped', 'timedOut', 'force', 'forceItems', 'itemRun', 'itemFork', 'forced', 'whyKey', 'branchFrom', 'stoppedWhileRunning', 'offline', 'fixNote', 'checkRound', 'resumeSession', 'forkSession', 'waiting', 'signedOut']) delete s[k];
  s.status = 'done';
  if (isRender(s)) {
    const was = run.video;
    const v = runner.noteVideo(run, s);
    if (v && was?.stage === s.id && was.file === v.file && was.size === v.size && s.reused) run.video = was;
    else if (v) run.video.at = new Date().toISOString();
  }
}

/** Before a step runs: if its inputs are the ones an earlier version was made from, use that version. */
export function reuse(runner, run, s) {
  if (s.force || s.forkSession || s.resumeSession || !s.vers?.count) return false;
  if (s.forceItems) return false;
  return !!guarded(runner, run, s, 'Could not check for an earlier result', () => {
    const runDir = runner.runDir(run.id);
    const now = stageInputs(run, s, runDir);
    const cur = currentVersion(runner, run, s);
    const m = cur?.key === now.key ? cur : versions.list(runDir, s.id).filter((v) => v.key === now.key).at(-1);
    if (!m) {
      const why = changes(cur?.parts, now.parts);
      if (cur?.parts && why.length && s.whyKey !== now.key) runner.log(run, { stage: s.id, kind: 'info', text: `"${s.id}" runs again because this changed: ${why.join(', ')}.` });
      s.whyKey = now.key;
      return false;
    }
    versions.checkout(runDir, dirOf(runner, run, s), m);
    if (m.v !== s.vers.current) moveTo(pointer(s), m.v);
    s.reused = true; adopt(runner, run, s, m);
    // The work stands, so what it cost was not spent on a rerun.
    if (m === cur && s.costMoved) { s.costUsd = s.costMoved; s.costPrev -= s.costMoved; }
    delete s.costMoved;
    if (s.gate === 'approval') s.approvedAt ||= new Date().toISOString();
    ledger.add(runDir, { stage: s.id, kind: 'reused', version: m.v, savedUsd: m.costUsd || 0 });
    runner.log(run, { stage: s.id, kind: 'result', text: `"${s.id}" kept version ${m.v}: nothing it uses has changed.` });
    return true;
  });
}

/** Steps after `stageId`, in order. */
export function dependents(run, stageId) {
  const hit = new Set([stageId]);
  for (const s of run.stages) if (s.needs.some((n) => hit.has(n))) hit.add(s.id);
  hit.delete(stageId);
  return run.stages.filter((s) => hit.has(s.id));
}

/** Mark finished steps whose input files are no longer the ones they were made from. Nothing runs. */
export function markStale(runner, run) {
  const out = [];
  for (const s of run.stages) {
    if (s.skipped || s.status !== 'done') continue;
    const cur = currentVersion(runner, run, s);
    const from = s.needs.map((n) => run.stages.find((x) => x.id === n)).filter((d) => d?.stale);
    let why = [];
    if (cur?.parts) why = guarded(runner, run, s, 'Could not check the inputs', () => changes(cur.parts, stageInputs(run, s, runner.runDir(run.id)).parts, { inputsOnly: true })) || [];
    if (!why.length && from.length) why = from.map((d) => d.id);
    if (why.length) { s.stale = { why }; out.push(s.id); } else delete s.stale;
  }
  return out;
}

function mustBeStill(run, s) {
  const busy = [s, ...dependents(run, s.id)].find((x) => x.status === 'running');
  if (busy) throw new HttpError(409, `The ${nameOf(busy)} step is running and uses this. Stop it first, or wait for it to finish.`);
}

function find(run, stageId) {
  const s = run.stages.find((x) => x.id === stageId);
  if (!s) throw new HttpError(404, `No step called "${stageId}" in this run.`);
  return s;
}

/** Put version v in place without touching undo and redo. */
function swap(runner, run, s, v, item) {
  const runDir = runner.runDir(run.id);
  if (item == null) {
    const m = versions.read(runDir, s.id, v);
    versions.checkout(runDir, dirOf(runner, run, s), m);
    pointer(s).current = m.v;
    delete s.reused; adopt(runner, run, s, m);
    return m;
  }
  const index = (s.itemOrder || []).indexOf(String(item));
  if (index < 0) throw new HttpError(404, `"${item}" is not part of the ${nameOf(s)} step now.`);
  const m = versions.read(runDir, s.id, v, item);
  versions.checkout(runDir, itemDir(runner, run, s, index), m);
  pointer(s, item).current = m.v;
  if (s.itemNotes || m.itemNotes) s.itemNotes = { ...(s.itemNotes || {}), [item]: m.itemNotes || [] };
  if (s.items?.[index]) s.items[index] = { ...s.items[index], status: 'done', summary: m.summary, questions: undefined };
  // The step as a whole is now a new mix of item versions.
  const { key, parts } = stageInputs(run, s, runDir);
  save(runner, run, s, { by: 'you', key: s.status === 'done' ? key : null, parts, summary: `${item} set to its version ${m.v}` }, { move: s.status === 'done' });
  return m;
}

/** After going back or forward: say which steps are out of date, and settle the run's own status. */
function afterMove(runner, run, s, text) {
  const stale = markStale(runner, run);
  const all = stale.filter((id) => id !== s.id);
  runner.log(run, { stage: s.id, kind: 'info', text: `${text}${all.length ? ` These steps were made from the other version: ${all.join(', ')}. They stay as they are until you update them.` : ''}` });
  runner.settle(run);
  runner.save(run);
  if (run.status === 'running') runner.tick(run);
  return run;
}

export function restore(runner, run, stageId, v, item) {
  const s = find(run, stageId); mustBeStill(run, s);
  versions.read(runner.runDir(run.id), s.id, v, item);
  saveAllEdits(runner, run);
  const p = pointer(s, item); const from = p.current; const undo = [...p.undo];
  swap(runner, run, s, v, item);
  if (from && from !== p.current) { p.undo = [...undo, from].slice(-100); p.redo = []; }
  return afterMove(runner, run, s, `${item == null ? `"${s.id}"` : `${item} in "${s.id}"`} is back on version ${v}.`);
}

export function step(runner, run, stageId, way, item) {
  const s = find(run, stageId); mustBeStill(run, s);
  saveAllEdits(runner, run);
  const p = pointer(s, item); const other = way === 'undo' ? 'redo' : 'undo';
  // A step that failed or was stopped has unfinished files on disk: undo first goes back to its last good version.
  const unfinished = way === 'undo' && item == null && s.status !== 'done' && p.current;
  const v = unfinished ? p.current : p[way].at(-1);
  if (!v) throw new HttpError(400, way === 'undo' ? 'There is no earlier version to go back to.' : 'There is nothing to redo.');
  const from = p.current; const stacks = { undo: [...p.undo], redo: [...p.redo] };
  swap(runner, run, s, v, item);
  if (!unfinished) { stacks[way].pop(); stacks[other].push(from); }
  p.undo = stacks.undo; p.redo = stacks.redo;
  return afterMove(runner, run, s, `${way === 'undo' ? 'Undo' : 'Redo'}: ${item == null ? `"${s.id}"` : `${item} in "${s.id}"`} is on version ${v}.`);
}

/** Versions of a step (or item) for a list: newest first, without the file lists. */
export function overview(runner, run, stageId, item) {
  const s = find(run, stageId);
  const p = (item == null ? s.vers : s.vers?.items?.[item]) || { current: 0, undo: [], redo: [] };
  const list = versions.list(runner.runDir(run.id), s.id, item).reverse().map((m) => ({ v: m.v, at: m.at, by: m.by, summary: short(asText(m.summary), 200), model: m.model, provider: m.provider, connection: m.connection, backupUsed: m.backupUsed, costUsd: m.costUsd,
    files: m.files.length, bytes: m.files.reduce((a, f) => a + f.size, 0), canBranch: !!m.sessionId, current: m.v === p.current }));
  return { stage: s.id, item: item ?? undefined, current: p.current, canUndo: !!p.undo.length || (item == null && s.status !== 'done' && !!p.current), canRedo: !!p.redo.length, stale: s.stale, versions: list,
    items: item == null ? Object.entries(s.vers?.items || {}).map(([key, x]) => ({ item: key, current: x.current, count: x.count })) : undefined };
}

// ---------- items of a forEach step ----------
export function saveItem(runner, run, s, item, index, meta) {
  return guarded(runner, run, s, `Could not save a version of ${item}`, () => {
    const m = versions.capture(runner.runDir(run.id), itemDir(runner, run, s, index), s.id, item, { ...meta, itemNotes: s.itemNotes?.[item] });
    const p = pointer(s, item); p.count = m.v; moveTo(p, m.v);
    return m;
  });
}

/** An item whose inputs did not change keeps its result. Returns the version used, or null. */
export function reuseItem(runner, run, s, item, index, key) {
  if (!s.vers?.items?.[item]?.count) return null;
  return guarded(runner, run, s, `Could not check ${item} for an earlier result`, () => {
    const runDir = runner.runDir(run.id); const cur = currentVersion(runner, run, s, item);
    const m = cur?.key === key ? cur : versions.list(runDir, s.id, item).filter((v) => v.key === key).at(-1);
    if (!m) return null;
    versions.checkout(runDir, itemDir(runner, run, s, index), m);
    if (m.v !== cur?.v) moveTo(pointer(s, item), m.v);
    ledger.add(runDir, { stage: s.id, item, kind: 'reused', version: m.v, savedUsd: m.costUsd || 0 });
    return m;
  });
}

/** Put an item's current version into its folder, for a new attempt that builds on it. */
export function placeItem(runner, run, s, item, index) {
  const m = currentVersion(runner, run, s, item);
  if (m) guarded(runner, run, s, `Could not place ${item}`, () => versions.checkout(runner.runDir(run.id), itemDir(runner, run, s, index), m));
}
