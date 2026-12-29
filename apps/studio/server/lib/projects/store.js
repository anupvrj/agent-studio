// A project is a chat, a run, or both. This file finds them, keeps what the Studio itself remembers about a project
// (comments, locked scenes; in .studio/projects/<id>.json, never in the project's folder), and makes the short line for lists.
import fs from 'node:fs';
import path from 'node:path';
import { P, HttpError, readJson, writeJson, trash } from '../util.js';
import { LABEL, nameOf } from '../stages.js';
import * as workspaces from '../workspaces.js';
import { STEP_IDS, segments, nextOf, statusOf, findFile, rawUrl, defOf, stepOf } from './map.js';
import { probed, probe } from './media.js';

const STATE = path.join(P.studio, 'projects');
const safeId = (id) => { if (!/^[\w.-]{1,120}$/.test(id || '') || /^\.+$/.test(id)) throw new HttpError(404, 'Project not found.'); return id; };
const clip = (t, n) => { const x = String(t || '').replace(/\s+/g, ' ').trim(); return x.length > n ? `${x.slice(0, n - 1).trimEnd()}…` : x; };

/** A real name, not "New video" and not the time code a script starts with. */
const named = (t) => !!t && !/^(new video|video from a link)$/i.test(t) && !/^\W*\d+:\d\d/.test(t);

export class Store {
  constructor({ runner, chats }) { this.runner = runner; this.chats = chats; this.chatCache = new Map(); this.lines = new Map(); this.states = new Map(); }

  runDir(run) { return this.runner.runDir(run.id); }

  /** { id, run, chat } for a run id or a chat id. A chat that started a run is that run's project. */
  find(id) {
    safeId(id);
    const run = this.runner.runs.get(id);
    if (run) return { id, run, chat: this.chatOf(run) };
    if (/^chat-/.test(id) && fs.existsSync(this.chats.file(id))) {
      const chat = this.chats.get(id); const r = chat.runId && this.runner.runs.get(chat.runId);
      return r ? { id: r.id, run: r, chat } : { id, run: null, chat };
    }
    throw new HttpError(404, 'Project not found.');
  }
  /** The chat that is talking about this run now. An older run of the same chat has none. */
  chatOf(run) {
    if (!run.chatId || !/^[\w-]+$/.test(run.chatId) || !fs.existsSync(this.chats.file(run.chatId))) return null;
    const c = this.chats.get(run.chatId); return c.runId === run.id ? c : null;
  }
  needRun(id) { const p = this.find(id); if (!p.run) throw new HttpError(409, 'This project has not started yet.'); return p; }

  // ---------- what the Studio remembers ----------
  state(id) {
    safeId(id);
    if (!this.states.has(id)) this.states.set(id, readJson(path.join(STATE, `${id}.json`)) || {});
    const s = this.states.get(id);
    return { ...s, comments: s.comments || [], locks: s.locks || {}, thread: s.thread || [] };
  }
  keep(id, change) {
    const s = this.state(id); change(s); s.updatedAt = new Date().toISOString();
    this.states.set(id, s); writeJson(path.join(STATE, `${id}.json`), s);
    return s;
  }

  // ---------- chats, read once for each change ----------
  chatLines() {
    const dir = path.dirname(this.chats.file('x')); let names = []; try { names = fs.readdirSync(dir); } catch { /* none */ }
    const out = [];
    for (const n of names) {
      if (!n.endsWith('.json')) continue;
      const file = path.join(dir, n); let st; try { st = fs.statSync(file); } catch { continue; }
      const mark = `${st.mtimeMs}-${st.size}`; let hit = this.chatCache.get(n);
      if (hit?.mark !== mark) {
        const c = readJson(file); if (!c?.id) continue;
        const user = (c.messages || []).filter((m) => m.role === 'user'); const last = (c.messages || []).at(-1);
        const goal = user.map((m) => m.text).join('\n');
        hit = { mark, id: c.id, title: c.title, runId: c.runId, state: c.state, updatedAt: c.updatedAt, createdAt: c.createdAt, mode: c.mode, workspace: c.workspace, empty: !user.length,
          asks: last?.card?.type === 'questions' && !last.card.resolved ? last.card.questions?.[0]?.text || last.text : null, first: clip(user[0]?.text, 160), length: lengthIn(goal), workflow: c.pipelineId };
        this.chatCache.set(n, hit);
      }
      out.push(hit);
    }
    return out;
  }

  // ---------- one line for lists ----------
  title(run, chat) {
    const t = chat?.title || run.title || '';
    if (named(t)) return t;
    return this.headline(run) || t || clip(String(run.goal || '').split('\n').find((l) => l.trim())?.replace(/^#+\s*/, ''), 80) || run.pipeline?.name || run.id;
  }
  /** "Video from a link" says nothing. The script's own first line does, once there is one. */
  headline(run) {
    const f = findFile(this.runDir(run), run, 'script.md', { step: 'script' }); if (!f) return '';
    let fd; try { fd = fs.openSync(f.file, 'r'); const b = Buffer.alloc(400); const n = fs.readSync(fd, b, 0, 400, 0);
      const h = /^#\s+(.+)$/m.exec(b.toString('utf8', 0, n))?.[1] || '';
      return clip(h.replace(/^script(\s+v\d+)?\s*[:,-]\s*/i, '').replace(/^["“](.*)["”]$/, '$1').replace(/\s*\([^)]*\)\s*$/, ''), 80);
    } catch { return ''; } finally { if (fd !== undefined) fs.closeSync(fd); }
  }
  runLine(run, chatLine) {
    const mark = `${run.updatedAt}|${run.status}|${chatLine?.title || ''}`; let hit = this.lines.get(run.id);
    if (hit?.mark !== mark) {
      const dir = this.runDir(run); const video = videoOf(this.runner, run);
      const loud = findFile(dir, run, 'loudness.json', { step: 'audio' });
      const pic = pictureOf(dir, run);
      const wanted = shapeOf(run) ? lengthIn(run.goal) : null;
      hit = {
        mark, video: video && path.join(dir, run.stages.find((s) => s.id === video.stage).folder, video.file), mix: loud ? Number(readJson(loud.file)?.duration_s) || null : null, wanted,
        line: {
          id: run.id, runId: run.id, chatId: run.chatId || null, title: named(chatLine?.title) ? chatLine.title : this.title(run, null),
          workflow: { id: run.pipelineId.replace(/-my-plan$/, ''), name: run.pipeline?.name || run.pipelineId }, shape: shapeOf(run), status: statusOf(run), segments: segments(run), next: nextOf(run),
          currentStep: nextOf(run).step, stageName: nameNow(run), thumbnail: pic ? { url: pic.url, thumb: `/api/projects/${encodeURIComponent(run.id)}/image?stage=${pic.stage}&path=${encodeURIComponent(pic.rel)}&w=240` } : null,
          hasVideo: !!video, trigger: run.trigger, createdAt: run.createdAt, updatedAt: run.updatedAt || run.finishedAt || run.createdAt, finishedAt: run.finishedAt || null,
        },
      };
      this.lines.set(run.id, hit);
    }
    const real = hit.video ? probed(hit.video)?.duration : null;
    if (hit.video && !real && !hit.asked) { hit.asked = true; this.measure(hit.video); }
    const s = real || hit.mix || hit.wanted;
    return { ...hit.line, workspace: workspaces.of(run), lengthSec: s ? Math.round(s) : null, lengthFrom: real ? 'video' : hit.mix ? 'audio' : hit.wanted ? 'wanted' : null };
  }
  /** Video lengths are measured one after another in the background; lists never wait for them. */
  measure(file) { this.queue = (this.queue || Promise.resolve()).then(() => probe(file)).catch(() => {}); }

  chatLine(c) {
    const id = c.id; const href = `/projects/${encodeURIComponent(id)}`; const busy = this.chats.busy.has(id);
    const next = busy ? { kind: 'working', action: 'Open', text: 'Reading your message', step: 'brief', href } : c.asks ? { kind: 'answer', action: 'Answer', text: clip(c.asks, 160), step: 'brief', href } : { kind: 'draft', action: 'Open', text: c.empty ? 'Say what the video is about' : 'Not started yet', step: 'brief', href };
    return { id, runId: null, chatId: id, workspace: workspaces.of(c), title: c.title || 'New video', workflow: { id: c.workflow || 'auto', name: null }, shape: '9:16', status: busy ? 'working' : c.asks ? 'waiting' : 'draft', segments: Object.fromEntries(STEP_IDS.map((x) => [x, x === 'brief' ? (busy ? 'work' : c.asks ? 'turn' : 'none') : 'none'])),
      next, currentStep: 'brief', stageName: 'brief', thumbnail: null, hasVideo: false, trigger: 'chat', createdAt: c.createdAt, updatedAt: c.updatedAt, finishedAt: null, lengthSec: c.length, lengthFrom: c.length ? 'wanted' : null };
  }

  /** The projects of one workspace (`null`: of all), newest first. */
  all(workspace = null) {
    const all = this.every(); return workspace ? all.filter((p) => p.workspace === workspace) : all;
  }
  every() {
    const chats = this.chatLines(); const byRun = new Map(chats.filter((c) => c.runId).map((c) => [c.runId, c])); const out = [];
    for (const run of this.runner.runs.values()) out.push(this.runLine(run, byRun.get(run.id)));
    for (const c of chats) if (!(c.runId && this.runner.runs.has(c.runId)) && !c.empty) out.push(this.chatLine(c));
    return out.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
  }
  counts(all = this.all(workspaces.current())) {
    const n = { all: all.length, waiting: 0, working: 0, delivered: 0, fix: 0, stopped: 0, draft: 0 };
    for (const p of all) n[p.status] += 1;
    return n;
  }
  list({ filter = 'all', search = '', length = '', sort = 'updated', page = 1, limit = 30, workflow } = {}) {
    const all = this.all(workspaces.current()); const q = String(search).trim().toLowerCase();
    const [min, max] = lengthRange(length);
    let l = all.filter((p) => (filter === 'all' || !filter || p.status === filter) && (!q || `${p.title} ${p.workflow.name || ''} ${p.id}`.toLowerCase().includes(q))
      && (!length || (p.lengthSec != null && p.lengthSec >= min && p.lengthSec <= max)) && (!workflow || p.workflow.id === workflow));
    const by = { title: (a, b) => a.title.localeCompare(b.title), created: (a, b) => String(b.createdAt).localeCompare(String(a.createdAt)), length: (a, b) => (b.lengthSec || 0) - (a.lengthSec || 0), oldest: (a, b) => String(a.updatedAt).localeCompare(String(b.updatedAt)) }[sort];
    if (by) l = [...l].sort(by);
    const size = Math.min(100, Math.max(1, Number(limit) || 30)); const pages = Math.max(1, Math.ceil(l.length / size)); const at = Math.min(pages, Math.max(1, Number(page) || 1));
    return { projects: l.slice((at - 1) * size, at * size), total: l.length, page: at, pages, limit: size, counts: this.counts(all) };
  }

  // ---------- change ----------
  rename(id, title) {
    const p = this.find(id); const t = clip(title, 80); if (!t) throw new HttpError(400, 'Give the project a name.');
    if (p.run) { p.run.title = t; this.runner.save(p.run); }
    if (p.chat) this.chats.update(p.chat.id, { title: t });
    return this.line(p.id);
  }
  line(id) { const p = this.find(id); return p.run ? this.runLine(p.run, p.chat && this.chatLines().find((c) => c.id === p.chat.id)) : this.chatLine(this.chatLines().find((c) => c.id === id)); }

  /** Into another workspace: the project, its chat and everything that chat started. Its files stay where they are. From now
   *  on only the channels, the Google account and the lessons of that workspace count for it. */
  move(id, to) {
    const p = this.find(id); const w = workspaces.get(to); if (workspaces.of(p.run || p.chat) === w.id) return this.line(p.id);
    if (p.chat && this.chats.busy.has(p.chat.id)) throw new HttpError(409, 'The Studio is answering in this project. Try again in a moment.');
    const runs = p.chat ? [...this.runner.runs.values()].filter((r) => r.chatId === p.chat.id || r === p.run) : [p.run];
    if (runs.some((r) => r.stages.some((s) => s.status === 'running'))) throw new HttpError(409, 'This project is working right now. Stop it or wait until it is finished, then move it.');
    if (runs.some((r) => r.stages.some((s) => s.waiting?.kind === 'approval'))) throw new HttpError(409, 'This project waits for your OK. Answer it first, then move it.');
    // Anything of it that is on its way right now still uses the account of the old workspace.
    const s = this.state(p.id); if ((s.posts || []).some((r) => ['uploading', 'sending'].includes(r.status)) || Object.values(s.sent || {}).some((x) => x.status === 'working' && Date.now() - Date.parse(x.at) < 3600000)) throw new HttpError(409, 'The Studio is still posting or saving this video. Try again in a moment.');
    if (p.chat) { p.chat.workspace = w.id; this.chats.save(p.chat); }
    for (const r of runs) { r.workspace = w.id; this.runner.save(r); this.lines.delete(r.id); }
    return this.line(p.id);
  }

  /** To .studio/trash, with the date in the name. A project that works right now is stopped first only when the user says so. */
  async remove(id, { stop } = {}) {
    const p = this.find(id); const moved = [];
    if (p.chat && this.chats.busy.has(p.chat.id)) throw new HttpError(409, 'The Studio is answering in this project. Try again in a moment.');
    if (p.run) {
      const active = () => p.run.stages.some((s) => s.status === 'running') || [...this.runner.procs.keys()].some((k) => k.startsWith(`${p.run.id}/`));
      if (active() || p.run.status === 'running') {
        if (!stop) { const e = new HttpError(409, 'This project is working right now. Stop it and move it to the trash?'); e.extra = { needsStop: true }; throw e; }
        this.runner.stop(p.run.id);
        for (let i = 0; i < 100 && active(); i += 1) await new Promise((r) => setTimeout(r, 100));
        if (active()) throw new HttpError(409, 'A step is still closing. Try again in a moment.');
      }
      const to = await trash(this.runDir(p.run)); if (to) moved.push(path.relative(P.root, to));
      this.runner.runs.delete(p.run.id); this.runner.logs.delete(p.run.id); this.lines.delete(p.run.id);
    }
    if (p.chat) { this.chats.remove(p.chat.id); moved.push(path.relative(P.root, path.join(P.trash, `chat-${p.chat.id}`))); }
    const own = await trash(path.join(STATE, `${p.id}.json`)); if (own) moved.push(path.relative(P.root, own));
    this.states.delete(p.id);
    return { ok: true, movedTo: moved };
  }
}

/** "- Target length: 60 s", "90 seconds", "a 2 minute video" -> seconds. */
export function lengthIn(text) {
  const t = String(text || ''); const m = /target length:\s*(\d+(?:\.\d+)?)\s*s/i.exec(t) || /\b(\d{2,3})\s*[- ]?(?:s|sec|secs|seconds?)\b/i.exec(t);
  if (m) return Math.round(Number(m[1]));
  const min = /\b(\d(?:\.\d)?)\s*[- ]?(?:min|mins|minutes?)\b/i.exec(t); return min ? Math.round(Number(min[1]) * 60) : null;
}
const lengthRange = (x) => { const named = { short: [0, 45], medium: [46, 90], long: [91, 1e9] }[x]; if (named) return named; const m = /^(\d*)-(\d*)$/.exec(x || ''); return m ? [Number(m[1] || 0), Number(m[2] || 1e9)] : [0, 1e9]; };
export function shapeOf(run) {
  const said = /^- Shape:\s*(\d+:\d+)/im.exec(run.goal || '')?.[1]; if (said) return said;
  return run.pipeline?.stages?.some((s) => ['storyboard', 'video', 'audio'].includes(stepOf(run, s.id))) ? '9:16' : null;
}
/** The video of a run: { stage, file, size }. Older runs did not write it down, so their render folders are looked at. */
export function videoOf(runner, run) {
  if (run.video) return run.video;
  for (const s of [...run.stages].reverse()) {
    if (stepOf(run, s.id) !== 'video') continue;
    const dir = path.join(runner.runDir(run.id), s.folder);
    for (const sub of ['', 'renders', 'exports']) {
      let names = []; try { names = fs.readdirSync(path.join(dir, sub)); } catch { continue; }
      const v = names.filter((n) => /\.(mp4|mov|webm)$/i.test(n) && !/^(source|footage)/i.test(n)).map((n) => ({ n, st: fs.statSync(path.join(dir, sub, n)) })).filter((x) => x.st.size > 0).sort((a, b) => Number(/final/i.test(b.n)) - Number(/final/i.test(a.n)) || b.st.mtimeMs - a.st.mtimeMs)[0];
      if (v) return { stage: s.id, file: path.join(sub, v.n), size: v.st.size, draft: !/(^|-)render/.test(s.id) || undefined };
    }
  }
  return null;
}
/** A real picture of the video: its cover, else a drawn scene, else the board. */
export function pictureOf(runDir, run) {
  for (const n of ['cover.jpg', 'cover.png']) { const f = findFile(runDir, run, n); if (f) return { stage: f.s.id, rel: f.rel, url: rawUrl(run.id, f.s.id, f.rel) }; }
  for (const s of run.stages) {
    if (stepOf(run, s.id) !== 'storyboard') continue;
    for (const sub of ['scenes', 'frames', 'stills']) {
      let names = []; try { names = fs.readdirSync(path.join(runDir, s.folder, sub)); } catch { continue; }
      const n = names.filter((x) => /\.(png|jpe?g|webp)$/i.test(x)).sort()[0]; if (n) return { stage: s.id, rel: `${sub}/${n}`, url: rawUrl(run.id, s.id, `${sub}/${n}`) };
    }
  }
  const b = findFile(runDir, run, ['storyboard.png', 'look-sheet.png']); return b ? { stage: b.s.id, rel: b.rel, url: rawUrl(run.id, b.s.id, b.rel) } : null;
}
const nameNow = (run) => { const n = nextOf(run); const s = run.stages.find((x) => x.id === n.stageId); return s ? LABEL[s.id] || nameOf(s) : null; };
export const agentName = (run, s) => (defOf(run, s)?.tool && !s.toolFallback ? null : s.agent || defOf(run, s)?.agent || null);
