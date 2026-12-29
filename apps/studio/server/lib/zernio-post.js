// "Post this reel": the only code in the Studio that makes a post. It has one caller, the route behind the Post button
// (routes/zernio.js), which only the user's own browser can reach. The chat, the agents, automations and restarts never call it.
//
// One reel goes to one channel once. Every try is written down in the project's state before Zernio is asked, has its own
// number (externalId) and its own Idempotency-Key, and is never sent a second time by itself. When Zernio does not answer, the
// Studio looks for the post under its number instead of sending it again.
//
// A reel only goes to channels of the workspace its project is in. That is read from the project here, never from the page.
// Each record keeps the workspace it was posted from, so a project that moved later is still looked up in the right account.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { P, HttpError, readJson, writeJson } from './util.js';
import * as versions from './versions.js';
import * as settings from './settings.js';
import * as zernio from './zernio.js';
import * as media from './projects/media.js';
import * as workspaces from './workspaces.js';
import { findFile } from './projects/map.js';

const now = () => new Date().toISOString();
const MADE = path.join(P.studio, 'zernio-posts.json'); // { [postId]: { projectId, title, at } }: which posts came from this Studio
const made = () => readJson(MADE, {}) || {};
const fp = (...l) => crypto.createHash('sha256').update(l.join('\n')).digest('hex').slice(0, 32);
const COMMENTS = ['instagram', 'linkedin']; const MOVING = ['uploading', 'sending', 'posting', 'unknown', 'scheduled'];
const tag = (t) => `#${String(t).replace(/^#+/, '')}`;
const OPEN = ({ print, key, workspace, checkedAt, ref, expected, learn, checks, ...r }) => ({ id: ref, ...r }); // what the page gets of one record

export class Poster {
  constructor({ runner, store, content, delivery }) { Object.assign(this, { runner, store, content, delivery, busy: new Set() }); }
  all() { return made(); }
  tell(run) { this.runner.emit('run', run); }
  records(id) { return this.store.state(id).posts || []; }
  put(id, ref, v) { this.store.keep(id, (s) => { s.posts = (s.posts || []).map((r) => (r.ref === ref ? { ...r, ...v } : r)); }); }

  /** The finished video, or why there is none to post. */
  video(run) {
    const f = this.delivery.file(run); if (!f || !fs.existsSync(f.full)) return { reason: 'The video is not rendered yet.' };
    if (f.draft) return { reason: 'This is a quick draft render. Render the final video first.' };
    if (run.stages.find((s) => f.rel.startsWith(`${s.folder}${path.sep}`))?.status !== 'done') return { reason: 'The video step is not finished yet. You can post when it is done.' };
    return { ...f, print: versions.hashFile(f.full) };
  }
  cover(run) { const f = findFile(this.runner.runDir(run.id), run, ['cover.jpg', 'cover.png'], { step: 'deliver' }); return f?.s.status === 'done' ? f.file : null; }

  /** What the "Post this reel" panel shows. */
  async view(id) { return this.in(id, () => this.viewHere(id)); }
  in(id, fn) { return workspaces.run(workspaces.of(this.store.needRun(id).run), fn); }
  async viewHere(id) {
    const p = this.store.needRun(id); const { run } = p; const v = this.video(run); const set = settings.get().zernio; const line = this.store.line(p.id);
    const out = { connected: zernio.connected(), workspace: workspaces.view(workspaces.current()), title: line.title, busy: this.busy.has(p.id), video: { ready: !!v.print, reason: v.reason || null, seconds: null, shape: null }, settings: { defaultTime: set.defaultTime, firstComment: set.firstComment }, channels: [], posts: [], error: null };
    if (v.print) { const i = await media.probe(v.full).catch(() => null); if (i) Object.assign(out.video, { seconds: i.duration || null, shape: i.width && i.height ? (Math.abs(i.width / i.height - 9 / 16) < 0.01 ? '9:16' : i.width === i.height ? '1:1' : `${i.width}×${i.height}`) : null }); }
    const cap = (await this.content.step(p.id, 'deliver')).content.caption;
    out.caption = { text: set.captionFromScript ? cap?.text || '' : '', hashtags: set.hashtags ? (cap?.hashtags || []).slice(0, 5).map(tag) : [], firstComment: set.firstComment ? cap?.firstComment || '' : '', written: !!cap };
    if (out.connected) {
      try { await this.refresh(p, run); } catch (e) { out.error = e.message; }
      try {
        const last = this.latest(p.id);
        out.channels = (await zernio.channels()).map((c) => { const r = last.get(c.id); const live = r && r.status !== 'failed'; const same = live && r.print === v.print;
          return { id: c.id, platform: c.platform, name: c.name, handle: c.handle, kind: c.kind, limit: c.limit, canPost: c.canPost && !same, reason: c.reason, state: same ? 'done' : live ? 'older' : null, ticked: c.canPost && !live && !set.off.includes(c.id) }; });
      } catch (e) { out.error = e.message; }
    }
    const posts = this.shown(p.id); let n = {};
    for (const w of new Set(posts.map((r) => workspaces.of(r)))) Object.assign(n, await workspaces.run(w, () => (zernio.connected() ? zernio.numbersOf(posts.filter((r) => workspaces.of(r) === w && r.status === 'posted' && r.postId).map((r) => r.postId)) : {})).catch(() => ({})));
    out.posts = posts.map((r) => ({ ...OPEN(r), current: r.print === v.print, numbers: n[r.postId] || null }));
    return out;
  }
  /** The last record of each channel. One that is out counts before a later one that failed. */
  latest(id) { const m = new Map(); for (const r of this.records(id)) { const old = m.get(r.accountId); if (!old || r.status !== 'failed' || old.status === 'failed') m.set(r.accountId, r); } return m; }

  /** For the page: the last record of each channel, and a later try that failed beside the one that is out. */
  shown(id) { const l = this.records(id); return [...this.latest(id)].flatMap(([a, r]) => { const end = l.filter((x) => x.accountId === a).at(-1); return end === r ? [r] : [r, end]; }); }

  // ---------- the press on the button ----------
  /** `channels`: [{ id, content }]. `when`: 'now' or a time. `again`: channels where the user chose to post a newer version of the reel. */
  async start(id, o) { return this.in(id, () => this.startHere(id, o)); }
  async startHere(id, { channels: wanted, firstComment = '', when = 'now', timezone, again = [] } = {}) {
    const p = this.store.needRun(id); const { run } = p; const bad = (m) => { throw new HttpError(400, m); };
    if (!zernio.connected()) throw new HttpError(409, 'Connect Zernio on the Apps page first.');
    if (this.busy.has(p.id)) throw new HttpError(409, 'The Studio is still posting this reel.');
    this.busy.add(p.id); let handed = false; // taken before the first wait, so a second press can not get in between
    try {
      const v = this.video(run); if (!v.print) throw new HttpError(409, v.reason);
      if (!Array.isArray(wanted) || !wanted.length || wanted.length > 50 || new Set(wanted.map((x) => x?.id)).size !== wanted.length) bad('Choose at least one channel.');
      const at = when === 'now' ? null : new Date(typeof when === 'string' ? when : NaN);
      if (at && (Number.isNaN(+at) || !/(Z|[+-]\d\d:\d\d)$/.test(when))) bad('Choose a day and a time.');
      if (at && at < Date.now() + 5 * 60000) bad('Choose a time at least 5 minutes from now.'); if (at && at > Date.now() + 365 * 86400000) bad('Choose a time within a year.');
      let tz; if (at && timezone) { try { new Intl.DateTimeFormat('en', { timeZone: String(timezone) }); tz = String(timezone); } catch { bad('The Studio does not know this time zone.'); } }
      const comment = String(firstComment || '').trim(); if (comment.length > 1000) bad('The first comment is too long. 1,000 characters at most.');
      const known = await zernio.channels({ fresh: true }); const last = this.latest(p.id); const jobs = [];
      for (const w of wanted) {
        const c = known.find((x) => x.id === w.id); if (!c) bad(`This channel does not belong to ${workspaces.list().length > 1 ? `"${workspaces.get(workspaces.current()).name}"` : 'this Studio'} or is not connected any more. Open the panel again.`); if (!c.canPost) throw new HttpError(409, `${c.name}: ${c.reason}`);
        const text = String(w.content || '').trim(); if (!text) bad(`${c.name}: write a caption first.`); if ([...text].length > c.limit) bad(`${c.name}: the caption is too long. ${c.limit.toLocaleString('en-US')} characters at most.`);
        const r = last.get(c.id);
        if (r && r.status !== 'failed') {
          if (this.records(p.id).some((x) => x.accountId === c.id && x.print === v.print && x.status !== 'failed')) throw new HttpError(409, `This reel is on ${c.name} already, or on its way there.`);
          if (!Array.isArray(again) || !again.includes(c.id)) throw new HttpError(409, `An earlier version of this reel is on ${c.name} already.`, { needsConfirm: true });
        }
        jobs.push({ c, text });
      }
      const title = this.store.line(p.id).title; const learn = this.lessons?.stamp(run) || {}; // what was expected of it at this moment (lessons.js)
      const rows = jobs.map(({ c, text }) => {
        const attempt = 1 + this.records(p.id).filter((x) => x.accountId === c.id && x.print === v.print && !x.lost).length; const ref = `studio-${fp(p.id, v.print, c.id, attempt)}`;
        return { ref, key: ref, workspace: workspaces.current(), accountId: c.id, platform: c.platform, name: c.name, handle: c.handle, print: v.print, status: 'uploading', at: now(), scheduledFor: at ? at.toISOString() : null, content: text, ...(c.platform === 'instagram' ? learn : {}) };
      });
      // A lost try keeps its number: if it did arrive after all, Zernio answers with that post and makes no second one.
      this.store.keep(p.id, (s) => { const refs = new Set(rows.map((r) => r.ref)); s.posts = [...(s.posts || []).filter((r) => !refs.has(r.ref)), ...rows]; });
      handed = true; this.tell(run); this.last = this.work(p, run, rows, { v, title, comment, tz });
      return { started: rows.map((r) => r.accountId) };
    } finally { if (!handed) this.busy.delete(p.id); }
  }

  async work(p, run, rows, { v, title, comment, tz }) {
    const put = (r, x) => { this.put(p.id, r.ref, x); this.tell(run); };
    try {
      let url; let thumb = null;
      try {
        const name = `${title.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 80) || 'reel'}${path.extname(v.full).toLowerCase()}`; const n = crypto.randomUUID();
        url = await zernio.upload(v.full, { name, type: /\.mov$/i.test(v.full) ? 'video/quicktime' : 'video/mp4', idem: `video-${n}` });
        const cover = rows.some((r) => r.platform === 'instagram') && this.cover(run);
        if (cover) thumb = await zernio.upload(cover, { name: `cover${path.extname(cover)}`, type: /png$/i.test(cover) ? 'image/png' : 'image/jpeg', idem: `cover-${n}` });
        if (this.video(run).print !== v.print) throw new HttpError(409, 'The video changed while it was uploaded. Look at it and post again.');
      } catch (e) { for (const r of rows) put(r, { status: 'failed', error: `${e.status ? e.message : 'The video could not be uploaded.'} Nothing was posted.` }); return; }
      for (const r of rows) {
        const options = { ...(r.platform === 'instagram' && thumb ? { thumbnailUrl: thumb } : {}), ...(r.platform === 'facebook' ? { contentType: 'reel' } : {}), ...(comment && COMMENTS.includes(r.platform) ? { firstComment: comment } : {}) };
        put(r, { status: 'sending', sentAt: now() });
        try {
          const post = await zernio.createPost({ content: r.content, externalId: r.ref, mediaItems: [{ url, type: 'video' }], platforms: [{ platform: r.platform, accountId: r.accountId, ...(Object.keys(options).length ? { platformOptions: options } : {}) }],
            ...(r.scheduledFor ? { scheduledFor: r.scheduledFor, ...(tz ? { timezone: tz } : {}) } : { publishNow: true }) }, r.key);
          if (!post?.id) throw new HttpError(502, 'Zernio gave no number for the post.');
          this.got(p, r, post, title); this.tell(run);
        } catch (e) { put(r, e.sure ? { status: 'failed', error: e.message } : { status: 'unknown', error: null }); }
      }
      const l = this.records(p.id).filter((r) => rows.some((x) => x.ref === r.ref)); const ok = l.filter((r) => r.postId); if (ok.length) this.runner.log(run, { kind: 'info', text: `${ok[0].scheduledFor ? 'Scheduled' : 'Posted'} by you on ${ok.map((r) => r.name).join(', ')}.` });
    } finally { this.busy.delete(p.id); this.tell(run); }
  }

  /** What Zernio says about a post, written into its record. */
  got(p, r, post, title) {
    const d = post.platforms?.find((x) => (x.accountId?.id || x.accountId) === r.accountId) || post.platforms?.[0] || {}; const url = /^https:\/\//.test(d.platformPostUrl || '') ? d.platformPostUrl : null;
    const later = Date.parse(post.scheduledFor || r.scheduledFor || 0) > Date.now() && !!r.scheduledFor;
    const status = d.status === 'published' ? 'posted' : ['failed', 'cancelled'].includes(d.status) || post.status === 'failed' ? 'failed' : later ? 'scheduled' : 'posting';
    this.put(p.id, r.ref, { status, postId: post.id, url, checkedAt: Date.now(), postedAt: status === 'posted' ? d.publishedAt || r.postedAt || now() : null,
      error: status === 'failed' ? (d.status === 'cancelled' ? 'It was cancelled in Zernio.' : `${r.name} did not take it${d.error?.message ? `: ${String(d.error.message).replace(/[<>\s]+/g, ' ').slice(0, 220)}` : '.'}`) : null });
    if (!made()[post.id]) writeJson(MADE, { ...made(), [post.id]: { projectId: p.id, title: title || this.store.line(p.id).title, at: now() } });
  }
  /** Asks how the posts that are not finished are doing. Only reading: nothing is sent from here. */
  async refresh(p, run) {
    let bad = null; let changed = false;
    for (const r of this.records(p.id).filter((x) => MOVING.includes(x.status))) await workspaces.run(workspaces.of(r), async () => {
      const own = this.busy.has(p.id);
      if (r.status === 'uploading') { if (!own) { this.put(p.id, r.ref, { status: 'failed', error: 'The Studio was closed during the upload. Nothing was posted.' }); changed = true; } return; }
      if ((r.status === 'sending' && own) || !zernio.connected()) return;
      const pause = r.status === 'scheduled' && Date.parse(r.scheduledFor) > Date.now() ? 60000 : 4000; if (Date.now() - (r.checkedAt || 0) < pause) return;
      this.put(p.id, r.ref, { checkedAt: Date.now() });
      try {
        const post = r.postId ? await zernio.getPost(r.postId) : await zernio.findPost(r.ref);
        if (post?.id) this.got(p, { ...r, scheduledFor: r.scheduledFor }, post);
        else if (Date.now() - Date.parse(r.sentAt || r.at) > 180000) this.put(p.id, r.ref, { status: 'failed', lost: true, error: 'It did not reach Zernio. You can post it again.' });
        else if (r.status !== 'unknown') this.put(p.id, r.ref, { status: 'unknown' });
        changed ||= this.records(p.id).find((x) => x.ref === r.ref)?.status !== r.status;
      } catch (e) { if (r.postId && e.status === 404) { this.put(p.id, r.ref, { status: 'failed', error: 'It is not in the connected Zernio account any more. Check the channel before you post it again.' }); changed = true; } else bad = e; }
    });
    if (changed) this.tell(run); if (bad) throw bad;
  }

  /** For "Your posts": every post made here from this workspace that is out, from the Studio's own records. Looks up the ones that were still on their way. */
  async published() {
    const out = [];
    for (const id of new Set(Object.values(made()).map((x) => x.projectId))) {
      let p; try { p = this.store.needRun(id); } catch { continue; } // the project was deleted
      if (this.records(p.id).some((r) => MOVING.includes(r.status))) await this.refresh(p, p.run).catch(() => {});
      for (const r of this.records(p.id)) if (r.status === 'posted' && r.postId && workspaces.of(r) === workspaces.current()) out.push({ postId: r.postId, accountId: r.accountId, platform: r.platform, url: r.url, at: r.postedAt || r.at, content: r.content });
    }
    return out;
  }
  /** For "Your posts": which posts came from a project here, and since when. */
  origin() { const m = made(); const l = Object.values(m).map((x) => x.at).sort(); return { mine: (postId) => (postId && Object.hasOwn(m, postId) ? m[postId] : null), since: l[0] || null }; }
}
