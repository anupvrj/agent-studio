// A project is one video: a run, the chat that started it, or both. Its workflow can have any stages;
// here they are grouped into the six steps people see.
export const PROJECT_STEPS = [['brief', 'Brief'], ['script', 'Script'], ['storyboard', 'Storyboard'], ['audio', 'Audio'], ['video', 'Video'], ['deliver', 'Deliver']];
const STAGE = {
  fetch: 'brief', list: 'brief', breakdown: 'brief', hooks: 'brief', style: 'brief', research: 'brief', notes: 'brief', intake: 'brief', transcribe: 'brief', cut: 'brief', analyse: 'brief', title: 'brief',
  script: 'script', 'hook-writer': 'script', draft: 'script',
  look: 'storyboard', storyboard: 'storyboard', custom: 'storyboard', overlays: 'storyboard', assets: 'storyboard', retime: 'storyboard',
  voice: 'audio', sound: 'audio', mix: 'audio',
  build: 'video', edit: 'video', validate: 'video', render: 'video',
  thumbnails: 'deliver', publish: 'deliver',
};
export const isChatId = (id) => /^chat-/.test(id || '');

/** The project step each stage belongs to. A stage we don't know goes with the one before it. */
export function stepOfStages(stages = []) {
  let last = 'brief'; const out = {};
  for (const s of stages) { last = STAGE[s.id] || last; out[s.id] = last; }
  return out;
}

/** A gate waits in front of the next stage, but what you approve is the work before it. */
const covered = (s) => (s.gateInfo?.from?.length ? s.gateInfo.from : s.needs || []);

/** [{ id, label, state, note }] for the step track and the progress bar. */
/** `known`, when given, is the step of each stage as the server sorted them, `turns` the steps with an approval; then the track and the chat always say the same. */
export function projectSteps(run, known, turns) {
  const by = { ...stepOfStages(run?.stages), ...known };
  const turn = new Set(); const approved = new Set();
  for (const s of run?.stages || []) {
    if (s.status === 'waiting_approval') { const its = covered(s).map((x) => by[x]); turn.add(PROJECT_STEPS.map(([x]) => x).findLast((x) => its.includes(x)) || by[s.id]); }
    if (s.approvedAt) covered(s).forEach((id) => approved.add(by[id]));
  }
  if (turns) { turn.clear(); turns.forEach((x) => turn.add(x)); }
  return PROJECT_STEPS.map(([id, label]) => {
    const mine = (run?.stages || []).filter((s) => by[s.id] === id);
    const some = (f) => mine.some(f);
    if (turn.has(id) || some((s) => s.status === 'needs_input' || (s.status === 'failed' && s.needsInput))) return { id, label, state: 'turn', note: 'Your turn' };
    if (some((s) => s.status === 'running')) return { id, label, state: 'work', note: 'Working' };
    if (some((s) => ['failed', 'rejected'].includes(s.status))) return { id, label, state: 'bad', note: 'Stopped' };
    if (mine.length && mine.every((s) => s.status === 'done')) return { id, label, state: 'done', note: approved.has(id) ? 'Approved' : 'Done' };
    return { id, label, state: 'todo', note: !mine.length && run?.status === 'done' ? 'Not used' : '' };
  });
}

/** A run's brief as one plain line: no markdown marks, no "Video type:" lists. */
export function goalTitle(goal = '') {
  const lines = String(goal).split('\n').map((l) => l.replace(/^[#>*\-\s]+/, '').replace(/\*\*/g, '').trim()).filter(Boolean);
  const first = lines.find((l) => !/^(video type|target length|render|length|reference|mode)\b/i.test(l)) || lines[0] || '';
  return first.length > 160 ? `${first.slice(0, 159)}…` : first;
}

/** Waits for the person: an approval, a question, or a step an older engine saved as failed because it had a question. */
export const needsYou = (run) => run.status === 'needs_you' || (run.status === 'failed' && !!run.stages?.some((s) => s.status === 'failed' && s.needsInput));
