// The Home page: what waits for the user, what is working now, and the newest projects.
import { gateInfo, isAsking, nameOf } from '../stages.js';
import { asksOf } from '../questions.js';
import { stepOf, gateStep, stepName } from './map.js';
import { progressOf } from './progress.js';
import * as workspaces from '../workspaces.js';

/** Of one workspace. */
export function home({ runner, store, drafts }, { recent = 6, workspace = workspaces.current() } = {}) {
  const all = store.all(workspace); const waiting = []; const working = [];
  for (const p of all) {
    const run = p.runId && runner.runs.get(p.runId); const card = { projectId: p.id, title: p.title, thumbnail: p.thumbnail, updatedAt: p.updatedAt };
    if (!run) { if (p.status === 'waiting') waiting.push({ id: `${p.id}:chat`, ...card, kind: 'question', action: p.next.action, text: p.next.text, options: [], stageId: null, step: 'brief', stepName: 'Brief', since: p.updatedAt, href: p.next.href }); else if (p.status === 'working') working.push({ ...card, percent: null, minutesLeft: null, text: p.next.text, now: [], href: p.next.href }); continue; }
    if (p.status !== 'waiting' && p.status !== 'working') continue;
    const at = (step) => `/projects/${encodeURIComponent(run.id)}?step=${step}`;
    for (const s of run.stages) {
      if (s.status === 'waiting_approval') { const g = s.gateInfo || gateInfo(run, s); const step = gateStep(run, s); waiting.push({ id: `${run.id}:${s.id}`, ...card, kind: 'approval', action: 'Review', text: `Approve ${g.what}`, spends: g.spend || null, options: [], stageId: s.id, step, stepName: stepName(step), since: s.waitingSince || p.updatedAt, href: at(step) }); }
      else if (isAsking(s)) { const q = asksOf(s, nameOf(s))[0]; const step = stepOf(run, s.id); waiting.push({ id: `${run.id}:${s.id}`, ...card, kind: 'question', action: q.options?.length ? 'Choose' : 'Answer', text: q.text, options: (q.labels || []).map((o) => (typeof o === 'string' ? o : o.label || o.text)), stageId: s.id, step, stepName: stepName(step), since: s.finishedAt || p.updatedAt, href: at(step) }); }
    }
    if (run.stages.some((s) => s.status === 'running') || p.status === 'working') { const g = progressOf(runner, run); working.push({ ...card, percent: g.percent, minutesLeft: g.minutesLeft, partly: g.partly, done: g.done, total: g.total, approvalsLeft: g.approvalsLeft, text: g.now[0]?.text || p.next.text, now: g.now, segments: p.segments, href: p.next.href }); }
  }
  waiting.sort((a, b) => String(b.since).localeCompare(String(a.since)));
  return { waiting, working, recent: all.slice(0, recent), drafts: drafts.list(workspace).slice(0, 5), counts: store.counts(all) };
}
