// GET /api/projects/:id/steps/:step: what one page of a project shows, read from whatever stages the workflow has.
// When something is not there, `missing` says why in plain words. Nothing here writes into the project.
import fs from 'node:fs';
import path from 'node:path';
import { P, HttpError, readJson, readText, sha } from '../util.js';
import { usesCredits } from '../limits.js';
import { asText, gateInfo, isAsking, nameOf } from '../stages.js';
import { CONNECTIONS } from '../refs.js';
import { asksOf, chose } from '../questions.js';
import * as versions from '../versions.js';
import * as history from '../history.js';
import { STEPS, STEP_IDS, stepName, segments, stagesIn, stepOf, gateStep, findFile, rawUrl, defOf, nextOf, statusOf, filesOf, sealOf } from './map.js';
import { videoOf, pictureOf, agentName, lengthIn, shapeOf } from './store.js';
import { progressOf, runningOf, usual, agentTitle, modelsOf } from './progress.js';
import * as texts from './texts.js';
import { brief, made, whyStopped, topicOf, isWork } from './plain.js';
import * as media from './media.js';

const thumbUrl = (id, stage, rel, w = 360) => `/api/projects/${encodeURIComponent(id)}/image?stage=${encodeURIComponent(stage)}&path=${encodeURIComponent(rel)}&w=${w}`;
const picture = (run, stage, rel) => ({ url: rawUrl(run.id, stage, rel), thumb: thumbUrl(run.id, stage, rel), stage, path: rel });
const json = (f) => (f ? readJson(f.file) : null); const text = (f) => (f ? readText(f.file) : null);
const names = (dir) => { try { return fs.readdirSync(dir); } catch { return []; } };

/** The stage a step's versions, undo and chat are about: the one that made its main file. */
const MAIN = { script: ['beats.json', 'script.md', 'scenes.json', 'hooks.md'], storyboard: ['storyboard.json', 'look.json'], audio: ['mix_preview.wav', 'mix_preview.mp3', 'vo.wav', 'vo.mp3'], video: ['index.html'], deliver: ['caption.md', 'cover.jpg'] };
export function mainStage(runDir, run, step) {
  const l = stagesIn(run, step); if (!l.length) return null;
  const waiting = l.find((s) => s.status === 'running' || isAsking(s)); if (waiting) return waiting;
  const f = findFile(runDir, run, MAIN[step] || [], { step }); if (f) return f.s;
  return [...l].reverse().find((s) => s.status === 'done') || l[0];
}

/** Why a step has nothing to show yet. */
function whyNot(run, step, what) {
  const l = stagesIn(run, step);
  if (!l.length) return `This workflow has no ${stepName(step).toLowerCase()} step.`;
  const s = l.find((x) => x.status !== 'done') || l.at(-1);
  if (s.skipped) return `${what} was skipped in this project.`;
  if (s.status === 'running') return `${what} is being made now.`;
  if (isAsking(s)) return `${what} is made after you answer the question.`;
  if (s.status === 'waiting_approval') return `${what} is made after you approve ${(s.gateInfo || gateInfo(run, s)).what}.`;
  if (s.status === 'failed') return `The ${nameOf(s)} step stopped before it made this.`;
  if (['cancelled', 'blocked'].includes(s.status)) return `The project stopped before ${nameOf(s)}.`;
  if (s.status === 'pending') { const gate = run.stages.find((x) => x.status === 'waiting_approval'); return gate ? `${what} comes after you approve ${(gate.gateInfo || gateInfo(run, gate)).what}.` : `${what} is not made yet.`; }
  return `${what} is not in this project's files.`;
}

/** Why a step is on hold, for the card. `auto`: it goes on by itself, at `next` or as soon as the internet is back. */
function awayFor(s) {
  const a = s.away; if (!a) return { offline: !!s.offline, title: s.offline ? 'The internet dropped' : 'The project is paused' };
  const auto = !a.gaveUp; const next = a.next || null;
  if (a.kind === 'restart') return { offline: false, auto, title: 'The Studio was closed while this ran' };
  if (a.kind === 'limit') return { offline: false, auto, next, title: auto ? `Waiting for your ${(CONNECTIONS[s.connection]?.name || 'plan').split(' ')[0]} limit to reset` : "Your plan's limit was reached" };
  return { offline: !!a.off, auto, next, title: !auto ? 'The internet dropped' : a.off ? 'Waiting for internet' : 'The connection keeps dropping' };
}

export class Content {
  constructor({ runner, chats, store }) { Object.assign(this, { runner, chats, store }); }

  // ---------- the project itself ----------
  project(id) {
    const p = this.store.find(id); const line = this.store.line(p.id);
    if (!p.run) return { ...line, run: null, progress: null, steps: this.track(line), canStop: false, canContinue: false };
    const run = this.runner.check(p.run.id);
    const stale = run.stages.filter((s) => s.stale).map((s) => ({ stageId: s.id, name: nameOf(s), step: stepOf(run, s.id), why: s.stale.why }));
    return {
      ...this.store.line(p.id), run: { id: run.id, status: run.status, mode: run.autoApprove ? 'auto' : 'ask', costUsd: run.costUsd || 0 }, progress: progressOf(this.runner, run), steps: this.track(line),
      suggestedTitle: this.suggested(p, run, line), stale, video: this.videoFile(run), chat: p.chat ? { id: p.chat.id, state: p.chat.state, thinking: this.chats.busy.has(p.chat.id) } : null,
      canStop: run.status === 'running', canContinue: run.status !== 'running' && run.stages.some((s) => ['cancelled', 'failed'].includes(s.status) && !isAsking(s)), canUpdate: stale.length > 0 && run.status !== 'running',
    };
  }
  /** A better name for a project that still carries its whole first message. Only offered: the user presses it, or not. */
  suggested(p, run, line) {
    const first = p.chat?.messages.find((m) => m.role === 'user')?.text; if (!first || p.chat.titleFrom === 'studio') return null;
    const raw = first.split('\n')[0].replace(/https?:\/\/\S+/g, '').trim(); const t = line.title.replace(/…$/, '').trim(); if (!t || !raw.startsWith(t)) return null;
    const better = topicOf(first) || this.store.headline(run); return better && better !== line.title ? better : null;
  }
  track(line) { return STEPS.map((s) => ({ ...s, state: line.segments[s.id], href: `/projects/${encodeURIComponent(line.id)}/${s.id}` })); }
  videoFile(run) {
    const v = videoOf(this.runner, run); if (!v) return null;
    return { stageId: v.stage, name: path.basename(v.file), size: v.size, url: rawUrl(run.id, v.stage, v.file), download: rawUrl(run.id, v.stage, v.file, true), madeAt: v.at || null, draft: !!v.draft };
  }

  // ---------- one step ----------
  async step(id, step) {
    if (!STEP_IDS.includes(step) && step !== 'details') throw new HttpError(404, `There is no step called "${step}".`);
    const p = this.store.find(id);
    if (!p.run) return this.chatOnly(p, step);
    const run = this.runner.check(p.run.id); const dir = this.runner.runDir(run.id);
    if (step === 'details') return { ...this.head(p, run, dir, 'details'), content: { files: this.files(run, dir), goal: run.goal } };
    const head = this.head(p, run, dir, step);
    const content = await this[step](p, run, dir);
    return { ...head, content, ...(head.stages.length && content.missing && step !== 'brief' ? { files: this.files(run, dir, step) } : {}) };
  }

  // ---------- the chat of the whole project ----------
  /** One conversation for all steps: what was said, one card for each result, what runs now, and what waits. */
  async chat(id) {
    const p = this.store.find(id); const line = this.store.line(p.id); const steps = {};
    if (!p.run) {
      const h = this.chatOnly(p, 'brief'); for (const s of STEPS) steps[s.id] = { name: s.name, main: null, model: null, agent: null, stages: [] };
      return { id: p.id, runId: null, title: line.title, waits: h.waits, thread: this.thread(p, null, null), running: [], stages: [], stale: [], steps, now: 'brief', results: [{ key: 'brief', step: 'brief', icon: 'brief', name: 'Brief', fact: 'Links, files and settings', at: p.chat.createdAt }] };
    }
    const run = this.runner.check(p.run.id); const dir = this.runner.runDir(run.id); const t = usual(this.runner);
    for (const s of STEPS) { const main = mainStage(dir, run, s.id); steps[s.id] = { name: s.name, main: main?.id || null, model: main ? modelsOf(run, main) : null, agent: main ? agentTitle(agentName(run, main)) : null, stages: stagesIn(run, s.id).map((x) => ({ id: x.id, name: nameOf(x), status: isAsking(x) ? 'needs_input' : x.status, model: modelsOf(run, x) })) }; }
    const waits = this.waits(p, run, dir);
    for (const w of waits) if (w.preview?.file) { try { w.preview.peaks = await media.peaks(w.preview.file, 160); w.preview.seconds = (await media.probe(w.preview.file))?.duration || null; } catch { /* the player works without the picture of the sound */ } }
    const running = run.stages.filter((s) => s.status === 'running').map((s) => ({ ...runningOf(run, s, t), step: stepOf(run, s.id), costs: usesCredits(run, s) }));
    // The next step is ready but has not begun, because the agents work on other projects. Said, so the chat never looks stuck.
    const over = (x) => { const d = run.stages.find((y) => y.id === x); return !d || d.skipped || d.status === 'done'; }; const next = !running.length && !waits.length && run.stages.find((s) => s.status === 'pending' && s.needs.every(over));
    const queued = next ? { stageId: next.id, name: nameOf(next), step: stepOf(run, next.id) } : null;
    const now = waits[0]?.step || running[0]?.step || queued?.step || nextOf(run)?.step || 'brief';
    return { id: p.id, runId: run.id, title: line.title, waits, tips: this.tips(p, run, dir), running, queued, thread: this.thread(p, run, null), stages: run.stages.map((s) => ({ id: s.id, name: nameOf(s), step: stepOf(run, s.id), status: isAsking(s) ? 'needs_input' : s.status })), stale: run.stages.filter((s) => s.stale).map((s) => ({ stageId: s.id })), steps, now: STEP_IDS.includes(now) ? now : 'brief', results: await this.results(run, dir), canSave: await this.canSave(p, run) };
  }
  /** The finished video can still go somewhere: nothing waits, and Drive does not have this version yet. */
  async canSave(p, run) {
    if (run.status !== 'done' || !stagesIn(run, 'deliver').length || !this.videoFile(run)) return false;
    const l = (await this.delivery.places(p, run)).filter((x) => x.canSend && x.id !== 'download'); return l.some((x) => x.id === 'drive' && !(x.done?.status === 'done' && x.done.current)) || (l.length > 0 && !l.some((x) => x.done));
  }
  /** What was made, oldest first: [{ key, step, icon, name, fact, version, approved, at }]. A result shows once, with its newest version. */
  async results(run, dir) {
    const out = []; const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`; const secs = (n) => (n ? many(Math.round(n), 'second') : null); const seen = new Set();
    const ok = (s) => run.stages.some((g) => g.approvedAt && (g.approvedFor ? s.id in g.approvedFor && (!g.approvedFor[s.id] || g.approvedFor[s.id] === s.vers?.current) : g.gateInfo?.from?.includes(s.id)));
    const add = (step, s, name, fact, icon = step) => { const approved = ok(s); const v = s.vers?.current; out.push({ key: icon === step ? step : s.id, stageId: s.id, step, icon, name, version: v || null, approved, fact: [approved ? 'Approved' : v > 1 ? `Version ${v}` : null, fact].filter(Boolean).join(', ') || 'Ready', at: s.finishedAt || s.attemptAt || s.startedAt || run.createdAt }); seen.add(step); };
    // The list is for what the user would look at. The first study of a link, and small parts in between, are on the Details page.
    const first = stagesIn(run, 'brief'); const known = first.filter((s) => ['research', 'hooks', 'style', 'look'].includes(s.id));
    for (const s of known.length ? known : first) if (s.status === 'done' && !s.skipped && (defOf(run, s)?.outputs || []).some((o) => fs.existsSync(path.join(dir, s.folder, o.file)))) add('brief', s, nameOf(s).replace(/^./, (x) => x.toUpperCase()), this.fact(run, dir, s).replace(/^Ready$/, ''), s.id);
    const f = this.scriptFiles(run, dir); const lines = this.lines(run, dir); if (lines.length) add('script', (f.beats || f.md).s, 'Script', secs(lines.at(-1)?.end) || many(lines.length, 'line'));
    const b = this.sceneRows(run, dir); if (b.list.length) add('storyboard', (b.first || b.board).s, 'Storyboard', many(b.list.length, 'scene'));
    const { mix } = this.mixParts(run, dir); const sound = mix || findFile(dir, run, ['vo.wav', 'vo.mp3'], { step: 'audio' });
    if (sound) add('audio', sound.s, mix ? 'Audio' : 'Voice', secs((await media.probe(sound.file).catch(() => null))?.duration));
    const v = this.videoFile(run); const vs = v && run.stages.find((x) => x.id === v.stageId); if (vs) { const file = videoOf(this.runner, run).file; add('video', vs, 'Video', secs((await media.probe(path.join(dir, vs.folder, file)).catch(() => null))?.duration)); }
    const cap = findFile(dir, run, 'caption.md', { step: 'deliver' }); const cov = this.covers(run, dir); const n = (cov?.list || cov || []).length || 0; const one = findFile(dir, run, ['cover.jpg', 'cover.png'], { step: 'deliver' });
    const ds = (cap || one)?.s || (n ? stagesIn(run, 'deliver').find((s) => s.status === 'done') : null); if (ds) add('deliver', ds, cap && (n || one) ? 'Covers and caption' : cap ? 'Caption' : 'Covers', n ? many(n, 'cover') : null);
    // Other workflows make other things: the last part of a step that is all done.
    for (const x of STEPS) if (x.id !== 'brief' && !seen.has(x.id)) { const l = stagesIn(run, x.id).filter((s) => !s.skipped); const s = l.findLast((y) => !['validate', 'retime', 'assets', 'sound'].includes(y.id)); if (s && l.every((y) => y.status === 'done')) add(x.id, s, nameOf(s).replace(/^./, (y) => y.toUpperCase()), null); }
    return out.sort((a, c) => String(a.at).localeCompare(String(c.at)));
  }

  chatOnly(p, step) {
    const line = this.store.line(p.id); const c = p.chat;
    const base = { id: p.id, title: line.title, waits: [], step, name: stepName(step), state: line.segments[step] || 'none', track: this.track(line), next: line.next, stages: [], main: null, approval: null, question: null, running: [], stale: [], versions: null, thread: this.thread(p, null, step) };
    const { files, links } = this.chats.materials(c); const asks = [...c.messages].reverse().find((m) => m.card?.type === 'questions' && !m.card.resolved);
    const q = asks && line.segments.brief === 'turn' ? { stageId: null, questions: asksOf({ questions: asks.card.questions, say: asks.text }, 'video') } : null;
    if (q) base.waits = [{ key: 'q', kind: 'question', stageId: null, step: 'brief', stepName: 'Brief', title: 'Before it starts', question: q }];
    if (step !== 'brief') return { ...base, content: { missing: 'This project has not started yet.' } };
    return { ...base, question: q,
      content: { text: c.messages.filter((m) => m.role === 'user').map((m) => m.text).join('\n\n'), attachments: files.map((f) => this.attachment(c, f)), links, references: [], lengthSec: line.lengthSec, shape: '9:16', mode: c.mode, look: c.style || c.minedStyle || null } };
  }

  head(p, run, dir, step) {
    const list = step === 'details' ? run.stages : stagesIn(run, step); const t = usual(this.runner);
    const line = this.store.line(p.id); const main = step === 'details' ? null : mainStage(dir, run, step);
    const gate = run.stages.find((s) => s.status === 'waiting_approval' && (step === 'details' || gateStep(run, s) === step));
    const ask = list.find(isAsking); const g = gate && (gate.gateInfo || gateInfo(run, gate));
    const approvedBy = run.stages.find((s) => s.approvedAt && list.some((x) => (s.approvedFor && x.id in s.approvedFor) || (s.gateInfo?.from || []).includes(x.id)));
    return {
      id: p.id, runId: run.id, chatId: p.chat?.id || null, title: line.title, step, name: step === 'details' ? 'Details' : stepName(step), state: step === 'details' ? null : segments(run)[step], status: statusOf(run), track: this.track(line), next: nextOf(run), lengthSec: line.lengthSec, shape: line.shape,
      stages: list.map((s) => this.stage(run, s, t)), main: main?.id || null, agent: main ? agentTitle(agentName(run, main)) : null, model: main ? modelsOf(run, main) : null,
      approval: gate ? { stageId: gate.id, what: g.what, ok: g.ok, spends: g.spend || null, targets: g.targets, since: gate.waitingSince || null } : null, approvedAt: approvedBy?.approvedAt || null,
      question: ask ? { stageId: ask.id, name: nameOf(ask), questions: asksOf(ask, nameOf(ask)) } : null, waits: this.waits(p, run, dir), tips: this.tips(p, run, dir),
      running: list.filter((s) => s.status === 'running').map((s) => runningOf(run, s, t)), progress: progressOf(this.runner, run),
      failed: list.filter((s) => s.status === 'failed' && !isAsking(s)).map((s) => ({ stageId: s.id, name: nameOf(s), error: s.error || 'It stopped.', why: whyStopped(s.error, s), signedOut: !!s.signedOut })),
      stale: list.filter((s) => s.stale).map((s) => ({ stageId: s.id, name: nameOf(s), why: s.stale.why })),
      versions: main ? this.versionList(run, main) : null, thread: this.thread(p, run, step),
    };
  }
  /** Warnings from the user's own past reels (lessons.js). Kept apart from `waits`: nothing stops for them. */
  tips(p, run, dir) { try { return this.lessons?.tips(p, run, dir) || []; } catch { return []; } }
  /**
   * Everything of this project that waits for the user, for the one card over the chat box, whichever step is on screen:
   * [{ key, kind: 'approval' | 'question' | 'wait' | 'stopped' | 'continue' | 'retry', stageId, step, stepName, title, text, preview, … }].
   */
  waits(p, run, dir) {
    const out = []; const busy = (x) => ['running', 'pending'].includes(x.status);
    for (const s of run.stages) {
      const own = stepOf(run, s.id); const at = (kind, step, more) => out.push({ key: `${kind}:${s.id}:${s.finishedAt || s.waitingSince || ''}`, kind, stageId: s.id, step, stepName: stepName(step), name: nameOf(s), ...more });
      if (s.status === 'waiting_approval') {
        const g = s.gateInfo || gateInfo(run, s); const step = gateStep(run, s); const from = g.from.map((id) => run.stages.find((x) => x.id === id)).filter(Boolean); if (from.some(busy)) continue; // it is being changed: there is nothing to approve yet
        const says = from.map((x) => brief(x.say)).filter(Boolean);
        const preview = this.preview(p, run, dir, step, from);
        at('approval', step, { title: step === 'storyboard' && preview?.count > 1 ? `Do these ${preview.count} scenes look right?` : step === 'audio' ? 'Does the audio sound right?' : /,| and /.test(g.what) ? `Are ${g.what} right?` : `Is ${g.what.replace(/^the (?:full |final )?/, 'this ')} right?`, what: g.what, ok: g.ok, spends: g.spend || null, targets: g.targets, seal: sealOf(run, s), text: says[0] || null, preview, empty: !preview && !says.length });
      } else if (isAsking(s) && s.waiting) at('wait', own, {});
      else if (isAsking(s)) at('question', own, { title: `A question about the ${stepName(own).toLowerCase()}`, question: { stageId: s.id, name: nameOf(s), questions: asksOf(s, nameOf(s)) } });
      else if (s.status === 'failed') at('stopped', own, { title: `${nameOf(s).replace(/^./, (x) => x.toUpperCase())} stopped`, text: whyStopped(s.error, s), signedOut: !!s.signedOut, spends: this.actions?.costsAgain(run, [s]) || null });
      else if (s.status === 'pending' && s.retryAt) at('retry', own, { retryAt: s.retryAt, tries: s.netRetries || 1 });
    }
    const held = run.stages.find((s) => s.away) || run.stages.find((s) => s.status === 'cancelled' && s.stoppedWhileRunning) || run.stages.find((s) => s.status === 'cancelled');
    if (held && run.status !== 'running' && !out.some((x) => x.kind === 'stopped')) {
      const step = stepOf(run, held.id); const kept = STEPS.filter((x) => { const l = stagesIn(run, x.id); return l.length && l.every((s) => s.status === 'done'); }).map((x) => x.name.toLowerCase()); const parts = stagesIn(run, step).filter((s) => s.status === 'done' && !s.skipped).length;
      const list = [...kept, ...(parts ? [`${parts} finished part${parts > 1 ? 's' : ''} of the ${stepName(step).toLowerCase()}`] : [])];
      out.push({ key: `continue:${held.id}`, kind: 'continue', stageId: held.id, step, stepName: stepName(step), name: nameOf(held), ...awayFor(held), spends: this.actions?.costsAgain(run, run.stages.filter((s) => s.status === 'cancelled')) || null, text: `${list.length ? `Kept: ${list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]}.` : 'Nothing is lost.'} ${held.sessionId ? `${nameOf(held).replace(/^./, (x) => x.toUpperCase())} goes on where it was.` : ''}`.trim() });
    }
    return out;
  }
  /** A small look at what is to be approved: a line of the script, scenes, sound, or the video and cover. */
  preview(p, run, dir, step, from) {
    const has = (re) => from.some((s) => filesOf(defOf(run, s)).some((f) => re.test(f))); const out = {};
    if (step === 'script') { const l = this.lines(run, dir); if (l.length) Object.assign(out, { lines: l.slice(0, 3).map((x) => x.text), more: Math.max(0, l.length - 3) }); }
    if (step === 'storyboard') {
      const pics = this.sceneRows(run, dir).list.map((x) => x.image?.thumb).filter(Boolean).slice(0, 60);
      if (!pics.length) for (const s of from) for (const n of ['look-sheet.png', 'storyboard.png', 'all-scenes.png']) if (!pics.length && fs.existsSync(path.join(dir, s.folder, n))) pics.push(picture(run, s.id, n).thumb);
      if (pics.length) Object.assign(out, { pictures: pics, count: has(/^storyboard\.json$/) ? this.sceneRows(run, dir).list.length : pics.length });
    }
    if (step === 'audio') { const f = this.mixParts(run, dir).mix || findFile(dir, run, ['vo.wav', 'vo.mp3'], { step: 'audio' }); if (f) { out.audio = rawUrl(run.id, f.s.id, f.rel); Object.defineProperty(out, 'file', { value: f.file }); } }
    if (['video', 'deliver'].includes(step)) {
      const v = this.videoFile(run); const c = findFile(dir, run, ['cover.jpg', 'cover.png'], { step: 'deliver' });
      if (v) out.video = v.url; if (c && (step === 'deliver' || has(/cover|contact_sheet/i))) out.cover = picture(run, c.s.id, c.rel).thumb;
    }
    return Object.keys(out).length ? out : null;
  }
  stage(run, s, t) {
    return { id: s.id, name: nameOf(s), step: stepOf(run, s.id), status: isAsking(s) ? 'needs_input' : s.status, skipped: !!s.skipped, reused: !!s.reused, agent: agentTitle(agentName(run, s)), model: modelsOf(run, s), summary: asText(s.summary) || null, short: s.skipped ? 'This was not needed.' : ['done', 'waiting_approval'].includes(s.status) ? brief(s.say) || made(s.id) : null, error: s.error || null, why: s.error ? whyStopped(s.error, s) : null,
      startedAt: s.startedAt || null, finishedAt: s.finishedAt || null, minutes: s.startedAt && s.finishedAt ? Math.round((Date.parse(s.finishedAt) - Date.parse(s.startedAt)) / 6000) / 10 : null, usualMinutes: t[s.id]?.min ?? null, costUsd: s.costUsd || 0, needs: s.needs, stale: s.stale || null, version: s.vers?.current || null,
      items: s.items?.map((i) => ({ id: i.key, status: i.status, summary: asText(i.summary) || null })) || null };
  }
  versionList(run, s, item) {
    const o = history.overview(this.runner, run, s.id, item);
    return { stageId: s.id, item: item ?? null, current: o.current || null, canUndo: o.canUndo, canRedo: o.canRedo, list: o.versions, items: o.items || [], note: o.versions.length ? null : 'Versions start with the next change. This project is from before the Studio kept them.' };
  }

  /**
   * The talk about this step: what was written here, and what the Studio said about it. What waits for the user or went wrong is
   * not talk: the page shows it once, for as long as it is true. A solved one is only in Activity and in the log.
   */
  thread(p, run, step) {
    const own = this.store.state(p.id).thread.filter((m) => !step || m.step === step).map((m) => ({ ...m, from: 'you' }));
    if (!p.chat) return own;
    const of = (m) => { if (m.step) return m.step; const id = m.card?.stageId; if (!id || !run) return m.card?.type === 'result' && run && stagesIn(run, 'video').length ? 'video' : 'brief'; const s = run.stages.find((x) => x.id === id); return s ? stepOf(run, id) : 'brief'; };
    const state = (m) => ['approval', 'failed'].includes(m.card?.type) || (m.card?.type === 'questions' && m.card.stageId);
    const asked = p.chat.messages.filter((m) => m.card?.type === 'questions').flatMap((m) => (m.card.questions || []).map((q) => (typeof q === 'string' ? q : q.text))).filter(Boolean);
    const last = p.chat.messages.findLast((m) => m.card?.type === 'result');
    const l = p.chat.messages.filter((m) => !state(m) && !(m.card?.type === 'result' && m !== last) && (!step || of(m) === step));
    return l.filter((m, i) => !(m.error && l.slice(i + 1).some((x) => x.role === 'assistant' && !x.error))) // an answer came after it
      .filter((m, i, all) => m.role === 'user' || all[i - 1]?.text !== m.text || all[i - 1]?.role === 'user').slice(step ? -40 : -150)
      .map((m) => ({ m, picked: m.role === 'user' && !m.attachments?.length ? chose(m.text, asked) : null })).map(({ m, picked }) => ({ id: m.id, step: of(m), from: m.role === 'user' ? 'you' : 'studio', t: m.t, ...(picked ? { note: true } : {}), text: picked || m.text, attachments: (m.attachments || []).map((a) => ({ name: a.name, kind: a.kind, size: a.size })), card: m.card ? { type: m.card.type, stageId: m.card.stageId || null, resolved: !!m.card.resolved } : null, error: !!m.error })).concat(own).sort((a, b) => String(a.t).localeCompare(String(b.t)));
  }

  files(run, dir, step) {
    return run.stages.filter((s) => !step || stepOf(run, s.id) === step).map((s) => {
      const outs = new Set((defOf(run, s)?.outputs || []).map((o) => o.file));
      return { stageId: s.id, name: nameOf(s), folder: s.folder, files: versions.walk(path.join(dir, s.folder), { work: true }).filter(isWork).slice(0, 200).map((f) => { let size = 0; try { size = fs.statSync(path.join(dir, s.folder, f)).size; } catch { /* gone */ } return { path: f, size, output: outs.has(f), url: rawUrl(run.id, s.id, f) }; }).sort((a, b) => Number(b.output) - Number(a.output)) };
    }).filter((x) => x.files.length);
  }

  attachment(c, f) { const rel = path.relative(this.chats.filesDir(c.id), path.join(P.root, f.path)); return { name: f.name, kind: f.kind, size: f.size, url: rel.startsWith('..') ? null : `/api/projects/${encodeURIComponent(c.id)}/attachment?name=${encodeURIComponent(rel)}` }; }

  /** "3 ideas", "14 sources": what a finished step found, in two words. */
  fact(run, dir, s) {
    const f = (n) => { const file = path.join(dir, s.folder, n); return fs.existsSync(file) ? file : null; }; const many = (n, one) => (n ? `${n} ${n === 1 ? one : `${one}s`}` : null);
    const src = f('sources.json') && readJson(f('sources.json')); const n = (Array.isArray(src) ? src : src?.sources || []).length; if (n) return many(n, 'source');
    const ideas = f('hooks.md') && texts.hookOptions(readText(f('hooks.md'))).length; if (ideas) return many(ideas, 'idea');
    return 'Ready';
  }

  // ---------- brief ----------
  async brief(p, run, dir) {
    const goal = run.goal || ''; const part = (h) => new RegExp(`^## ${h}[^\\n]*\\n([\\s\\S]*?)(?=\\n## |$(?![\\s\\S]))`, 'm').exec(goal)?.[1]?.trim();
    const links = p.chat ? this.chats.materials(p.chat).links : [...new Set(goal.match(/https?:\/\/[^\s<>()"']+/g) || [])].map((url) => ({ url, kind: 'web' }));
    const files = p.chat ? this.chats.materials(p.chat).files.map((f) => this.attachment(p.chat, f)) : [];
    const done = (f) => f && { stageId: f.s.id, name: nameOf(f.s), url: rawUrl(run.id, f.s.id, f.rel), path: f.rel };
    const facts = json(findFile(dir, run, 'facts.json')); const list = facts?.facts || (Array.isArray(facts) ? facts : []);
    return {
      text: part('Brief') || goal.replace(/^# .*\n/, '').split('\n## Conversation')[0].trim() || goal, title: /^#\s+(.+)$/m.exec(goal)?.[1] || null, attachments: files, links: [...new Map(links.map((l) => [l.url, l])).values()],
      references: this.store.state(p.id).references || [], lengthSec: lengthIn(goal), videoType: /^- Video type:\s*(.+)$/m.exec(goal)?.[1] || null, shape: shapeOf(run), mode: run.autoApprove ? 'auto' : 'ask', workflow: { id: run.pipelineId, name: run.pipeline?.name || run.pipelineId }, look: p.chat?.style || p.chat?.minedStyle || null,
      notes: stagesIn(run, 'brief').map((s) => ({ stageId: s.id, name: nameOf(s), status: s.status, skipped: !!s.skipped, summary: asText(s.summary) || null, short: s.status === 'done' ? brief(s.say) || made(s.id) : null, fact: s.status === 'done' ? this.fact(run, dir, s) : null, files: (defOf(run, s)?.outputs || []).filter((o) => fs.existsSync(path.join(dir, s.folder, o.file))).map((o) => ({ path: o.file, url: rawUrl(run.id, s.id, o.file) })) })),
      facts: list.length ? { total: list.length, verified: list.filter((f) => /verif|confirm/i.test(f.status || '')).length, url: done(findFile(dir, run, 'facts.json')).url } : null,
    };
  }

  // ---------- script ----------
  scriptFiles(run, dir) {
    const beats = findFile(dir, run, 'beats.json', { step: 'script' }); const md = findFile(dir, run, 'script.md', { step: 'script' });
    return { beats: beats && (!md || beats.s === md.s) ? beats : beats, md: md && (!beats || md.s === beats.s) ? md : null };
  }
  writes(run) { return run.stages.some((s) => filesOf(defOf(run, s)).some((f) => /^(beats\.json|script\.md)$/.test(f))); }
  lines(run, dir) {
    const { beats, md } = this.scriptFiles(run, dir);
    return texts.scriptLines(json(beats), text(md), { facts: json(findFile(dir, run, 'facts.json')), sources: json(findFile(dir, run, 'sources.json')) });
  }
  /** Real times from the recorded voice: { <line id>: [start, end] }. Empty when the words do not name their line. */
  spoken(run, dir) {
    const f = findFile(dir, run, 'words.json', { step: 'audio' }); const w = json(f); const out = {};
    for (const x of Array.isArray(w) ? w : w?.words || []) { if (x.beat == null) continue; const k = String(x.beat); out[k] ||= [x.start, x.end]; out[k][0] = Math.min(out[k][0], x.start); out[k][1] = Math.max(out[k][1], x.end); }
    return out;
  }
  async script(p, run, dir) {
    const { beats, md } = this.scriptFiles(run, dir); const s = beats?.s || md?.s; const lines = this.lines(run, dir);
    const hooksFile = findFile(dir, run, 'hooks.md'); const st = this.store.state(p.id);
    const inScript = texts.hookOptions(text(md), lines[0]?.text); const inHooks = texts.hookOptions(text(hooksFile), lines[0]?.text);
    const picks = inScript.length ? inScript : inHooks; const hooks = (picks.length ? picks : []).map((h) => ({ ...h, chosen: h.chosen || (!lines.length && st.hook?.text === h.text) }));
    if (!lines.length && !hooks.length) {
      const cut = findFile(dir, run, 'scenes.json', { step: 'script' });
      return { missing: cut ? 'This project uses your own recording, so there is no written script. The cut is in the files below.' : !stagesIn(run, 'script').length || this.writes(run) ? whyNot(run, 'script', 'The script') : 'This workflow does not write a full script. Its files are below.', hooks: [], lines: [], totals: null };
    }
    const voice = this.spoken(run, dir); const real = lines.length && lines.every((l) => voice[l.id]);
    const working = s?.status === 'running' ? st.rewriting : null; const before = this.linesBefore(run, dir, s);
    const gate = run.stages.find((x) => x.approvedAt && x.approvedFor?.[s?.id] && x.approvedFor[s.id] === s?.vers?.current);
    const out = lines.map((l) => ({ ...l, start: real ? voice[l.id][0] : l.start, end: real ? voice[l.id][1] : l.end, words: texts.words(l.text), changed: !!before && before.get(l.id) !== undefined && before.get(l.id) !== `${l.text}|${l.onScreen}`,
      state: working?.line === l.id ? 'rewriting' : s?.status === 'running' ? 'working' : gate ? 'approved' : 'ready' }));
    const last = out.at(-1); const total = out.reduce((a, l) => a + l.words, 0);
    return {
      missing: lines.length ? null : this.writes(run) ? whyNot(run, 'script', 'The script') : 'This workflow writes hooks, not a full script.', stageId: s?.id || hooksFile?.s.id || null, hooks, hooksStageId: (inScript.length ? md?.s : hooksFile?.s)?.id || null, lines: out, timesFrom: real ? 'voice' : 'script',
      totals: lines.length ? { lines: out.length, words: total, seconds: last?.end != null ? Math.round(last.end) : Math.round((total / 178) * 60) } : null,
      file: md ? { url: rawUrl(run.id, md.s.id, md.rel), path: md.rel } : null, canEdit: !!lines.length && s?.status !== 'running', editWhy: s?.status === 'running' ? 'The script is being written now.' : null,
    };
  }
  /** The lines of the version before this one, so the page can show which ones changed. */
  linesBefore(run, dir, s) {
    const v = s?.vers?.undo?.at(-1); if (!v) return null;
    try {
      const m = versions.read(dir, s.id, v); const get = (f) => { try { return fs.readFileSync(versions.storedFile(dir, m, f), 'utf8'); } catch { return null; } };
      const b = get('beats.json'); return new Map(texts.scriptLines(b && JSON.parse(b), get('script.md')).map((l) => [l.id, `${l.text}|${l.onScreen}`]));
    } catch { return null; }
  }

  // ---------- storyboard ----------
  /** { board: the newest storyboard file, first: the one that was approved } */
  boards(run, dir) { const all = [...run.stages].filter((s) => (defOf(run, s)?.outputs || []).some((o) => o.file === 'storyboard.json') && fs.existsSync(path.join(dir, s.folder, 'storyboard.json'))).map((s) => ({ s, file: path.join(dir, s.folder, 'storyboard.json'), rel: 'storyboard.json' })); return { board: all.at(-1) || null, first: all[0] || null }; }
  sceneRows(run, dir) {
    const { board, first } = this.boards(run, dir); const from = json(board) || json(first); if (!from) return { list: [], board, first };
    const drawn = new Map(texts.scenes(json(first)).map((s) => [s.id, s]));
    // A board can be written for the slow recording, before the 1.15x speed-up. The times shown are the ones the user hears.
    const long = Number(json(findFile(dir, run, 'loudness.json', { step: 'audio' }))?.duration_s) || 0; const all = texts.scenes(from); const plan = all.at(-1)?.end || 0; const k0 = long && plan && long / plan > 0.8 && long / plan < 0.98 ? long / plan : 1;
    const real = (t) => (t == null ? t : Math.round(t * k0 * 100) / 100);
    const list = all.map((x) => ({ ...x, start: real(x.start), end: real(x.end), seconds: real(x.seconds) })).map((s) => {
      let pic = null;
      for (const x of [...s.pictures, ...(drawn.get(s.id)?.pictures || [])]) for (const base of [dir, path.dirname(board.file), path.dirname(first.file)]) {
        const full = path.resolve(base, x); if (pic || !full.startsWith(dir + path.sep) || !fs.existsSync(full)) continue;
        const st = run.stages.find((k) => full.startsWith(path.join(dir, k.folder) + path.sep)); if (st) pic = picture(run, st.id, path.relative(path.join(dir, st.folder), full));
      }
      const k = run.stages.find((x) => x.itemOrder?.includes(s.id)); const item = k?.items?.find((i) => i.key === s.id);
      const raw = texts.sceneList(json(first)).find((x, i) => texts.sceneId(x, i) === s.id);
      return { ...s, title: s.title || drawn.get(s.id)?.title || '', image: pic, print: sha(JSON.stringify(raw || null) + (pic ? versions.hashFile(path.join(dir, run.stages.find((x) => x.id === pic.stage).folder, pic.path)) : '')), item: item ? { stageId: k.id, status: item.status } : null };
    });
    return { list, board, first };
  }
  async storyboard(p, run, dir) {
    const { list, board, first } = this.sceneRows(run, dir); const st = this.store.state(p.id);
    const sheets = [];
    for (const s of stagesIn(run, 'storyboard')) for (const n of ['look-sheet.png', 'all-scenes.png', 'storyboard.png']) if (fs.existsSync(path.join(dir, s.folder, n))) sheets.push({ name: { 'look-sheet.png': 'Look', 'all-scenes.png': 'All scenes', 'storyboard.png': 'Storyboard' }[n], ...picture(run, s.id, n) });
    const look = findFile(dir, run, 'look.json', { step: 'storyboard' }); const lookMd = findFile(dir, run, 'look.md', { step: 'storyboard' });
    const lookOut = look || lookMd ? { summary: (look || lookMd).s.summary || null, file: lookMd ? rawUrl(run.id, lookMd.s.id, lookMd.rel) : null } : null;
    if (!list.length) return { missing: whyNot(run, 'storyboard', 'The storyboard'), scenes: [], sheets, look: lookOut };
    const drawing = stagesIn(run, 'storyboard').some((s) => s.status === 'running'); const own = (first || board).s;
    // The board is drawn again after the voice is timed, by a step that belongs to another page: the newest one matches the scenes.
    const newest = run.stages.findLast((s) => fs.existsSync(path.join(dir, s.folder, 'storyboard.png')));
    const comments = this.comments(p, run).filter((c) => c.on === 'scene');
    return {
      missing: null, stageId: own.id, look: lookOut, sheets, count: list.length, seconds: list.at(-1)?.end ?? null, wholeBoard: list.some((s) => s.image) ? null : (newest && { name: 'Storyboard', ...picture(run, newest.id, 'storyboard.png') }) || sheets.find((x) => x.name === 'All scenes') || null,
      scenes: list.map(({ print, pictures, ...s }) => { const lock = st.locks[s.id]; return { ...s, locked: !!lock, lockBroken: !!lock && lock.print !== print, state: drawing ? (st.redrawing?.scene && st.redrawing.scene !== s.id ? 'waiting' : 'redrawing') : lock ? 'locked' : 'ready', comments: comments.filter((c) => c.scene === s.id) }; }),
      canRedraw: this.redrawInfo(run, list),
    };
  }
  redrawInfo(run, list) {
    const s = this.drawer(run, list[0]); if (!s) return { supported: false, reason: 'No agent draws the scenes in this workflow.' };
    return { supported: true, stageId: s.id, how: 'The agent gets a note for this one scene and is told to leave the others alone. Compare the versions after it.' };
  }
  /** The agent step that draws a scene: the owner of its picture, else the owner of the storyboard. */
  drawer(run, scene) {
    const agentStep = (id) => { const s = run.stages.find((x) => x.id === id); const d = s && defOf(run, s); return s && !(d?.tool && !s.toolFallback) && !d?.forEach ? s : null; };
    return agentStep(scene?.image?.stage) && stepOf(run, scene.image.stage) === 'storyboard' ? agentStep(scene.image.stage) : stagesIn(run, 'storyboard').find((s) => filesOf(defOf(run, s)).includes('storyboard.json') && agentStep(s.id)) || null;
  }

  // ---------- audio ----------
  mixParts(run, dir) {
    const mix = findFile(dir, run, ['mix_preview.wav', 'mix_preview.mp3'], { step: 'audio' }); const stems = mix && path.join(path.dirname(mix.file), 'stems'); const has = names(stems || '');
    const get = (re) => { const n = has.find((x) => re.test(x)); return n ? { file: path.join(stems, n), rel: `stems/${n}` } : null; };
    return { mix, stems: { voice: get(/^(vo|voice).*\.(wav|mp3)$/i), music: get(/^(music|bgm).*\.(wav|mp3)$/i), effects: get(/^(sfx|effects).*\.(wav|mp3)$/i) } };
  }
  async audio(p, run, dir) {
    const { mix, stems } = this.mixParts(run, dir); const voice = findFile(dir, run, ['vo.wav', 'vo.mp3'], { step: 'audio' });
    if (!mix && !voice) return { missing: whyNot(run, 'audio', 'The sound'), mix: null, tracks: [], effects: [], lines: [], loudness: null };
    const track = async (id, name, s, rel, file, why) => {
      if (!file) return { id, name, url: null, peaks: null, volumeDb: 0, missing: why };
      let peaks = null; let bad = null; try { peaks = await media.peaks(file); } catch (e) { bad = e.message; }
      return { id, name, url: rawUrl(run.id, s.id, rel), peaks, volumeDb: vol[id] || 0, missing: bad };
    };
    const vol = mix ? volumesOf(mix.file).db : {};
    const cues = json(findFile(dir, run, 'cues.json', { step: 'audio' })); const plan = json(findFile(dir, run, 'music_plan.json', { step: 'audio' })); const effects = (Array.isArray(cues) ? cues : cues?.cues || []);
    const loud = json(findFile(dir, run, 'loudness.json', { step: 'audio' })); const target = Number(loud?.target_lufs ?? loud?.target?.lufs ?? -14); const lufs = loud ? Number(loud.lufs ?? loud.integrated_lufs) : null;
    const [info, ...tracks] = await Promise.all([mix ? media.probe(mix.file) : media.probe(voice.file),
      stems.voice ? track('voice', 'Voice', mix.s, stems.voice.rel, stems.voice.file) : track('voice', 'Voice', voice?.s, voice?.rel, voice?.file, 'No voice yet.'),
      track('music', 'Music', mix?.s, stems.music?.rel, stems.music?.file, plan?.beds?.length === 0 ? 'This video has no music.' : mix ? 'The mix was saved without separate tracks.' : whyNot(run, 'audio', 'The music')),
      track('effects', 'Effects', mix?.s, stems.effects?.rel, stems.effects?.file, mix ? 'The mix was saved without separate tracks.' : whyNot(run, 'audio', 'The effects'))]);
    return {
      missing: null, stageId: (mix || voice).s.id, voiceStageId: voice?.s.id || null, mix: mix ? { url: rawUrl(run.id, mix.s.id, mix.rel), download: rawUrl(run.id, mix.s.id, mix.rel, true), duration: info?.duration || null } : null, mixMissing: mix ? null : whyNot(run, 'audio', 'The full mix'), duration: info?.duration || null, tracks,
      music: (plan?.beds || []).map((b) => ({ name: path.basename(String(b.file || ''), path.extname(String(b.file || ''))), start: b.start ?? 0, end: b.end ?? null })),
      effects: effects.map((c, i) => ({ id: i, name: c.sound || path.basename(String(c.file || c.sfx || 'effect'), path.extname(String(c.file || ''))), t: Number(c.t ?? c.start ?? 0), scene: c.scene ?? null, why: c.reason || null, gainDb: c.gain_db ?? null })),
      lines: this.takes(run, dir, voice), loudness: lufs != null && Number.isFinite(lufs) ? { lufs, truePeak: loud.true_peak ?? null, target, ok: loud.lufs_ok ?? loud.within_target ?? loud.within_tolerance ?? Math.abs(lufs - target) <= 1 } : null,
      canSetVolume: this.volumeInfo(run, dir), canRecordLine: this.recordInfo(run),
    };
  }
  volumeInfo(run, dir) {
    const { mix, stems } = this.mixParts(run, dir);
    if (!mix) return { supported: false, reason: 'The volumes can be set when the mix is made.' };
    if (!Object.values(stems).filter(Boolean).length) return { supported: false, reason: 'This mix was saved as one file, without separate tracks.' };
    if (mix.s.status !== 'done') return { supported: false, reason: 'The mix is not finished yet.' };
    return { supported: true, tracks: Object.keys(stems).filter((k) => stems[k]), minDb: -30, maxDb: 12, free: true };
  }
  recordInfo(run) {
    const s = stagesIn(run, 'audio').find((x) => filesOf(defOf(run, x)).some((f) => /^vo\./.test(f))); const d = s && defOf(run, s);
    if (!s) return { supported: false, reason: 'No voice is recorded in this workflow.' };
    if (d.tool && !s.toolFallback) return { supported: false, stageId: s.id, reason: 'This workflow records the whole script in one go, so one line alone can not be recorded again. Record the voice again, then keep the lines you like best from each recording.' };
    if (s.status !== 'done') return { supported: false, stageId: s.id, reason: 'The voice is not recorded yet.' };
    return { supported: true, stageId: s.id, spends: 'This records the line with ElevenLabs and uses credits.' };
  }
  /** Each line with its recordings. Every saved version of the voice holds one take of each line. */
  takes(run, dir, voice) {
    const lines = this.lines(run, dir); if (!lines.length || !voice) return lines.map((l) => ({ id: l.id, n: l.n, text: l.text, start: null, end: null, takes: [] }));
    const s = voice.s; const words = findFile(dir, run, 'words.json', { step: 'audio' });
    const all = words ? versions.list(dir, s.id).map((m) => { const get = (f) => m.files.find((x) => x.path === f); return { v: m.v, at: m.at, wav: get(voice.rel), words: get('words.json') }; }).filter((x) => x.wav && x.words) : [];
    const spans = new Map(); for (const x of all) if (!spans.has(x.words.hash)) spans.set(x.words.hash, lineSpans(readJson(versions.storedFile(dir, { files: [x.words], shared: [] }, 'words.json'))));
    const print = (x) => `${norm(x.say)}|${Math.round((x.end - x.start) * 50)}`; const onDisk = lineSpans(json(words));
    return lines.map((l) => {
      const at = onDisk[l.id]; const mine = at && print(at); const seen = new Set(); const takes = [];
      // The same recording is in every version that did not change it: it counts once.
      for (const x of [...all].reverse()) {
        const sp = spans.get(x.words.hash)[l.id]; if (!sp || seen.has(print(sp))) continue; seen.add(print(sp));
        takes.push({ id: `v${x.v}`, version: x.v, at: x.at, seconds: Math.round((sp.end - sp.start) * 100) / 100, says: sp.say, sameWords: norm(sp.say) === norm(l.text), current: print(sp) === mine, url: `/api/projects/${encodeURIComponent(run.id)}/takes/${encodeURIComponent(l.id)}?v=${x.v}` });
      }
      if (at && !takes.some((t) => t.current)) takes.unshift({ id: 'now', version: null, at: s.finishedAt || null, seconds: Math.round((at.end - at.start) * 100) / 100, says: at.say, sameWords: norm(at.say) === norm(l.text), current: true, url: `/api/projects/${encodeURIComponent(run.id)}/takes/${encodeURIComponent(l.id)}` });
      return { id: l.id, n: l.n, text: l.text, start: at?.start ?? null, end: at?.end ?? null, takes, canPick: takes.length > 1 };
    });
  }

  // ---------- video ----------
  /** Comments with their real state: "fixing" while the step they went to works, "fixed" when it finished after that. */
  comments(p, run) {
    return this.store.state(p.id).comments.map((c) => {
      let status = c.status; const s = c.sentTo && run?.stages.find((x) => x.id === c.sentTo.stageId);
      if (status === 'sent') status = !s ? 'open' : s.finishedAt > c.sentTo.at && s.status === 'done' ? 'fixed' : ['failed', 'cancelled', 'blocked'].includes(s.status) ? 'failed' : 'fixing';
      return { ...c, status };
    });
  }
  async video(p, run, dir) {
    const v = this.videoFile(run); const comments = this.comments(p, run).filter((c) => c.on === 'video');
    const checks = this.checks(run, dir); const edit = findFile(dir, run, 'index.html', { step: 'video' }); const { list } = this.sceneRows(run, dir);
    const building = stagesIn(run, 'video').filter((s) => s.status === 'running').map((s) => ({ stageId: s.id, name: nameOf(s), scenes: s.items?.filter((i) => i.status === 'running').map((i) => i.key) || [] }));
    const editor = edit ? { stageId: edit.s.id, ready: true, name: 'HyperFrames' } : { ready: false, reason: whyNot(run, 'video', 'The editable video') };
    const base = { stageId: edit?.s.id || null, comments, checks, building, editor };
    const f = v && path.join(dir, run.stages.find((s) => s.id === v.stageId).folder, videoOf(this.runner, run).file); const info = f ? await media.probe(f) : null;
    // The posted file can be faster than the plan (1.15x), so scene times are scaled to the file the user watches.
    const end = list.at(-1)?.end; const k = info?.duration && end && info.duration / end > 0.8 && info.duration / end < 1.02 ? info.duration / end : 1;
    const scenes = list.map((s) => ({ id: s.id, n: s.n, title: s.title, start: s.start == null ? null : Math.round(s.start * k * 100) / 100, end: s.end == null ? null : Math.round(s.end * k * 100) / 100, image: s.image }));
    if (!v) return { ...base, missing: edit ? 'The video is built but not rendered yet. Open it in the editor to look at it.' : whyNot(run, 'video', 'The video'), file: null, poster: null, duration: null, scenes };
    const render = run.stages.find((s) => s.id === v.stageId); const cover = pictureOf(dir, run);
    const late = render.status !== 'done' ? 'A new version is being made. This is the last one.' : render.stale ? 'Something before the video changed. Update to render it again.' : null;
    return { ...base, missing: null, file: v, poster: cover ? { url: cover.url, thumb: thumbUrl(run.id, cover.stage, cover.rel) } : { url: thumbUrl(run.id, v.stageId, videoOf(this.runner, run).file, 720), thumb: thumbUrl(run.id, v.stageId, videoOf(this.runner, run).file) }, duration: info?.duration || null, width: info?.width || null, height: info?.height || null, outOfDate: late, scenes };
  }
  checks(run, dir) {
    const f = findFile(dir, run, 'validation.json', { step: 'video' }); const d = json(f); if (!f) return { missing: whyNot(run, 'video', 'The check'), ok: null, list: [] };
    const list = (d?.checks || []).map((c, i) => ({ id: String(c.id ?? i), name: String(c.name || c.id || `Check ${i + 1}`).replace(/[-_]/g, ' ').replace(/^./, (x) => x.toUpperCase()), ok: c.pass !== false, severity: c.severity || null, found: c.found == null ? null : String(typeof c.found === 'string' ? c.found : JSON.stringify(c.found)), fix: c.fix ? String(c.fix) : null, short: c.pass === false ? brief(c.found) || brief(c.fix) : null, owner: c.owner || null }));
    return { missing: null, stageId: f.s.id, at: f.s.finishedAt || null, ok: list.length ? list.every((c) => c.ok || c.severity === 'warning') : null, passed: list.filter((c) => c.ok).length, list };
  }

  // ---------- deliver ----------
  covers(run, dir) {
    const f = findFile(dir, run, ['cover.jpg', 'cover.png'], { step: 'deliver' }); const s = f?.s || stagesIn(run, 'deliver').find((x) => filesOf(defOf(run, x)).some((n) => /contact_sheet|copy\.md/.test(n)));
    if (!s) return { s: null, current: null, list: [] };
    const base = path.join(dir, s.folder); const list = names(path.join(base, 'thumbnails')).filter((n) => /\.(png|jpe?g|webp)$/i.test(n)).sort();
    const insta = list.filter((n) => /insta/i.test(n)); const label = (n) => path.parse(n).name.replace(/^instagram[_-]?/i, '').replace(/[_-]v\d+$/i, '').replace(/[_-]+/g, ' ').trim().replace(/^./, (c) => c.toUpperCase()) || n;
    const seen = {}; const name = (n) => { const l = label(n); seen[l] = (seen[l] || 0) + 1; return seen[l] > 1 ? `${l} ${seen[l]}` : l; };
    return { s, current: f, list: (insta.length ? insta : list).map((n) => ({ id: n, name: name(n), path: `thumbnails/${n}` })) };
  }
  async deliver(p, run, dir) {
    const { s, current, list } = this.covers(run, dir); const st = this.store.state(p.id);
    const at = (c) => path.join(dir, s.folder, c.path); const same = !current || !list.length ? null : st.cover?.print === versions.hashFile(current.file) ? null : await media.sameAs(current.file, list.map(at));
    const chosen = same ? list.find((c) => at(c) === same).id : st.cover && current && st.cover.print === versions.hashFile(current.file) ? st.cover.id : null;
    const said = !chosen && s ? /\b(?:recommended|pick|chosen)[^.\n]*?([A-Za-z0-9-]{3,})/i.exec(s.summary || '')?.[1]?.toLowerCase() : null;
    const covers = list.map((c) => ({ ...c, ...picture(run, s.id, c.path), chosen: c.id === chosen, suggested: !!said && c.name.toLowerCase().split(' ').includes(said) }));
    const md = findFile(dir, run, 'caption.md', { step: 'deliver' }); const z = findFile(dir, run, 'zoho.json', { step: 'deliver' }); const cap = texts.captionOf(text(md), json(z)); const v = this.videoFile(run);
    return {
      missing: covers.length || current || cap || v ? null : whyNot(run, 'deliver', 'The post'), coverStageId: s?.id || null, covers, coversMissing: covers.length ? null : whyNot(run, 'deliver', 'The cover'),
      cover: current ? { ...picture(run, current.s.id, current.rel), id: chosen } : null, canPickCover: covers.length && s.status === 'done' ? { supported: true } : { supported: false, reason: covers.length ? 'The cover step is not finished.' : whyNot(run, 'deliver', 'The cover') },
      caption: cap ? { stageId: (md || z).s.id, ...cap, characters: cap.text.length } : null, captionMissing: cap ? null : whyNot(run, 'deliver', 'The caption'), video: v, places: await this.delivery.places(p, run), expected: v ? this.lessons?.forDeliver(run) || null : null, reel: this.reels?.place(p.id) || null,
    };
  }
}

/** The volumes the Studio set on this mix. A mix an agent made after that starts at 0 again. */
export function volumesOf(mixFile) {
  const v = readJson(path.join(path.dirname(mixFile), 'volumes.json'));
  return v?.db && v.print === versions.hashFile(mixFile) ? v : { db: {}, base: null };
}
const norm = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
/** { <line>: { start, end, say, index } } of a words.json. */
export function lineSpans(w) {
  const out = {};
  for (const x of Array.isArray(w) ? w : w?.words || []) { if (x.beat == null) continue; const k = String(x.beat); if (!out[k]) out[k] = { start: x.start, end: x.end, say: x.w }; else { out[k].start = Math.min(out[k].start, x.start); out[k].end = Math.max(out[k].end, x.end); out[k].say += ` ${x.w}`; } }
  return out;
}

