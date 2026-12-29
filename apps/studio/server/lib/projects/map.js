// Which part of a video each pipeline stage belongs to. The six parts are the steps the pages show. A stage is placed by
// the files it hands on and by what it needs, not by its name, so other workflows land in the right place too.
import fs from 'node:fs';
import path from 'node:path';
import { sha } from '../util.js';
import { gateInfo, isAsking, isRender, nameOf } from '../stages.js';
import { asksOf } from '../questions.js';

export const STEPS = [
  { id: 'brief', name: 'Brief' }, { id: 'script', name: 'Script' }, { id: 'storyboard', name: 'Storyboard' },
  { id: 'audio', name: 'Audio' }, { id: 'video', name: 'Video' }, { id: 'deliver', name: 'Deliver' },
];
export const STEP_IDS = STEPS.map((s) => s.id);
export const stepName = (id) => STEPS.find((s) => s.id === id)?.name || id;

export const defOf = (run, s) => run.pipeline?.stages?.find((x) => x.id === s.id);
export const filesOf = (def) => (def?.outputs || []).map((o) => path.basename(o.file));

const FILES = [
  ['deliver', /^(contact_sheet\.png|copy\.md|caption\.md|zoho\.json|cover\.(jpg|png))$/i],
  ['video', /^(index\.html|validation\.json|items\.json)$/i],
  ['audio', /^(vo\.(wav|mp3)|cues\.json|music_plan\.json|mix_preview\.(wav|mp3)|loudness\.json)$/i],
  ['storyboard', /^(storyboard\.(json|png)|look\.(json|md)|look-sheet\.png)$/i],
  ['script', /^(beats\.json|script\.md|scenes\.json|edit_words\.json|cuts\.md)$/i],
];
const NAMES = [
  ['deliver', /thumb|cover|publish|caption|post|deliver/], ['video', /render|edit|custom|valid|check|compile|scene-build/],
  ['audio', /voice|sound|music|bgm|sfx|mix|audio/], ['storyboard', /storyboard|look|overlay|design/], ['script', /script|cut$/],
];

const maps = new WeakMap();
/** { <stage id>: step id } for a pipeline. */
export function stepsOf(pipeline) {
  if (!pipeline) return {};
  const hit = maps.get(pipeline); if (hit) return hit;
  const stages = pipeline.stages || []; const out = {};
  const hasScript = stages.some((s) => filesOf(s).some((f) => /^(beats\.json|script\.md|scenes\.json)$/i.test(f)));
  const above = (s, test, seen = new Set()) => (s.needs || []).some((n) => { if (seen.has(n)) return false; seen.add(n); const d = stages.find((x) => x.id === n); return d && (test(d) || above(d, test, seen)); });
  const board = (s) => filesOf(s).includes('storyboard.json');
  for (const s of stages) {
    const files = filesOf(s); let step;
    // The scenes set to the length of the real voice, and the photos for them, are part of building the video.
    if (board(s) && above(s, board)) step = 'video';
    else if (isRender(s)) step = 'video';
    else if (!hasScript && files.some((f) => /^(hooks|script|notes-script)\.md$/i.test(f))) step = 'script';
    else step = FILES.find(([, re]) => files.some((f) => re.test(f)))?.[0];
    if (!step && files.includes('manifest.json')) step = 'video';
    if (!step) step = NAMES.find(([, re]) => re.test(s.id))?.[0];
    out[s.id] = step || 'brief';
  }
  maps.set(pipeline, out);
  return out;
}
export const stepOf = (run, stageId) => stepsOf(run.pipeline)[stageId] || 'brief';
export const stagesIn = (run, step) => run.stages.filter((s) => stepOf(run, s.id) === step);

/** What the user looks at when a stage waits: the step that shows the work, not the step that comes next. */
export function gateStep(run, s) {
  const from = (s.gateInfo || gateInfo(run, s)).from || [];
  const steps = from.map((id) => stepOf(run, id));
  return STEP_IDS.filter((x) => steps.includes(x)).at(-1) || stepOf(run, s.id);
}

/** What an approval is about: the exact work on screen. When that work changes, an older page can not approve it any more. */
export const sealOf = (run, s) => sha(JSON.stringify([s.id, ...((s.gateInfo || gateInfo(run, s)).from || []).map((id) => { const x = run.stages.find((y) => y.id === id); return [id, x?.vers?.current || null, x?.finishedAt || null, x?.status]; })])).slice(0, 16);

/** done | work | turn | failed | none, for each of the six steps. */
export function segments(run) {
  const out = Object.fromEntries(STEP_IDS.map((x) => [x, 'none']));
  const by = Object.fromEntries(STEP_IDS.map((x) => [x, []]));
  for (const s of run.stages) by[stepOf(run, s.id)].push(s);
  for (const step of STEP_IDS) {
    const l = by[step];
    if (!l.length) { if (step === 'brief') out.brief = 'done'; continue; }
    if (l.some((s) => s.status === 'running')) out[step] = 'work';
    else if (l.some((s) => ['failed', 'rejected'].includes(s.status) && !isAsking(s))) out[step] = 'failed';
    else if (l.every((s) => s.status === 'done')) out[step] = 'done';
    else if (run.status === 'running' && l.some((s) => s.status === 'done') && l.some((s) => s.status === 'pending')) out[step] = 'work';
  }
  for (const s of run.stages) {
    if (s.status === 'waiting_approval') out[gateStep(run, s)] = 'turn';
    else if (isAsking(s)) out[stepOf(run, s.id)] = 'turn';
  }
  return out;
}

const LOOK = { brief: 'the brief', script: 'the script', storyboard: 'the storyboard', audio: 'the audio', video: 'the video', deliver: 'the post' };

/** The one next thing a run needs: { kind, action, text, stageId, step, href }. */
export function nextOf(run) {
  const at = (step) => `/projects/${encodeURIComponent(run.id)}?step=${step}`; // the chat, on this step
  const ask = run.stages.find(isAsking);
  if (ask) {
    const step = stepOf(run, ask.id); const asks = asksOf(ask, nameOf(ask)); const q = asks[0].text;
    const choose = asks.some((x) => x.options.length) || /(^|[\s:(])1[).]\s/.test(q);
    return { kind: 'answer', action: choose ? 'Choose' : 'Answer', text: q, stageId: ask.id, step, href: at(step) };
  }
  const gate = run.stages.find((s) => s.status === 'waiting_approval');
  if (gate) {
    const g = gate.gateInfo || gateInfo(run, gate); const step = gateStep(run, gate);
    return { kind: 'approve', action: 'Review', text: `Approve ${g.what}`, stageId: gate.id, step, href: at(step), spends: !!g.spend || undefined };
  }
  const now = run.stages.filter((s) => s.status === 'running');
  if (run.status === 'running') {
    const s = now[0]; const step = s ? stepOf(run, s.id) : 'details';
    return { kind: 'working', action: 'Open', text: s ? `Working on ${nameOf(s)}` : 'Getting the next step ready', stageId: s?.id, step, href: at(step === 'details' ? 'brief' : step) };
  }
  const bad = run.stages.find((s) => ['failed', 'rejected'].includes(s.status));
  if (bad) { const step = stepOf(run, bad.id); return { kind: 'fix', action: 'Fix', text: `The ${nameOf(bad)} step stopped${run.video ? '. The video is ready' : ''}`, stageId: bad.id, step, href: at(step) }; }
  if (run.status === 'done') {
    const stale = run.stages.filter((s) => s.stale);
    if (stale.length) { const step = stepOf(run, stale[0].id); return { kind: 'update', action: 'Update', text: `${stale.length} step${stale.length > 1 ? 's are' : ' is'} out of date`, stageId: stale[0].id, step, href: at(step) }; }
    const last = stagesIn(run, 'deliver').length ? 'deliver' : STEP_IDS.filter((x) => stagesIn(run, x).length).at(-1) || 'brief';
    return { kind: 'done', action: 'Open', text: 'Ready', step: last, href: at(last) };
  }
  const left = run.stages.find((s) => s.status !== 'done'); const step = left ? stepOf(run, left.id) : 'brief';
  return { kind: 'continue', action: 'Continue', text: run.stages.some((s) => s.away?.kind === 'limit' && !s.away.gaveUp) ? 'Waits for your plan limit' : run.stages.some((s) => s.away?.off && !s.away.gaveUp) ? 'Waiting for internet' : run.stages.some((s) => s.offline) ? 'The internet dropped' : left ? `Stopped before ${nameOf(left)}` : 'Stopped', stageId: left?.id, step, href: at(step) };
}

/** waiting | working | delivered | fix | stopped */
export function statusOf(run) {
  if (run.stages.some((s) => s.status === 'waiting_approval' || isAsking(s))) return 'waiting';
  if (run.status === 'running') return 'working';
  if (run.status === 'done') return 'delivered';
  if (run.stages.some((s) => s.status === 'failed' || s.status === 'rejected') || run.status === 'interrupted') return 'fix';
  return 'stopped';
}

/** The newest stage that has one of these files on disk: { s, file, rel }. Stages that declare the file come first. */
export function findFile(runDir, run, names, { step } = {}) {
  const list = Array.isArray(names) ? names : [names];
  const stages = [...run.stages].reverse().filter((s) => !step || stepOf(run, s.id) === step);
  for (const declared of [true, false]) {
    for (const s of stages) for (const n of list) {
      if (declared !== !!defOf(run, s)?.outputs?.some((o) => o.file === n)) continue;
      const file = path.join(runDir, s.folder, n);
      if (fs.existsSync(file)) return { s, file, rel: n };
    }
  }
  return null;
}

export const rawUrl = (runId, stageId, rel, download) => `/api/raw?run=${encodeURIComponent(runId)}&stage=${encodeURIComponent(stageId)}&path=${encodeURIComponent(rel)}${download ? '&download=1' : ''}`;
