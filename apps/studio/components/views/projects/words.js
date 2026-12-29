// A project's state in a few words, the same on Home and in the list.
import { PROJECT_STEPS } from '@/lib/project';
import { lengthWords, shapeWords } from '@/lib/words';

export const STEP = Object.fromEntries(PROJECT_STEPS);
/** { tone, pill, text, title }: what the project needs next. `ready` says "Storyboard ready" instead of "Your approval". */
export function nextWords(p, { ready } = {}) {
  const n = p.next || {}; const step = STEP[n.step] || '';
  if (n.kind === 'approve') return { tone: 'turn', pill: true, text: ready && step ? `${step} ready` : 'Your approval', title: n.text };
  if (n.kind === 'answer') return { tone: 'turn', pill: true, text: n.action === 'Choose' ? 'Your choice' : 'Your answer', title: n.text };
  if (p.status === 'working') return { tone: 'work', text: p.stageName && p.stageName !== 'brief' ? `Working on ${p.stageName}` : 'Working', title: n.text };
  if (p.status === 'fix') return { tone: 'bad', text: `Stopped at ${step || 'a step'}`, title: n.text };
  if (n.kind === 'update') return { tone: 'turn', text: 'Out of date', title: n.text };
  if (p.status === 'delivered') return { tone: 'ok', text: p.hasVideo === false ? 'Done' : 'Delivered', title: n.text };
  if (p.status === 'draft') return { tone: 'off', text: 'Not started', title: n.text };
  return { tone: 'off', text: 'Stopped', title: n.text };
}
const SEG = { done: 'done', work: 'work', turn: 'turn', failed: 'bad' };
export const segs = (p) => PROJECT_STEPS.map(([id]) => SEG[p.segments?.[id]] || 'todo');
/** "30 seconds, vertical", or the workflow's name for work that has no length. */
export function about(p) {
  const size = [lengthWords(p.lengthSec), p.lengthSec && shapeWords(p.shape)].filter(Boolean).join(', ');
  return size || p.workflow?.name || (p.shape ? shapeWords(p.shape).replace(/^./, (c) => c.toUpperCase()) : '');
}
export const TRIGGER = { schedule: 'Automation', automation: 'Automation', test: 'Test', 'chat-auto': 'Autonomous' };
