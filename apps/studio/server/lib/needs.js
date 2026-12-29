// The check before work starts: only the connections this work really needs, and never one it does not use.
import { getPipeline } from './pipelines.js';
import { getAgent } from './agents.js';
import { missing } from './choice.js';
import { SignedOutError, requireReady } from './connections.js';
import { chatConnection } from './ask.js';

const refuse = (list) => { if (list.length) throw new SignedOutError(list[0].connection, { steps: list.flatMap((x) => x.steps) }); };
const ofStages = (run, stages) => stages.filter((s) => !s.skipped).map((s) => ({ s, def: run.pipeline.stages.find((x) => x.id === s.id), agent: getAgent(s.agent) }));

/** A new run (by hand or by a schedule): every step needs its model or a ready backup, unless the user said "wait for me". */
export const forPipeline = (id) => refuseMissing(getPipeline(id).stages);
export async function refuseMissing(stages) { refuse(await missing(stages.map((def) => ({ def, agent: getAgent(def.agent) })))); }
export async function forAgent(name) { refuse(await missing([{ def: { id: name }, agent: getAgent(name, { throwIfMissing: true }) }])); }
/** One step of a run that the user acts on. A step that already waits for the user may always be answered. */
export async function forStep(run, stageId) {
  const s = run.stages.find((x) => x.id === stageId);
  if (s && !s.waiting) refuse(await missing(ofStages(run, [s])));
}
/** Carrying on with a run: refused only when nothing that is left can start. Else the steps that can't will wait. */
export async function forRest(run) {
  const left = ofStages(run, run.stages.filter((s) => s.status !== 'done' || s.stale));
  const gone = await missing(left);
  if (left.length && gone.flatMap((x) => x.steps).length === left.length) refuse(gone);
}
export const forChat = () => requireReady(chatConnection());
