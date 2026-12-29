// "Save and create drafts" on the Deliver step: the video to the user's Drive, an email draft in Gmail, a YouTube draft on
// this computer. It runs only when the user presses the button. Nothing is sent, posted or shared from here.
import fs from 'node:fs';
import path from 'node:path';
import { HttpError } from '../util.js';
import * as apps from '../apps.js';
import * as workspaces from '../workspaces.js';
import { videoOf } from './store.js';

const now = () => new Date().toISOString();
const google = () => import('../google/index.js');
const mark = (file) => { const s = fs.statSync(file); return `${s.size}-${Math.round(s.mtimeMs)}`; };
const plain = (t) => String(t || '').replace(/[<>]/g, '').trim();
const YES = { drive: 'save', gmail: 'draft', youtube: 'prepare' };

export class Deliver {
  constructor({ runner, store }) { Object.assign(this, { runner, store, busy: new Map() }); }

  file(run) {
    const v = videoOf(this.runner, run); if (!v) return null;
    const rel = path.join(run.stages.find((s) => s.id === v.stage).folder, v.file);
    return { rel, full: path.join(this.runner.runDir(run.id), rel), draft: !!v.draft };
  }

  /** Where the video can go, what is really connected, and what was done before. */
  async places(p, run) { return run ? workspaces.run(workspaces.of(run), () => this.placesHere(p, run)) : this.placesHere(p, run); }
  async placesHere(p, run) {
    let g = null; try { g = (await google()).state(); } catch { /* no Google part */ }
    const f = run && this.file(run); const print = f && fs.existsSync(f.full) ? mark(f.full) : null; const past = p ? this.store.state(p.id).sent || {} : {}; const at = p && this.busy.get(p.id);
    const own = (id, name, text) => {
      const s = g?.services?.find((x) => x.id === id); const connected = !!s?.ready; const enough = connected && s.level === YES[id]; const old = past[id];
      const job = old && { ...old, print: undefined, status: old.status === 'working' && !at?.has(id) ? 'failed' : old.status, error: old.status === 'working' && !at?.has(id) ? 'The Studio was closed before this was finished.' : old.error || null, current: !!old.print && old.print === print };
      return { id, name, connected, account: connected ? g.email : null, canSend: enough && !!print && !f.draft, done: job || null, href: '/apps?app=google',
        reason: !connected ? g?.message || 'Connect Google on the Apps page first.' : !enough ? `${name} is set to "Read" only. Allow more on the Apps page.` : !print ? 'Ready when the video is rendered.' : f.draft ? 'This is a quick draft render. Render the final video first.' : text };
    };
    let insta = { connected: false }; try { insta = apps.status('instagram'); } catch { /* not in the list */ }
    return [
      { id: 'download', name: 'Download', connected: true, account: null, canSend: true, reason: null, href: null, done: null },
      own('drive', 'Google Drive', `Folder "${g?.driveFolder?.name || 'Agent Studio'}"`),
      { id: 'instagram', name: 'Instagram', connected: !!insta.connected, account: null, canSend: false, manual: true, done: null, reason: 'Instagram takes no drafts from other apps. Download the video, copy the caption and post it yourself.', href: '/apps?app=instagram' },
      own('gmail', 'Gmail', 'A draft in your Gmail. You press Send there.'),
      own('youtube', 'YouTube Shorts', 'Title and description are saved with the project. You upload the video.'),
    ];
  }

  /** Checks everything first, then works in the background. `email` is { to, subject, body }. */
  async start(id, { places: wanted = [], email, title, caption, again = false } = {}) {
    const p = this.store.needRun(id); const run = p.run; if (this.busy.has(p.id)) throw new HttpError(409, 'The Studio is still saving this video.');
    const ids = ['drive', 'gmail', 'youtube'].filter((x) => Array.isArray(wanted) && wanted.includes(x)); if (!ids.length) throw new HttpError(400, 'Choose at least one place.');
    const list = await this.places(p, run); const place = (x) => list.find((y) => y.id === x);
    for (const x of ids) if (!place(x).canSend) throw new HttpError(409, `${place(x).name}: ${place(x).reason}`);
    if (ids.includes('drive') && place('drive').done?.status === 'done' && place('drive').done.current && !again) throw new HttpError(409, 'This version of the video is in your Drive already.', { needsConfirm: true });
    if (ids.includes('gmail') && (!String(email?.to || '').trim() || !String(email?.subject || '').trim() || !String(email?.body || '').trim())) throw new HttpError(400, 'The email draft needs an address, a subject and a text.');
    if (this.busy.has(p.id)) throw new HttpError(409, 'The Studio is still saving this video.'); // another press while this one was checking
    this.busy.set(p.id, new Set(ids)); const f = this.file(run); const print = mark(f.full);
    this.store.keep(p.id, (s) => { s.sent = { ...s.sent, ...Object.fromEntries(ids.map((x) => [x, { status: 'working', at: now(), print }])) }; }); this.tell(run);
    this.last = workspaces.run(workspaces.of(run), () => this.work(p, run, ids, { f, print, email, caption, title: plain(title || this.store.line(p.id).title).slice(0, 100) || 'Video' }));
    return { started: ids };
  }
  tell(run) { this.runner.emit('run', run); }

  async work(p, run, ids, { f, print, email, title, caption }) {
    const put = (x, v) => { this.busy.get(p.id)?.delete(x); this.store.keep(p.id, (s) => { s.sent = { ...s.sent, [x]: { print, at: now(), ...v } }; }); this.tell(run); };
    const step = async (x, fn) => { if (!ids.includes(x)) return; try { put(x, { status: 'done', ...(await fn()) }); } catch (e) { put(x, { status: 'failed', error: e.status ? e.message : 'It did not work. Try again.' }); } };
    try {
      const { projectDir } = await import('../google/files.js'); const dir = projectDir(run.id);
      await step('drive', async () => { const r = await (await import('../google/drive.js')).save(dir, { file: f.rel, name: `${title}${path.extname(f.rel)}` }); return { name: r.name, link: r.link, folder: r.folder }; });
      await step('gmail', async () => {
        const d = this.store.state(p.id).sent?.drive; const link = d?.status === 'done' && d.print === print ? d.link : null;
        if (ids.includes('drive') && !link) throw new HttpError(409, 'No draft was made, because the video could not be saved to Drive first.');
        const r = await (await import('../google/gmail.js')).createDraft({ to: email.to, subject: email.subject, body: email.body, linkUrl: link || undefined, linkName: link ? 'Video' : undefined });
        return { draftId: r.draftId, to: r.to, subject: r.subject, withLink: !!link, link: 'https://mail.google.com/mail/#drafts' };
      });
      await step('youtube', async () => { const r = (await import('../google/youtube.js')).prepare(dir, { title, description: plain(caption), file: f.rel }); return { name: r.title, file: r.draft }; });
    } catch (e) { for (const x of this.busy.get(p.id) || []) put(x, { status: 'failed', error: e.status ? e.message : 'It did not work. Try again.' }); } finally { this.busy.delete(p.id); this.tell(run); }
  }
}
