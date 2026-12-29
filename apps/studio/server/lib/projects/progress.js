// How far a run is and how long the rest may take, from how long the same steps took before. No guess is made up:
// a step that never ran before has no time, and the answer says so.
import { nameOf } from '../stages.js';
import { MODELS } from '../models.js';
import { choicesFor, modelName as refName } from '../choice.js';
import { getAgent } from '../agents.js';
import { stepOf, defOf, stepName } from './map.js';
import { agentName } from './store.js';

let cache = { at: 0, times: {} };
/** { <stage id>: { min, n } }: the usual minutes of each step. Counted again at most every 5 seconds. */
export function usual(runner) {
  if (cache.runner !== runner || Date.now() - cache.at > 5000) cache = { runner, at: Date.now(), times: runner.stageTimes() };
  return cache.times;
}
const elapsed = (s) => (s.startedAt ? Math.max(0, (Date.now() - Date.parse(s.startedAt)) / 60000) : 0);

/** Minutes of the longest way through these steps: { min, unknown: [ids] }. `left(s)` gives a step's minutes or null. */
export function longest(stages, left) {
  const memo = new Map(); const unknown = [];
  for (const s of stages) { const m = left(s); if (m == null) unknown.push(s.id); }
  const upTo = (s) => {
    if (memo.has(s.id)) return memo.get(s.id); memo.set(s.id, 0);
    const before = Math.max(0, ...(s.needs || []).map((n) => stages.find((x) => x.id === n)).filter(Boolean).map(upTo));
    const v = before + (left(s) || 0); memo.set(s.id, v); return v;
  };
  return { min: Math.max(0, ...stages.map(upTo)), unknown };
}

export function progressOf(runner, run) {
  const t = usual(runner); const stages = run.stages.filter((s) => !s.skipped);
  const weight = (s) => t[s.id]?.min || 1;
  const part = (s) => (s.status === 'done' ? 1 : s.status === 'running' ? Math.min(0.95, itemsPart(s) ?? elapsed(s) / weight(s)) : 0);
  const total = stages.reduce((a, s) => a + weight(s), 0) || 1;
  const open = stages.filter((s) => s.status !== 'done');
  const rest = longest(open, (s) => (t[s.id] ? (s.status === 'running' ? Math.max(0.5, t[s.id].min - elapsed(s)) : t[s.id].min) : null));
  const now = stages.filter((s) => s.status === 'running');
  return {
    percent: run.status === 'done' ? 100 : Math.min(99, Math.round((stages.reduce((a, s) => a + weight(s) * part(s), 0) / total) * 100)),
    done: stages.filter((s) => s.status === 'done').length, total: stages.length,
    minutesLeft: open.length && rest.unknown.length < open.length ? Math.max(1, Math.round(rest.min)) : null, partly: rest.unknown.length > 0,
    approvalsLeft: open.filter((s) => s.gate === 'approval' && !s.approvedAt && !(run.autoApprove && !(run.keepGates || []).includes(s.id))).length,
    now: now.map((s) => runningOf(run, s, t)),
  };
}
const itemsPart = (s) => (s.items?.length ? s.items.filter((i) => i.status === 'done').length / s.items.length : null);
export function runningOf(run, s, t) {
  const usualMin = t[s.id]?.min ?? null; const done = s.items?.filter((i) => i.status === 'done').length;
  const what = nameOf(s);
  return { stageId: s.id, name: what, step: stepOf(run, s.id), agent: agentTitle(agentName(run, s)), startedAt: s.startedAt || null, usualMinutes: usualMin, percent: Math.round(100 * Math.min(0.95, itemsPart(s) ?? (usualMin ? elapsed(s) / usualMin : 0))),
    minutesLeft: usualMin != null ? Math.max(1, Math.round(usualMin - elapsed(s))) : null, late: usualMin != null && elapsed(s) > usualMin * 1.3, items: s.items?.length ? { done, total: s.items.length } : null,
    text: s.items?.length ? `${stepName(stepOf(run, s.id))}: ${what}, ${Math.min(done + 1, s.items.length)} of ${s.items.length}` : `${stepName(stepOf(run, s.id))}: ${what}`, retryAt: s.retryAt || null };
}

const titles = new Map();
/** "script-writer-agent" -> { id, name: "Script writer" } */
export function agentTitle(id) {
  if (!id) return null;
  const hit = titles.get(id); if (hit && Date.now() - hit.at < 30000) return hit.v;
  let title = ''; try { const a = getAgent(id); title = a?.title || a?.displayName || ''; } catch { /* removed */ }
  const v = { id, name: title || id.replace(/-agent$/, '').replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()) };
  titles.set(id, { at: Date.now(), v }); return v;
}

const refModel = (ref) => { const i = String(ref || '').indexOf('/'); return i < 0 ? '' : ref.slice(i + 1).replace(/^inherit$/, ''); };
export function modelName(id) {
  if (!id || id === 'tool') return null;
  const m = MODELS.find((x) => x.id === id || id.startsWith(`${x.id}-`)); if (m) return m.name.replace(/^Claude /, '');
  return /^(opus|sonnet|haiku)$/.test(id) ? id[0].toUpperCase() + id.slice(1) : id;
}
/** Which model was asked for and which one did it, as far as the step wrote it down. Runs from before that have nulls. */
export function modelsOf(run, s) {
  const def = defOf(run, s); const agent = (() => { try { return getAgent(agentName(run, s) || ''); } catch { return null; } })();
  if (def?.tool && !s.toolFallback) return { kind: 'tool', asked: null, used: null, askedName: null, usedName: null, provider: null, connection: null, paid: false, backupUsed: false, backupWhy: null };
  const planned = def?.modelRef || agent?.modelRef || null;
  const { first, backup } = choicesFor(null, def, agent); // what the next run of this step uses; `asked` and `used` are about the last one
  const askedId = refModel(s.asked) || refModel(planned) || def?.model?.id || (def?.model ? '' : agent?.model) || '';
  const usedId = s.models?.[0] || refModel(s.used) || (s.model && s.model !== 'tool' ? s.model : '') || '';
  return { kind: def?.forEach ? 'agents' : 'agent', next: first.ref, nextName: refName(first.ref) || 'Default', nextBackup: backup?.ref || 'none', own: !!(def?.modelRef || def?.backupRef), asked: s.asked || planned || askedId || null, askedRecorded: !!s.asked, used: s.used || usedId || null, askedName: modelName(askedId), usedName: s.startedAt ? modelName(usedId) : null,
    provider: s.provider || (s.startedAt ? 'claude' : null), connection: s.connection || null, paid: s.paid ?? null, backupUsed: !!(s.backupUsed ?? s.useFallbackModel), backupWhy: s.backupWhy || null };
}
