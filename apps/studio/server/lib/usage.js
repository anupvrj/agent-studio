// What uses each connection, and what happens to it when that connection is signed out. Worked out from the real agents,
// pipelines, schedules and comparisons, never kept in a list of its own.
import { CONNECTIONS, parseRef } from './refs.js';
import { listAgents } from './agents.js';
import { listPipelines } from './pipelines.js';
import { choicesFor, cannotDo, modelName } from './choice.js';
import { WRITERS, CODEX_WRITER } from './compare.js';
import * as connections from './connections.js';
import * as settings from './settings.js';

const COMPARE = new Set([...WRITERS, CODEX_WRITER].map((w) => connections.forProvider(w.provider)));

/** Every agent, step and automation with its choice: { agents, steps, automations }. */
function everything(scheduler) {
  const agents = listAgents().map((a) => ({ id: a.name, name: a.name, def: null, ...choicesFor(null, null, a) }));
  const byName = new Map(listAgents().map((a) => [a.name, a]));
  const steps = listPipelines().filter((p) => !p.error).flatMap((p) => p.stages.filter((s) => s.agent && !s.tool).map((s) => ({
    id: `${p.id}/${s.id}`, name: `${p.name || p.id}: ${s.id}`, pipelineId: p.id, stageId: s.id, own: !!s.modelRef, ownBackup: !!s.backupRef, def: s, ...choicesFor(null, s, byName.get(s.agent)) })));
  const automations = (scheduler?.items || []).map((s) => ({ id: s.id, name: s.name, pipelineId: s.pipelineId || s.steps?.find((x) => x.pipelineId)?.pipelineId, enabled: s.enabled !== false,
    own: (s.steps || []).filter((x) => x.type === 'agent').map((x) => ({ def: { ...x, outputs: [{ file: 'result.md' }] }, ...choicesFor(null, x, byName.get(x.agent)) })) }));
  return { agents, steps, automations };
}

/** { <connection>: { agents, steps, automations, chat, compare } } */
export function usedBy(scheduler) {
  const all = everything(scheduler); const chat = parseRef(settings.get().chatRef).connection;
  return Object.fromEntries(Object.keys(CONNECTIONS).map((id) => {
    const steps = all.steps.filter((x) => x.first.connection === id); const pipelines = new Set(steps.map((x) => x.pipelineId));
    return [id, { agents: all.agents.filter((x) => x.first.connection === id).map((x) => ({ id: x.id, name: x.name })),
      steps: steps.map((x) => ({ id: x.id, name: x.name, pipelineId: x.pipelineId, stageId: x.stageId })),
      automations: all.automations.filter((x) => pipelines.has(x.pipelineId) || x.own.some((o) => o.first.connection === id)).map((x) => ({ id: x.id, name: x.name, enabled: x.enabled })), chat: chat === id, compare: COMPARE.has(id) }];
  }));
}

/** What signing out changes: [{ type, id, name, then: 'backup' | 'wait' | 'left-out', backup }]. Agents are listed once; a
 *  step is listed when it picked its model or backup itself. */
export async function impact(id, scheduler) {
  connections.def(id);
  const all = everything(scheduler); const out = [];
  const never = settings.get().permissions.spend === 'never';
  const after = async (x) => {
    const b = x.backup;
    const works = b && b.connection !== id && !cannotDo(b.ref, x.def) && (await connections.status(b.connection)).signedIn && !(connections.paid(b.connection) && never);
    // From a plan to paid use needs the user's OK first, so that step waits.
    const asks = works && connections.paid(b.connection) && !connections.paid(id);
    const c = b && CONNECTIONS[b.connection];
    return { then: works && !asks ? 'backup' : 'wait', asksFirst: !!asks, backup: works ? { ref: b.ref, connection: b.connection, name: c.name, letter: c.letter, model: modelName(b.ref) } : null };
  };
  for (const x of all.agents) if (x.first.connection === id) { x.def = { outputs: [{ file: 'x.md' }] }; out.push({ type: 'agent', id: x.id, name: x.name, ...(await after(x)) }); }
  const steps = await Promise.all(all.steps.filter((x) => x.first.connection === id).map(async (x) => ({ x, r: await after(x) })));
  for (const { x, r } of steps) if (x.own || x.ownBackup) out.push({ type: 'step', id: x.id, name: x.name, ...r });
  for (const a of all.automations) {
    const mine = [...steps.filter(({ x }) => x.pipelineId === a.pipelineId), ...(await Promise.all(a.own.filter((x) => x.first.connection === id).map(async (x) => ({ x, r: await after(x) }))))]; if (!mine.length) continue;
    const { r } = mine.find((m) => m.r.then === 'wait') || mine[0];
    out.push({ type: 'automation', id: a.id, name: a.name, ...r });
  }
  if (parseRef(settings.get().chatRef).connection === id) out.push({ type: 'chat', id: 'chat', name: 'Chat', then: 'wait', asksFirst: false, backup: null });
  if (COMPARE.has(id)) out.push({ type: 'compare', id: 'compare', name: 'Compare models', then: 'left-out', asksFirst: false, backup: null });
  return out;
}
