// What the user can do on a project's pages. Everything runs through the run engine: changes by hand become a new version of the
// step (nothing is overwritten), and the steps made from the old version are marked out of date and run again only when
// The user says so. What the engine can not do is answered with { supported: false, reason }.
import fs from 'node:fs';
import path from 'node:path';
import { HttpError, readJson, readText, writeJson, writeText, rid } from '../util.js';
import { gateInfo, isAsking, isRender, nameOf } from '../stages.js';
import { stageInputs } from '../inputs.js';
import * as given from '../given.js';
import { cleanRef, cleanBackup } from '../refs.js';
import { cannotDo } from '../choice.js';
import { getPipeline, savePipeline } from '../pipelines.js';
import * as history from '../history.js';
import * as versions from '../versions.js';
import { STEP_IDS, stepOf, stagesIn, defOf, filesOf, findFile, gateStep, sealOf } from './map.js';
import { usual, longest, agentTitle } from './progress.js';
import { agentName } from './store.js';
import { mainStage, volumesOf, lineSpans } from './content.js';
import { usesCredits } from '../limits.js';
import * as texts from './texts.js';
import * as media from './media.js';

const now = () => new Date().toISOString();
const no = (reason, more) => ({ supported: false, reason, ...more });
const fail = (status, message, extra) => { const e = new HttpError(status, message); if (extra) e.extra = extra; throw e; };
const quote = (t) => `"${String(t || '').replace(/\s+/g, ' ').trim()}"`;
const spends = (run, s) => filesOf(defOf(run, s)).some((f) => /^vo\.(wav|mp3)$/i.test(f));

export class Actions {
  constructor({ runner, chats, store, content, gate }) { Object.assign(this, { runner, chats, store, content, gate }); }
  open(id) { const p = this.store.needRun(id); return { p, run: p.run, dir: this.runner.runDir(p.run.id) }; }
  stageOf(run, id) { const s = run.stages.find((x) => x.id === id); if (!s) fail(404, `No step called "${id}" in this project.`); return s; }

  // ---------- the model of one step, in this project ----------
  /** Saved in the project's own copy of the workflow, so no other project and no agent changes. A finished step stays as it is
   *  until it runs again. `forNew` also saves it in the workflow, for projects that start later. '' takes the choice back. */
  setModel(id, step, { stageId, modelRef, backupRef, forNew = false } = {}) {
    const { p, run, dir } = this.open(id); const s = stageId ? this.stageOf(run, stageId) : mainStage(dir, run, step); if (!s || stepOf(run, s.id) !== step) fail(404, 'This project has no such step.');
    const def = run.pipeline?.stages?.find((x) => x.id === s.id); if (!def || (def.tool && !s.toolFallback)) fail(400, 'This step is a script. It uses no model.');
    const set = {}; if (modelRef !== undefined) set.modelRef = modelRef === '' ? '' : cleanRef(modelRef); if (backupRef !== undefined) set.backupRef = backupRef === '' ? '' : cleanBackup(backupRef);
    if (!Object.keys(set).length || (modelRef && !set.modelRef) || (backupRef && !set.backupRef)) fail(400, 'Choose a model from the list.');
    for (const ref of [set.modelRef, set.backupRef]) { const why = ref && ref !== 'none' ? cannotDo(ref, def) : ''; if (why) fail(400, `${nameOf(s)} ${why}`); }
    const put = (d) => { for (const [k, old] of [['modelRef', 'model'], ['backupRef', 'fallback']]) if (k in set) { delete d[old]; if (set[k]) d[k] = set[k]; else delete d[k]; } return d; };
    let saved = null;
    if (forNew) {
      const flow = this.store.line(p.id).workflow.id; let w = null; try { w = getPipeline(flow); } catch { /* removed since */ }
      if (!w?.stages.some((x) => x.id === s.id && (x.agent || '') === (def.agent || ''))) fail(409, 'The workflow of this project has changed or is gone, so the choice can not be saved for new projects.');
      savePipeline({ ...w, stages: w.stages.map((x) => (x.id === s.id ? put({ ...x }) : x)) }, { previousId: flow }); saved = w.name;
    }
    put(def); this.runner.save(run);
    return { stageId: s.id, ...set, forNew: saved, when: s.status === 'running' ? 'next' : s.status === 'done' ? 'rerun' : 'start' };
  }

  // ---------- what will run again ----------
  /** Finished steps that use a changed file, and the ones after them. changed: { <stage id>: [files] or null for everything }. */
  affected(run, changed) {
    const hit = new Map(Object.entries(changed)); const out = [];
    for (const s of run.stages) {
      if (hit.has(s.id)) continue;
      const def = defOf(run, s); const refs = def?.inputs?.length ? def.inputs : (def?.needs || s.needs).map((n) => `${n}.`);
      const uses = refs.some((ref) => {
        const [from, name] = ref.split('.'); if (!hit.has(from)) return false;
        const files = hit.get(from); if (!files || !name) return true;
        const o = run.pipeline.stages.find((x) => x.id === from)?.outputs.find((x) => x.name === name);
        return !o || /\.html$/.test(o.file) || files.includes(o.file);
      });
      if (uses) { hit.set(s.id, null); out.push(s); }
    }
    return out;
  }
  /** The answer of GET .../impact. `first` is the step that runs because the user asked for it (null for a change by hand). */
  describe(run, { first, changed, note }) {
    const t = usual(this.runner); const after = this.affected(run, changed);
    // A run from when the user rendered by hand gets its render back as soon as a step runs again.
    const again = after.filter((s) => s.status === 'done' && (!s.skipped || (run.renderBy === 'me' && isRender(s)))); const asks = (s) => s.gate === 'approval' && !(run.autoApprove && !(run.keepGates || []).includes(s.id));
    const row = (s) => ({ stageId: s.id, name: nameOf(s), step: stepOf(run, s.id), agent: agentTitle(agentName(run, s)), usualMinutes: t[s.id]?.min ?? null, asksYou: asks(s), spendsCredits: spends(run, s) });
    const all = [...(first ? [first] : []), ...again]; const busy = [first, ...after].filter(Boolean).find((s) => s.status === 'running');
    const time = longest(all, (s) => t[s.id]?.min ?? null);
    const credits = all.some((s) => spends(run, s));
    return {
      supported: true, first: first ? row(first) : null, again: again.map(row), later: after.filter((s) => s.status !== 'done').map((s) => ({ stageId: s.id, name: nameOf(s), step: stepOf(run, s.id) })),
      minutes: all.length ? Math.round(time.min) || null : 0, minutesUnknown: time.unknown, spendsCredits: credits, blocked: busy ? `The ${nameOf(busy)} step is running and uses this. Stop it first, or wait for it to finish.` : null,
      text: !again.length ? (first ? `Only the ${nameOf(first)} step runs.` : 'Nothing has to run again.') : `${first ? `The ${nameOf(first)} step runs, then ` : ''}${again.map(nameOf).join(', ')} ${again.length > 1 ? 'are' : 'is'} made again if ${again.length > 1 ? 'their' : 'its'} input really changed.`,
      note: note || null,
    };
  }
  impact(id, { action = 'stage', stage, scene, comment, target, tracks, line } = {}) {
    const { p, run, dir } = this.open(id); const byHand = (s, files, note) => this.describe(run, { changed: { [s.id]: files }, note });
    const byAgent = (s, note) => this.describe(run, { first: s, changed: { [s.id]: null }, note });
    const script = () => this.scriptStage(run, dir);
    switch (action) {
      case 'line': case 'hook': { const s = script(); return s ? byHand(s, ['beats.json', 'script.md']) : no('There is no script to change yet.'); }
      case 'rewrite': { const s = script(); return s ? this.agentOnly(run, s) || byAgent(s, 'Only this line should change. The page shows every line that did.') : no('There is no script to change yet.'); }
      case 'redraw': { const { list } = this.content.sceneRows(run, dir); const s = this.content.drawer(run, list.find((x) => x.id === scene) || list[0]); return s ? byAgent(s) : no('No agent draws the scenes in this workflow.'); }
      case 'fix': { const c = this.store.state(p.id).comments.find((x) => x.id === comment); const to = this.target(run, dir, { on: c?.on || 'video', scene: scene || c?.scene, target }); return to.reason ? no(to.reason) : { ...byAgent(to.s), item: to.item || null }; }
      case 'volume': { const v = this.content.volumeInfo(run, dir); if (!v.supported) return v; const { mix } = this.content.mixParts(run, dir); const cues = findFile(dir, run, 'cues.json', { step: 'audio' });
        const out = byHand(mix.s, null, 'The new mix is made on this computer in a few seconds, for free.');
        if (String(tracks || '').includes('effects') && cues) { const more = this.describe(run, { changed: { [mix.s.id]: null, [cues.s.id]: ['cues.json'] }, note: out.note }); return more; } return out; }
      case 'take': { const s = findFile(dir, run, ['vo.wav', 'vo.mp3'], { step: 'audio' })?.s; return s ? byHand(s, ['vo.wav', 'vo.mp3', 'words.json'], 'Your saved recordings are joined on this computer, for free.') : no('There is no voice yet.'); }
      case 'record': { const r = this.content.recordInfo(run); return r.supported ? byAgent(this.stageOf(run, r.stageId), r.spends) : r; }
      case 'cover': { const { s } = this.content.covers(run, dir); return s ? byHand(s, ['cover.jpg']) : no('There is no cover yet.'); }
      case 'caption': { const f = findFile(dir, run, ['caption.md', 'zoho.json'], { step: 'deliver' }); return f ? byHand(f.s, ['caption.md', 'zoho.json']) : no('The caption is not written yet.'); }
      case 'version': { const s = this.stageOf(run, stage); return byHand(s, null); }
      case 'update': { const s = run.stages.filter((x) => x.stale); return s.length ? this.describe(run, { first: s[0], changed: Object.fromEntries(s.map((x) => [x.id, null])), note: line }) : no('Everything is up to date.'); }
      default: return byAgent(this.stageOf(run, stage));
    }
  }
  agentOnly(run, s) { const d = defOf(run, s); return d?.tool && !s.toolFallback ? no(`The ${nameOf(s)} step is a script, not an agent, so it can not follow a note.`) : null; }
  scriptStage(run, dir) { const f = this.content.scriptFiles(run, dir); return (f.beats || f.md)?.s || null; }

  // ---------- a change by hand: a new version, then mark what is out of date ----------
  still(run, s) {
    if (s.status !== 'done') fail(409, s.status === 'running' ? `The ${nameOf(s)} step is running. Wait for it, or stop it first.` : `The ${nameOf(s)} step is not finished yet.`);
    const busy = history.dependents(run, s.id).find((x) => x.status === 'running');
    if (busy) fail(409, `The ${nameOf(busy)} step is running and uses this. Stop it first, or wait for it to finish.`);
  }
  /** Save what is in the step's folder now as its next version. fresh: it was made from today's inputs. */
  saveVersion(run, s, { summary, group, fresh }) {
    const dir = this.runner.runDir(run.id); const cur = history.currentVersion(this.runner, run, s); const at = path.join(dir, s.folder);
    if (cur && cur.tree === versions.treeHash(at)) return null;
    const made = fresh ? stageInputs(run, s, dir) : { key: cur?.key || null, parts: cur?.parts };
    const itemVersions = Object.fromEntries(Object.entries(s.vers?.items || {}).map(([k, x]) => [k, x.current]));
    const { notes, itemNotes, items, itemOrder, sessionId, provider, model, usage, attemptAt, startedAt, finishedAt, warnings } = s;
    const m = versions.capture(dir, at, s.id, null, { notes, itemNotes, items, itemOrder, itemVersions, sessionId, provider, connection: s.connection, model, usage, attemptAt, startedAt, finishedAt, warnings, costUsd: 0, by: 'you', summary, group, key: made.key, parts: made.parts });
    const v = history.pointer(s); v.count = m.v; if (v.current) v.undo = [...v.undo, v.current].slice(-100); v.current = m.v; v.redo = [];
    if (fresh) { s.inputKey = made.key; s.inputParts = made.parts; delete s.stale; }
    return m;
  }
  /** Mark, settle, save. Runs the out-of-date steps when the user asked for that in the same click. */
  async after(run, s, text, { update, extra } = {}) {
    const stale = history.markStale(this.runner, run).filter((x) => x !== s.id);
    this.runner.log(run, { stage: s.id, kind: 'info', text: `${text}${stale.length ? ` Out of date now: ${stale.join(', ')}.` : ''}` });
    this.runner.settle(run); this.runner.save(run); if (run.status === 'running') this.runner.tick(run);
    let updating = false;
    if (update && stale.length) { await this.gate({ run }); this.runner.update(run.id); updating = true; }
    return { ok: true, supported: true, stageId: s.id, version: s.vers?.current || null, stale: stale.map((id) => ({ stageId: id, name: nameOf(this.stageOf(run, id)), step: stepOf(run, id) })), updating, ...extra };
  }
  async byHand(run, s, write, { summary, update, extra }) {
    this.still(run, s); history.saveAllEdits(this.runner, run);
    await write(path.join(this.runner.runDir(run.id), s.folder));
    if (!this.saveVersion(run, s, { summary })) fail(400, 'Nothing changed.');
    return this.after(run, s, `${summary}.`, { update, extra });
  }
  /** A note to one agent step, which runs again. */
  async again(p, run, s, note, { item, items, goOn } = {}) {
    await this.gate({ run, stage: s.id }); delete run.autoFix;
    this.runner.retry(run.id, s.id, note, { item, items, goOn });
    return { ok: true, supported: true, stageId: s.id, item: item ?? null, running: true };
  }

  // ---------- script ----------
  async editLine(id, line, { text, onScreen, update } = {}) {
    const { run, dir } = this.open(id); const s = this.scriptStage(run, dir); if (!s) return no('There is no script to change yet.');
    if (text !== undefined && !String(text).trim()) fail(400, 'A line needs some words.');
    if (text === undefined && onScreen === undefined) fail(400, 'Say what to change.');
    const was = this.content.lines(run, dir).find((x) => x.id === line); if (was && (text === undefined || String(text).trim() === was.text) && (onScreen === undefined || String(onScreen).trim() === was.onScreen)) fail(400, 'Nothing changed.');
    const f = this.content.scriptFiles(run, dir); const extra = {}; let got;
    return this.byHand(run, s, () => {
      const beats = f.beats ? readJson(f.beats.file) : null; const md = f.md ? readText(f.md.file) : '';
      got = texts.changeLine(beats, md, line, { text, onScreen }); if (!got) fail(404, `There is no line "${line}".`);
      if (f.beats && got.beats) writeText(f.beats.file, `${JSON.stringify(got.beats, null, 2)}\n`);
      if (f.md && got.md !== md) writeText(f.md.file, got.md);
      Object.assign(extra, { changed: got.where, warning: f.md && !got.where.includes('script.md') ? 'The script table did not have this exact line, so only the timed script was changed. The next steps use the timed script.' : null });
    }, { summary: `You changed line ${line}`, update, extra });
  }
  async pickHook(id, { hook, text, mode = 'swap', update } = {}) {
    const { p, run, dir } = this.open(id); const c = await this.content.script(p, run, dir);
    const h = text ? { text: String(text).trim(), onScreen: '', kind: 'your own' } : c.hooks.find((x) => x.id === String(hook)); if (!h) fail(404, 'That hook is not in the list.');
    if (c.lines.length && mode === 'swap') {
      const out = await this.editLine(id, c.lines[0].id, { text: h.text, ...(h.onScreen ? { onScreen: h.onScreen } : {}), update });
      if (out.supported) this.store.keep(p.id, (s) => { s.hook = { text: h.text, at: now() }; });
      return { ...out, mode: 'swap', note: 'The first line changed. The lines after it stay as they are; ask for a rewrite if they should follow the new hook.' };
    }
    this.store.keep(p.id, (s) => { s.hook = { text: h.text, at: now() }; });
    const note = `the user picked this hook: ${quote(h.text)}${h.onScreen ? ` (on screen: ${quote(h.onScreen)})` : ''}. Open the script with it, word for word.`;
    if (c.lines.length) { const s = this.scriptStage(run, dir); return this.agentOnly(run, s) || { ...await this.again(p, run, s, `${note} Change only what the new opening needs; keep the other lines.`), mode: 'rewrite' }; }
    const next = stagesIn(run, 'script').find((s) => s.status !== 'done' && filesOf(defOf(run, s)).some((f) => /^(beats\.json|script\.md)$/.test(f)));
    if (!next) return { ok: true, supported: true, mode: 'saved', note: 'Your pick is saved. This workflow does not write a script after the hooks.' };
    if (next.status === 'running') fail(409, 'The script is being written right now. Pick the hook when it is done.');
    if (isAsking(next)) return this.answer(id, { stageId: next.id, text: note });
    next.notes = [...(next.notes || []).filter((n) => !/^the user picked this hook: /.test(n)), note]; this.runner.save(run);
    return { ok: true, supported: true, mode: 'note', stageId: next.id, note: 'The script will open with this hook.' };
  }
  async rewriteLine(id, line, { note } = {}) {
    const { p, run, dir } = this.open(id); const s = this.scriptStage(run, dir); if (!s) return no('There is no script to change yet.');
    const cannot = this.agentOnly(run, s); if (cannot) return cannot;
    const l = this.content.lines(run, dir).find((x) => x.id === line); if (!l) fail(404, `There is no line "${line}".`);
    const out = await this.again(p, run, s, `Rewrite only line ${line} (now: ${quote(l.text)}).${note ? ` the user says: ${quote(note)}.` : ' Say the same thing in a stronger way.'} Keep every other line, its id, its words and its on-screen text exactly as they are, in beats.json and in script.md. Do not redo the research or the hooks.`);
    this.store.keep(p.id, (x) => { x.rewriting = { line, at: now() }; });
    return { ...out, line };
  }

  // ---------- storyboard ----------
  lock(id, scene, on) {
    const { p, run, dir } = this.open(id); const row = this.content.sceneRows(run, dir).list.find((x) => x.id === scene); if (!row) fail(404, `There is no scene "${scene}".`);
    this.store.keep(p.id, (s) => { s.locks ||= {}; if (on) s.locks[scene] = { at: now(), print: row.print }; else delete s.locks[scene]; });
    return { ok: true, supported: true, scene, locked: !!on };
  }
  lockNote(p) { const l = Object.keys(this.store.state(p.id).locks); return l.length ? ` These scenes are locked by the user, do not change anything about them or their pictures: ${l.join(', ')}.` : ''; }
  async redraw(id, scene, { note } = {}) {
    const { p, run, dir } = this.open(id); const row = this.content.sceneRows(run, dir).list.find((x) => x.id === scene); if (!row) fail(404, `There is no scene "${scene}".`);
    if (this.store.state(p.id).locks[scene]) fail(409, 'This scene is locked. Unlock it first.');
    const s = this.content.drawer(run, row); if (!s) return no('No agent draws the scenes in this workflow.');
    const out = await this.again(p, run, s, `Redraw only scene ${scene}${row.title ? ` (${quote(row.title)})` : ''}.${note ? ` the user says: ${quote(note)}.` : ' Try a clearly different picture for the same words.'} Keep every other scene, its id, its times and its picture exactly as they are.${this.lockNote(p)}`);
    this.store.keep(p.id, (x) => { x.redrawing = { scene, at: now() }; });
    return { ...out, scene };
  }

  // ---------- comments ----------
  async comment(id, { on = 'video', scene, t, x, y, text, fix, target } = {}) {
    const { p, run, dir } = this.open(id); const words = String(text || '').trim(); if (!words) fail(400, 'Write the comment first.');
    if (!['video', 'scene'].includes(on)) fail(400, 'A comment is on the video or on a scene.');
    const part = (v) => (v == null || v === '' ? null : Math.min(1, Math.max(0, Number(v) || 0))); const time = t == null || t === '' ? null : Math.max(0, Number(t) || 0);
    let at = scene || null;
    if (on === 'video' && !at && time != null) { const v = await this.content.video(p, run, dir); at = v.scenes.find((s) => time >= (s.start ?? 0) && time < (s.end ?? Infinity))?.id || null; }
    if (on === 'scene' && !this.content.sceneRows(run, dir).list.some((s) => s.id === at)) fail(404, 'Pick a scene for this comment.');
    const c = { id: rid(8), on, scene: at, t: time, x: part(x), y: part(y), text: words.slice(0, 2000), at: now(), status: 'open', sentTo: null };
    this.store.keep(p.id, (s) => { s.comments.push(c); });
    const sent = fix ? await this.fix(id, { ids: [c.id], target }) : null;
    return { ok: true, supported: sent ? sent.supported : true, reason: sent?.reason, comment: this.content.comments(p, run).find((k) => k.id === c.id), sent };
  }
  changeComment(id, cid, { text, status }) {
    const p = this.store.needRun(id); let got;
    this.store.keep(p.id, (s) => { got = s.comments.find((c) => c.id === cid); if (!got) fail(404, 'Comment not found.'); if (text) got.text = String(text).trim().slice(0, 2000); if (['open', 'resolved'].includes(status)) got.status = status; });
    return this.content.comments(p, p.run).find((c) => c.id === cid);
  }
  dropComment(id, cid) { const p = this.store.find(id); this.store.keep(p.id, (s) => { const n = s.comments.length; s.comments = s.comments.filter((c) => c.id !== cid); if (n === s.comments.length) fail(404, 'Comment not found.'); }); return { ok: true }; }

  /** Which step fixes this: the agent of that one scene, else the agent that builds the video, else the one that designs the scenes. */
  target(run, dir, { on, scene, target }) {
    const can = (s) => s && !(defOf(run, s)?.tool && !s.toolFallback);
    if (target) { const s = run.stages.find((x) => x.id === target); if (!s) return { reason: `No step called "${target}" in this project.` }; if (!can(s)) return { reason: `The ${nameOf(s)} step is a script, not an agent, so it can not follow a comment.` }; const item = s.itemOrder?.includes(scene) ? scene : null; return defOf(run, s)?.forEach && !item ? { reason: `The ${nameOf(s)} step works on single scenes. Pick one of: ${(s.itemOrder || []).join(', ')}.` } : { s, item }; }
    const rows = this.content.sceneRows(run, dir).list; const row = rows.find((x) => x.id === scene) || null;
    if (on === 'scene') { const s = this.content.drawer(run, row || rows[0]); return s ? { s } : { reason: 'No agent draws the scenes in this workflow.' }; }
    const one = scene && run.stages.find((s) => s.itemOrder?.includes(scene) && can(s)); if (one) return { s: one, item: scene };
    const build = findFile(dir, run, 'index.html', { step: 'video' })?.s; if (can(build)) return { s: build };
    const s = this.content.drawer(run, row || rows[0]); return s ? { s } : { reason: 'This workflow has no agent that can change the video. Open it in the editor instead.' };
  }
  /** Send comments to the steps that can fix them. Comments for the same step go together, so it runs once. */
  async fix(id, { ids, target } = {}) {
    const { p, run, dir } = this.open(id); const open = this.store.state(p.id).comments.filter((c) => (ids?.length ? ids.includes(c.id) : c.status === 'open')); if (!open.length) fail(400, 'There is no open comment.');
    const groups = new Map(); const left = [];
    for (const c of open) { const to = this.target(run, dir, { on: c.on, scene: c.scene, target }); if (to.reason) { left.push({ id: c.id, reason: to.reason }); continue; } const g = groups.get(to.s.id) || { s: to.s, list: [] }; g.list.push({ c, item: to.item }); groups.set(to.s.id, g); }
    if (!groups.size) return no(left[0].reason, { left });
    const say = (c) => `- ${c.scene ? `Scene ${c.scene}` : 'Whole video'}${c.t != null ? `, at ${Math.round(c.t * 10) / 10} s` : ''}${c.x != null && c.y != null ? `, ${Math.round(c.x * 100)}% from the left and ${Math.round(c.y * 100)}% from the top` : ''}: ${quote(c.text)}`;
    const order = run.stages.filter((s) => groups.has(s.id)).map((s) => groups.get(s.id));
    const busy = order.flatMap((g) => [g.s, ...history.dependents(run, g.s.id)]).find((s) => s.status === 'running'); if (busy) fail(409, `The ${nameOf(busy)} step is running. Send the comments when it is done.`);
    for (const g of order) await this.gate({ run, stage: g.s.id }); delete run.autoFix; const done = []; let first = null;
    const noteFor = (list) => `the user commented on the video. Fix only this, keep everything else exactly as it is:\n${list.map(({ c }) => say(c)).join('\n')}${this.lockNote(p)}`;
    for (const [i, g] of order.entries()) {
      const items = [...new Set(g.list.map((x) => x.item).filter(Boolean))]; const rest = order.slice(i + 1);
      if (first && history.dependents(run, first.id).some((s) => s.id === g.s.id)) { done.push(g); continue; } // it already has its note and runs after the first one
      for (const r of rest) if (history.dependents(run, g.s.id).some((s) => s.id === r.s.id)) this.addNote(r.s, noteFor(r.list), r.list.map((x) => x.item).filter(Boolean));
      if (items.length) this.runner.retry(run.id, g.s.id, `${noteFor(g.list)}${items.length > 1 ? '\nYou work on one scene. Follow only the lines about your scene.' : ''}`, { items });
      else this.runner.retry(run.id, g.s.id, noteFor(g.list));
      first ||= g.s; done.push(g);
    }
    const at = now(); this.store.keep(p.id, (s) => { for (const g of done) for (const { c, item } of g.list) { const k = s.comments.find((x) => x.id === c.id); k.status = 'sent'; k.sentTo = { stageId: g.s.id, item: item || null, name: nameOf(g.s), at }; } });
    return { ok: true, supported: true, sent: done.map((g) => ({ stageId: g.s.id, name: nameOf(g.s), items: g.list.map((x) => x.item).filter(Boolean), comments: g.list.map((x) => x.c.id) })), left, running: true };
  }
  addNote(s, note, items = []) { if (items.length) { s.itemNotes ||= {}; for (const k of items) s.itemNotes[k] = [...(s.itemNotes[k] || []), note]; } else s.notes = [...(s.notes || []), note]; }

  // ---------- audio ----------
  async setVolume(id, { voice, music, effects, update } = {}) {
    const { run, dir } = this.open(id); const info = this.content.volumeInfo(run, dir); if (!info.supported) return info;
    const want = Object.fromEntries(Object.entries({ voice, music, effects }).filter(([, v]) => v !== undefined && v !== null && v !== ''));
    if (!Object.keys(want).length) fail(400, 'Say which volume to change.');
    for (const [k, v] of Object.entries(want)) { if (!info.tracks.includes(k)) return no(`This mix has no separate ${k} track.`); if (!Number.isFinite(Number(v)) || Number(v) < info.minDb || Number(v) > info.maxDb) fail(400, `The volume of the ${k} goes from ${info.minDb} to +${info.maxDb} dB.`); }
    const { mix, stems } = this.content.mixParts(run, dir); const s = mix.s; this.still(run, s); history.saveAllEdits(this.runner, run);
    const old = volumesOf(mix.file); const db = Object.fromEntries(info.tracks.map((k) => [k, Math.round(Number(want[k] ?? old.db[k] ?? 0) * 10) / 10]));
    if (info.tracks.every((k) => db[k] === (old.db[k] || 0))) fail(400, 'Nothing changed.');
    // Always from the tracks as the mix step made them, so changing a volume ten times loses no quality.
    const base = old.base || s.vers?.current; const m = versions.read(dir, s.id, base); const at = path.join(dir, s.folder);
    const loudFile = path.join(at, 'loudness.json'); const loud = readJson(loudFile) || {}; const target = { lufs: Number(loud.target_lufs ?? loud.target?.lufs ?? -14), true_peak: Number(loud.target?.true_peak ?? -1.5) };
    const got = await media.remix({ dir: at, mix: mix.rel, target, tracks: info.tracks.map((k) => ({ from: versions.storedFile(dir, m, stems[k].rel), to: stems[k].file, db: db[k] })) });
    const near = Math.abs(got.lufs - target.lufs) <= 1;
    writeJson(loudFile, { ...loud, lufs: got.lufs, true_peak: got.true_peak, lra: got.lra, duration_s: got.duration_s, ...Object.fromEntries(['lufs_ok', 'within_target', 'within_tolerance'].filter((k) => k in loud).map((k) => [k, near])) });
    writeJson(path.join(at, 'volumes.json'), { db, base, print: versions.hashFile(mix.file) });
    // The video uses each effect as its own sound, at the volume in cues.json: change it there too.
    const group = rid(8); const step = (db.effects || 0) - (old.db.effects || 0); const cues = findFile(dir, run, 'cues.json', { step: 'audio' }); let warning = null;
    if (step && cues && cues.s.status === 'done') {
      const d = readJson(cues.file); const list = Array.isArray(d) ? d : d?.cues || [];
      for (const c of list) c.gain_db = Math.round(((Number.isFinite(Number(c.gain_db)) ? Number(c.gain_db) : -20) + step) * 10) / 10;
      writeText(cues.file, `${JSON.stringify(d, null, 2)}\n`); this.saveVersion(run, cues.s, { summary: `You set the effects to ${db.effects} dB`, group });
    } else if (step) warning = 'The effects changed in the mix. The list of effects was not found, so the video keeps its own effect volumes.';
    this.saveVersion(run, s, { summary: `Volumes: ${info.tracks.map((k) => `${k} ${db[k] > 0 ? '+' : ''}${db[k]} dB`).join(', ')}`, group, fresh: true });
    return this.after(run, s, 'You changed the volumes.', { update, extra: { volumes: db, loudness: { lufs: got.lufs, truePeak: got.true_peak, target: target.lufs, ok: near }, warning } });
  }
  takeOf(run, dir, line, v) {
    const f = findFile(dir, run, ['vo.wav', 'vo.mp3'], { step: 'audio' }); const w = findFile(dir, run, 'words.json', { step: 'audio' }); if (!f || !w) fail(404, 'There is no voice yet.');
    if (!v) { const words = readJson(w.file); return { s: f.s, file: f.file, words, span: lineSpans(words)[line] || fail(404, `There is no recording of line "${line}".`) }; }
    const m = versions.read(dir, f.s.id, v); const words = readJson(versions.storedFile(dir, m, 'words.json'));
    return { s: f.s, file: versions.storedFile(dir, m, f.rel), words, span: lineSpans(words)[line] || fail(404, `Version ${v} has no line "${line}".`) };
  }
  takeFile(id, line, v) { const { run, dir } = this.open(id); const t = this.takeOf(run, dir, line, v); return media.clip(t.file, Math.max(0, t.span.start - 0.05), t.span.end + 0.08); }
  async pickTake(id, line, { version, update } = {}) {
    const { run, dir } = this.open(id); const cur = this.takeOf(run, dir, line); if (!version) fail(400, 'Say which recording to use.'); const take = this.takeOf(run, dir, line, version);
    const order = (w) => (Array.isArray(w) ? w : w.words); const edges = (w, span) => { const l = order(w); const before = l.filter((x) => String(x.beat) !== line && x.end <= span.start + 0.001).at(-1); const after = l.find((x) => String(x.beat) !== line && x.start >= span.end - 0.001); return { before, after }; };
    const total = (await media.probe(cur.file))?.duration; const takeTotal = (await media.probe(take.file))?.duration || take.span.end; const e = edges(cur.words, cur.span); const k = edges(take.words, take.span);
    // Cut in the silence around the line, at most 0.12 s away from its first and last word.
    const from = e.before ? Math.max(cur.span.start - 0.12, (e.before.end + cur.span.start) / 2) : 0; const to = e.after ? Math.min(cur.span.end + 0.12, (cur.span.end + e.after.start) / 2) : total;
    const tFrom = k.before ? Math.max(take.span.start - 0.12, (k.before.end + take.span.start) / 2) : Math.max(0, take.span.start - (e.before ? 0.12 : take.span.start)); const tTo = k.after ? Math.min(take.span.end + 0.12, (take.span.end + k.after.start) / 2) : Math.min(takeTotal, take.span.end + (e.after ? 0.12 : 1));
    const shift = (tTo - tFrom) - (to - from); const r3 = (x) => Math.round(x * 1000) / 1000; const l = order(cur.words); const at = l.findIndex((x) => String(x.beat) === line);
    const mine = order(take.words).filter((x) => String(x.beat) === line).map((x) => ({ ...x, start: r3(x.start - tFrom + from), end: r3(x.end - tFrom + from) }));
    const words = [...l.slice(0, at).filter((x) => String(x.beat) !== line), ...mine, ...l.slice(at).filter((x) => String(x.beat) !== line).map((x) => ({ ...x, start: r3(x.start + shift), end: r3(x.end + shift) }))];
    return this.byHand(run, cur.s, async (folder) => {
      const wav = path.join(folder, 'vo.wav'); const mp3 = path.join(folder, 'vo.mp3'); const main = fs.existsSync(wav) ? wav : mp3;
      const out = path.join(folder, `.take-${rid(4)}.wav`);
      try { await media.splice({ base: main, from, to, take: take.file, takeFrom: tFrom, takeTo: tTo, out }); if (main === mp3 || fs.existsSync(mp3)) await media.toMp3(out, mp3); if (main === wav) fs.renameSync(out, wav); } finally { fs.rmSync(out, { force: true }); }
      writeText(path.join(folder, 'words.json'), JSON.stringify(Array.isArray(cur.words) ? words : { ...cur.words, words }));
    }, { summary: `Line ${line} uses the recording of version ${version}`, update, extra: { line, shift: r3(shift) } });
  }
  async recordLine(id, line, { note, confirm } = {}) {
    const { p, run, dir } = this.open(id); const info = this.content.recordInfo(run); if (!info.supported) return info;
    const l = this.content.lines(run, dir).find((x) => x.id === line); if (!l) fail(404, `There is no line "${line}".`);
    if (!confirm) fail(409, info.spends, { needsConfirm: true, spends: info.spends });
    return { ...await this.again(p, run, this.stageOf(run, info.stageId), `Record only line ${line} again: ${quote(l.text)}.${note ? ` the user says: ${quote(note)}.` : ''} Make one new take of this line and join it with the takes you already have of the other lines; do not record any other line again. Then write vo.wav, vo.mp3 and words.json again.`), line };
  }

  // ---------- deliver ----------
  async pickCover(id, { cover, update } = {}) {
    const { p, run, dir } = this.open(id); const { s, list } = this.content.covers(run, dir); const c = list.find((x) => x.id === cover); if (!c) fail(404, 'That cover is not in the list.');
    const save = (folder) => this.store.keep(p.id, (x) => { x.cover = { id: c.id, print: versions.hashFile(path.join(folder, 'cover.jpg')) }; });
    const folder = path.join(dir, s.folder);
    try {
      return await this.byHand(run, s, async (at) => { const tmp = path.join(at, `.cover-${rid(4)}.jpg`); try { if (/\.jpe?g$/i.test(c.path)) fs.copyFileSync(path.join(at, c.path), tmp); else await media.toJpg(path.join(at, c.path), tmp); fs.renameSync(tmp, path.join(at, 'cover.jpg')); } finally { fs.rmSync(tmp, { force: true }); } save(at); }, { summary: `You picked the cover ${quote(c.name)}`, update, extra: { cover: c.id } });
    } catch (e) { if (e.message !== 'Nothing changed.') throw e; save(folder); return { ok: true, supported: true, stageId: s.id, cover: c.id, version: s.vers?.current || null, stale: [], updating: false }; }
  }
  async editCaption(id, { text, hashtags } = {}) {
    const { run, dir } = this.open(id); const md = findFile(dir, run, 'caption.md', { step: 'deliver' }); const z = findFile(dir, run, 'zoho.json', { step: 'deliver' }); const s = (md || z)?.s; if (!s) return no('The caption is not written yet.');
    if (text !== undefined && !String(text).trim()) fail(400, 'The caption is empty.');
    const tags = hashtags === undefined ? undefined : Array.isArray(hashtags) ? hashtags : String(hashtags).split(/[\s,]+/).filter(Boolean); let got;
    const out = await this.byHand(run, s, () => { const zoho = z && z.s === s ? readJson(z.file) : null; got = texts.changeCaption(md ? readText(md.file) : null, zoho, { text, hashtags: tags }); if (md) writeText(md.file, got.md); if (zoho && got.zoho) writeText(z.file, `${JSON.stringify(got.zoho, null, 1)}\n`); }, { summary: 'You changed the caption' });
    return { ...out, caption: got.caption };
  }

  // ---------- approve, answer, talk ----------
  async approve(id, { step, stageId, ok = true, note, target, confirm, seal } = {}) {
    const { p, run } = this.open(id); const s = stageId ? this.stageOf(run, stageId) : run.stages.find((x) => x.status === 'waiting_approval' && (!step || gateStep(run, x) === step));
    if (!s || s.status !== 'waiting_approval') fail(400, 'Nothing here is waiting for your approval.');
    const g = s.gateInfo || gateInfo(run, s);
    if (ok && seal && seal !== sealOf(run, s)) fail(409, 'This changed after you looked at it. Look at it again, then approve.');
    if (ok && g.spend && !confirm) fail(409, g.spend, { needsConfirm: true, spends: g.spend });
    if (!ok && !String(note || '').trim()) fail(400, 'Say what should change.');
    await this.gate({ run, stage: ok ? s.id : this.runner.changeTarget(run, s, target) }); if (!ok) await this.halt(run, s, target);
    if (ok && p.chat?.pendingFiles) p.chat.pendingFiles = p.chat.pendingFiles.filter((x) => x.step !== gateStep(run, s));
    if (p.chat) this.chats.decide(p.chat.id, { stageId: s.id, ok, note, target }); else if (ok) this.runner.approve(run.id, s.id, note); else this.runner.requestChanges(run.id, s.id, note, target);
    return { ok: true, supported: true, stageId: s.id, approved: !!ok };
  }
  async answer(id, { stageId, text, quiet } = {}) {
    const p = this.store.find(id); const t = String(text || '').trim(); if (!t) fail(400, 'Write an answer first.');
    if (!p.run) { await this.gate({ chat: true }); this.chats.send(p.chat.id, { text: t }); return { ok: true, supported: true, stageId: null }; }
    const s = stageId ? this.stageOf(p.run, stageId) : p.run.stages.find(isAsking); if (!s || !isAsking(s)) fail(400, 'Nothing here is waiting for an answer.');
    await this.gate({ run: p.run, stage: s.id });
    if (p.chat) { if (!quiet) this.say(p.chat, stepOf(p.run, s.id), t); this.chats.answerStage(p.chat, p.run, s, t); } else this.runner.answer(p.run.id, s.id, t);
    return { ok: true, supported: true, stageId: s.id };
  }
  /** Steps that work from what the user wants changed are stopped first: what they make would be thrown away. */
  async halt(run, gate, target) { await this.runner.interrupt(run.id, this.runner.changeTarget(run, gate, target)); }
  say(chat, step, text, attachments = []) { chat.messages.push({ id: rid(8), role: 'user', t: now(), text, attachments, links: [], step }); this.chats.save(chat); }

  /** A message on a step's page. "change" (the default) goes straight to the agent of this step; "ask" is answered by the Studio's chat. */
  async message(id, step, { text, attachments: sent = [], mode = 'change', stageId, target, answerFor, on, quiet } = {}) {
    const p = this.store.find(id); const t = String(text || '').trim(); if (!t && !sent.length) fail(400, 'Write something first.');
    let attachments = p.chat ? sent.map((a) => { const x = given.check(this.chats.filesDir(p.chat.id), a); return { name: path.basename(x.file), path: a.path, kind: x.kind, size: x.size, ...(a.textPath ? { textPath: a.textPath } : {}) }; }) : [];
    if (!STEP_IDS.includes(step)) fail(404, `There is no step called "${step}".`);
    // A file without words says nothing about what to do with it. It starts nothing: the Studio asks first, and the next message takes the file along.
    if (!t && p.run) {
      if (!p.chat) fail(400, 'Write what should change.');
      const what = attachments.length > 1 ? 'these files' : { image: 'this image', video: 'this video', audio: 'this sound' }[attachments[0].kind] || 'this file';
      p.chat.pendingFiles = [...(p.chat.pendingFiles || []), ...attachments.map((a) => ({ step, a }))]; const seen = STEP_IDS.includes(on) ? on : step; this.say(p.chat, seen, '', attachments);
      p.chat.messages.push({ id: rid(8), role: 'assistant', t: now(), step: seen, text: `What should I change with ${what}?` }); this.chats.save(p.chat);
      return { ok: true, supported: true, went: 'asked' };
    }
    if (!p.run || mode === 'ask') {
      if (!p.chat) return no('This project was started without a chat, so the Studio can not answer questions about it. You can still send a change to this step.');
      await this.gate({ chat: true }); this.chats.send(p.chat.id, { text: t, attachments, step, ask: !!p.run });
      return { ok: true, supported: true, went: 'chat' };
    }
    const { run } = p; const dir = this.runner.runDir(run.id);
    const before = (p.chat?.pendingFiles || []).map((x) => x.a); // also when the words then name another step
    const files = p.chat ? given.share(dir, this.chats.filesDir(p.chat.id), [...before, ...attachments]) : []; if (p.chat) delete p.chat.pendingFiles;
    const words = given.words(t, files);
    const tell = () => { if (quiet) { if (p.chat) this.chats.save(p.chat); } else if (p.chat) this.say(p.chat, step, t, attachments); else this.store.keep(p.id, (s) => { s.thread = [...s.thread, { id: rid(8), step, t: now(), text: t }].slice(-200); }); };
    const asking = stagesIn(run, step).find((x) => isAsking(x) && (!answerFor || x.id === answerFor)); if (asking) { await this.gate({ run, stage: asking.id }); tell(); if (p.chat) this.chats.answerStage(p.chat, run, asking, words); else this.runner.answer(run.id, asking.id, words); return { ok: true, supported: true, went: 'answer', stageId: asking.id }; }
    const gate = run.stages.find((x) => x.status === 'waiting_approval' && gateStep(run, x) === step && (!answerFor || x.id === answerFor)); if (answerFor && !gate) fail(409, 'That was answered already. Look at what waits now.');
    if (gate && !stageId) { const goes = this.runner.changeTarget(run, gate, target); await this.gate({ run, stage: goes }); await this.halt(run, gate, goes); tell(); this.runner.requestChanges(run.id, gate.id, words, goes); return { ok: true, supported: true, went: 'changes', stageId: goes }; }
    const s = stageId ? this.stageOf(run, stageId) : mainStage(dir, run, step); if (!s) return no(`This workflow has no ${step} step.`);
    if (['pending', 'blocked', 'waiting_approval'].includes(s.status)) { tell(); s.notes = [...(s.notes || []), words]; this.runner.save(run); return { ok: true, supported: true, went: 'note', stageId: s.id }; }
    const cannot = this.agentOnly(run, s); if (cannot) return cannot;
    if (defOf(run, s)?.forEach) return no(`The ${nameOf(s)} step works on single scenes. Put a comment on the scene instead.`);
    await this.gate({ run, stage: s.id }); tell(); await this.runner.interrupt(run.id, s.id);
    return { ...await this.again(p, run, s, `the user asked for changes: ${quote(words)}. Change what the user asked for; keep what the user did not mention.${step === 'storyboard' ? this.lockNote(p) : ''}`), went: 'step' };
  }

  // ---------- versions ----------
  versions(id, step, { stage, item } = {}) { const { run, dir } = this.open(id); const s = stage ? this.stageOf(run, stage) : mainStage(dir, run, step); return s ? this.content.versionList(run, s, item || undefined) : { stageId: null, current: null, canUndo: false, canRedo: false, list: [], items: [], note: 'This workflow has no such step.' }; }
  groupOf(run, s, v) { try { return v ? versions.read(this.runner.runDir(run.id), s.id, v).group || null : null; } catch { return null; } }
  /** Undo or redo the last change of a step. Changes that were made together go back together. */
  move(id, way, { step, stage, item } = {}) {
    const { run } = this.open(id); const l = step ? stagesIn(run, step) : run.stages; const ready = (s) => (way === 'undo' ? s.vers?.undo?.length || (s.status !== 'done' && s.vers?.current) : s.vers?.redo?.length);
    const when = (s) => { try { return versions.read(this.runner.runDir(run.id), s.id, way === 'undo' ? s.vers.current : s.vers.redo.at(-1)).at; } catch { return ''; } };
    const s = stage ? this.stageOf(run, stage) : l.filter(ready).sort((a, b) => (way === 'undo' ? when(b).localeCompare(when(a)) : when(a).localeCompare(when(b))))[0];
    if (!s) fail(400, way === 'undo' ? 'There is nothing to undo here.' : 'There is nothing to redo here.');
    const group = item ? null : this.groupOf(run, s, way === 'undo' ? s.vers?.current : s.vers?.redo?.at(-1));
    const others = group ? run.stages.filter((x) => x !== s && this.groupOf(run, x, way === 'undo' ? x.vers?.current : x.vers?.redo?.at(-1)) === group) : [];
    for (const x of [...others, s]) this.runner[way](run.id, x.id, x === s ? item || undefined : undefined);
    const stale = history.markStale(this.runner, run); this.runner.save(run);
    return { ok: true, supported: true, stageId: s.id, name: nameOf(s), item: item || null, version: (item ? s.vers.items[item] : s.vers).current, also: others.map((x) => x.id), stale: stale.map((x) => ({ stageId: x, name: nameOf(this.stageOf(run, x)), step: stepOf(run, x) })) };
  }
  restore(id, { stage, version, item }) { const { run } = this.open(id); this.runner.restore(run.id, stage, version, item || undefined); return { ok: true, supported: true, stageId: stage, version: Number(version), stale: run.stages.filter((s) => s.stale).map((s) => ({ stageId: s.id, name: nameOf(s), step: stepOf(run, s.id) })) }; }
  async branch(id, { stage, version, note, item }) { const { run } = this.open(id); await this.gate({ run, stage }); this.runner.branch(run.id, stage, version, note, item || undefined); return { ok: true, supported: true, stageId: stage, running: true }; }

  /** Two versions side by side: which files changed, and for a script or storyboard, which lines or scenes. b = 'now' is what is in use. */
  compare(id, { stage, a, b = 'now', item }) {
    const { run, dir } = this.open(id); const s = this.stageOf(run, stage); const it = item || undefined;
    const read = (v) => { const p = it == null ? s.vers : s.vers?.items?.[it]; const n = v === 'now' || !v ? p?.current : v; if (!n) fail(400, 'There is only one version of this step.'); return versions.read(dir, s.id, n, it); };
    const A = read(a); const B = read(b); const url = (m, f) => `/api/projects/${encodeURIComponent(run.id)}/version-file?stage=${encodeURIComponent(s.id)}&v=${m.v}&path=${encodeURIComponent(f)}${it ? `&item=${encodeURIComponent(it)}` : ''}`;
    const noise = /(^|\/)(handoff\.json|prompt\.md)$/; const fa = new Map(A.files.map((f) => [f.path, f])); const fb = new Map(B.files.map((f) => [f.path, f]));
    const files = [...new Set([...fa.keys(), ...fb.keys()])].filter((f) => !noise.test(f)).sort().map((f) => { const x = fa.get(f); const y = fb.get(f); return { path: f, change: !x ? 'added' : !y ? 'removed' : x.hash === y.hash ? 'same' : 'changed', a: x ? { size: x.size, url: url(A, f) } : null, b: y ? { size: y.size, url: url(B, f) } : null }; });
    const body = (m, f) => { try { return fs.readFileSync(versions.storedFile(dir, m, f), 'utf8'); } catch { return null; } }; const js = (m, f) => { try { return JSON.parse(body(m, f)); } catch { return null; } };
    const pair = (x, y, show) => { const ids = [...new Set([...x, ...y].map((k) => k.id))]; return ids.map((k) => { const p = x.find((o) => o.id === k); const q = y.find((o) => o.id === k); return { id: k, a: p ? show(p) : null, b: q ? show(q) : null, same: JSON.stringify(p && show(p)) === JSON.stringify(q && show(q)) }; }); };
    const out = { stageId: s.id, name: nameOf(s), item: it ?? null, a: { v: A.v, at: A.at, by: A.by, summary: A.summary || null }, b: { v: B.v, at: B.at, by: B.by, summary: B.summary || null }, files, changed: files.filter((f) => f.change !== 'same').length };
    if (fa.has('beats.json') || fa.has('script.md')) out.lines = pair(texts.scriptLines(js(A, 'beats.json'), body(A, 'script.md')), texts.scriptLines(js(B, 'beats.json'), body(B, 'script.md')), (l) => ({ text: l.text, onScreen: l.onScreen }));
    if (fa.has('storyboard.json')) out.scenes = pair(texts.scenes(js(A, 'storyboard.json')), texts.scenes(js(B, 'storyboard.json')), (x) => ({ title: x.title, what: x.what, seconds: x.seconds, voice: x.voice }));
    if (fa.has('caption.md')) out.text = { a: body(A, 'caption.md'), b: body(B, 'caption.md') };
    return out;
  }

  // ---------- the whole project ----------
  /** Steps that were cut off or failed in the middle of something that costs credits: doing them again can cost again. A sentence, or null. */
  costsAgain(run, list) {
    const l = list.filter((s) => (s.stoppedWhileRunning || s.status === 'failed') && usesCredits(run, s)); if (!l.length) return null;
    return `The ${nameOf(l[0])} step was cut off while it could use paid credits. Going on can use credits again.`;
  }
  stop(id) { const { run } = this.open(id); if (run.status !== 'running' && !run.stages.some((s) => s.away)) fail(409, 'This project is not working right now.'); this.runner.stop(run.id); return { ok: true, supported: true, status: run.status }; }
  async go(id, { confirm } = {}) {
    const { run } = this.open(id); if (run.status === 'running') fail(409, 'This project is already working.');
    const bad = run.stages.find((s) => s.status === 'failed' && !isAsking(s)); const stopped = run.stages.some((s) => s.status === 'cancelled');
    if (!bad && !stopped) fail(400, run.stages.some((s) => s.status === 'waiting_approval' || isAsking(s)) ? 'It is waiting for you, not stopped.' : 'Nothing to continue.');
    const costs = this.costsAgain(run, bad ? [bad] : run.stages.filter((s) => s.status === 'cancelled')); if (costs && !confirm) fail(409, costs, { needsConfirm: true, spends: costs });
    await this.gate(bad ? { run, stage: bad.id } : { run }); if (bad) { delete run.autoFix; this.runner.retry(run.id, bad.id, undefined, { goOn: true }); } if (stopped && !run.stages.some((s) => s.status === 'running')) { try { this.runner.resume(run.id); } catch (e) { if (!bad) throw e; } }
    return { ok: true, supported: true, status: run.status, stageId: bad?.id || null };
  }
  async retry(id, { stage, note, item, confirm }) {
    const { p, run } = this.open(id); const s = this.stageOf(run, stage); const costs = s.status === 'failed' && this.costsAgain(run, [s]); if (costs && !confirm) fail(409, costs, { needsConfirm: true, spends: costs });
    return this.again(p, run, s, note || undefined, { item: item || undefined, goOn: !note && !item });
  }
  async update(id) { const { run } = this.open(id); await this.gate({ run }); this.runner.update(run.id); return { ok: true, supported: true, running: true }; }
  rawVersion(id, { stage, v, path: rel, item }) { const { run } = this.open(id); return this.runner.versionFile(run.id, stage, v, rel, item || undefined); }
}
