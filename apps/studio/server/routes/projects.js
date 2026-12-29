// Projects: the list, each step's page, and what the user can do there. A project id is a run id or a chat id.
import * as needs from '../lib/needs.js';
import fs from 'node:fs';
import path from 'node:path';
import { HttpError, safeJoin } from '../lib/util.js';
import { Store } from '../lib/projects/store.js';
import { Content } from '../lib/projects/content.js';
import { Actions } from '../lib/projects/actions.js';
import { Deliver } from '../lib/projects/deliver.js';
import { Reels } from '../lib/projects/reels.js';
import { Poster } from '../lib/zernio-post.js';
import { Understand } from '../lib/projects/understand.js';
import { Drafts } from '../lib/projects/drafts.js';
import { thumb } from '../lib/projects/media.js';

const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.pdf': 'application/pdf', '.json': 'application/json; charset=utf-8' };
/** Send a file. Pages and drawings go out as plain text, so a file from outside never runs as a page of the Studio. */
export function sendFile(req, res, file, { age = 0 } = {}) {
  const st = fs.statSync(file); if (!st.isFile()) throw new HttpError(404, 'File not found.');
  const headers = { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'text/plain; charset=utf-8', 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff', 'cache-control': age ? `private, max-age=${age}` : 'no-store' };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''); let opts = {}; let code = 200; headers['content-length'] = st.size;
  if (m && (m[1] || m[2])) {
    const start = m[1] ? Number(m[1]) : Math.max(0, st.size - Number(m[2])); const end = m[1] && m[2] ? Math.min(Number(m[2]), st.size - 1) : st.size - 1;
    if (start > end) { res.writeHead(416, { 'content-range': `bytes */${st.size}` }); return res.end(); }
    opts = { start, end }; code = 206; headers['content-range'] = `bytes ${start}-${end}/${st.size}`; headers['content-length'] = end - start + 1;
  }
  res.writeHead(code, headers); const s = fs.createReadStream(file, opts); s.on('error', () => res.destroy()); s.pipe(res); return undefined;
}

export default function projectRoutes(route, ctx) {
  const store = new Store(ctx); const content = new Content({ ...ctx, store }); const act = new Actions({ ...ctx, store, content }); const drafts = new Drafts({ ...ctx, store }); const delivery = new Deliver({ ...ctx, store }); content.delivery = delivery; content.actions = act;
  const reels = new Reels({ ...ctx, store }); content.reels = reels; const poster = new Poster({ ...ctx, store, content, delivery }); const understand = new Understand({ ...ctx, store, content, actions: act, drafts, reels });
  Object.assign(ctx, { store, content, actions: act, drafts, delivery, reels, poster });
  const yes = (v) => v === true || v === 'true' || v === '1';

  // ---------- the list ----------
  route('GET', '/api/projects', ({ q }) => store.list(q));
  route('GET', '/api/projects/counts', () => store.counts());
  route('GET', '/api/projects/:id', ({ params }) => content.project(params.id));
  route('PATCH', '/api/projects/:id', ({ params, body }) => store.rename(params.id, body.title));
  route('DELETE', '/api/projects/:id', ({ params, q }) => store.remove(params.id, { stop: yes(q.stop) }));

  route('GET', '/api/projects/:id/chat', ({ params }) => content.chat(params.id));

  // ---------- one step ----------
  route('GET', '/api/projects/:id/steps/:step', ({ params }) => content.step(params.id, params.step));
  route('GET', '/api/projects/:id/steps/:step/versions', ({ params, q }) => act.versions(params.id, params.step, q));
  route('POST', '/api/projects/:id/steps/:step/approve', ({ params, body }) => act.approve(params.id, { ...body, step: params.step, ok: true }));
  route('POST', '/api/projects/:id/steps/:step/changes', ({ params, body }) => act.approve(params.id, { ...body, step: params.step, ok: false }));
  route('POST', '/api/projects/:id/steps/:step/message', ({ params, body }) => act.message(params.id, params.step, body));
  route('PUT', '/api/projects/:id/steps/:step/model', ({ params, body }) => act.setModel(params.id, params.step, body));
  route('POST', '/api/projects/:id/steps/:step/undo', ({ params, body }) => act.move(params.id, 'undo', { ...body, step: params.step }));
  route('POST', '/api/projects/:id/steps/:step/redo', ({ params, body }) => act.move(params.id, 'redo', { ...body, step: params.step }));
  route('GET', '/api/projects/:id/impact', ({ params, q }) => act.impact(params.id, q));
  // Words typed in the chat: what is meant, and what happens with it. A plan that needs a yes is carried out by /say/yes.
  route('POST', '/api/projects/:id/say', ({ params, body }) => understand.say(params.id, body));
  route('POST', '/api/projects/:id/say/yes', ({ params, body }) => understand.confirm(params.id, body));
  route('POST', '/api/projects/:id/answer', ({ params, body }) => act.answer(params.id, body));

  // ---------- the whole project ----------
  route('POST', '/api/projects/:id/stop', ({ params }) => act.stop(params.id));
  route('POST', '/api/projects/:id/continue', ({ params, body }) => act.go(params.id, body));
  route('POST', '/api/projects/:id/update', ({ params }) => act.update(params.id));
  route('POST', '/api/projects/:id/retry', ({ params, body }) => act.retry(params.id, body));

  // ---------- versions ----------
  route('GET', '/api/projects/:id/compare', ({ params, q }) => act.compare(params.id, q));
  route('POST', '/api/projects/:id/restore', ({ params, body }) => act.restore(params.id, body));
  route('POST', '/api/projects/:id/branch', ({ params, body }) => act.branch(params.id, body));

  // ---------- script ----------
  route('POST', '/api/projects/:id/hook', ({ params, body }) => act.pickHook(params.id, body));
  route('PUT', '/api/projects/:id/lines/:line', ({ params, body }) => act.editLine(params.id, params.line, body));
  route('POST', '/api/projects/:id/lines/:line/rewrite', ({ params, body }) => act.rewriteLine(params.id, params.line, body));

  // ---------- storyboard ----------
  route('POST', '/api/projects/:id/scenes/:scene/lock', ({ params }) => act.lock(params.id, params.scene, true));
  route('POST', '/api/projects/:id/scenes/:scene/unlock', ({ params }) => act.lock(params.id, params.scene, false));
  route('POST', '/api/projects/:id/scenes/:scene/redraw', ({ params, body }) => act.redraw(params.id, params.scene, body));

  // ---------- comments ----------
  route('POST', '/api/projects/:id/comments', ({ params, body }) => act.comment(params.id, body));
  route('POST', '/api/projects/:id/comments/fix', ({ params, body }) => act.fix(params.id, body));
  route('PATCH', '/api/projects/:id/comments/:cid', ({ params, body }) => act.changeComment(params.id, params.cid, body));
  route('DELETE', '/api/projects/:id/comments/:cid', ({ params }) => act.dropComment(params.id, params.cid));

  // ---------- audio ----------
  route('POST', '/api/projects/:id/volume', ({ params, body }) => act.setVolume(params.id, body));
  route('POST', '/api/projects/:id/lines/:line/take', ({ params, body }) => act.pickTake(params.id, params.line, body));
  route('POST', '/api/projects/:id/lines/:line/record', ({ params, body }) => act.recordLine(params.id, params.line, body));
  route('GET', '/api/projects/:id/takes/:line', async ({ params, q, req, res }) => sendFile(req, res, await act.takeFile(params.id, params.line, q.v ? Number(q.v) : undefined), { age: q.v ? 3600 : 0 }));

  // ---------- deliver ----------
  route('POST', '/api/projects/:id/cover', ({ params, body }) => act.pickCover(params.id, body));
  route('PUT', '/api/projects/:id/caption', ({ params, body }) => act.editCaption(params.id, body));
  /** Copies the finished reel to the user's folder when it is not there yet, and shows it in Finder. */
  route('POST', '/api/projects/:id/reel-folder', async ({ params }) => { const r = await reels.show(params.id); return { ok: true, shown: r.shown, video: r.video }; });
  route('GET', '/api/places', () => delivery.places(null, null));
  // Only from the user's own press on the Deliver page. It saves and makes drafts; it never sends or posts.
  route('POST', '/api/projects/:id/deliver', ({ params, body }) => delivery.start(params.id, body));

  // ---------- files ----------
  route('GET', '/api/projects/:id/image', async ({ params, q, req, res }) => {
    const { run } = store.needRun(params.id); const s = run.stages.find((x) => x.id === q.stage); if (!s) throw new HttpError(404, 'Step not found.');
    const file = safeJoin(path.join(store.runDir(run), s.folder), q.path); if (!fs.existsSync(file)) throw new HttpError(404, 'File not found.');
    return sendFile(req, res, await thumb(file, Math.min(1080, Math.max(48, Number(q.w) || 360)), q.t === undefined ? undefined : Math.max(0, Number(q.t) || 0)), { age: 60 });
  });
  route('GET', '/api/projects/:id/version-file', ({ params, q, req, res }) => sendFile(req, res, act.rawVersion(params.id, q)));
  route('GET', '/api/projects/:id/attachment', ({ params, q, req, res }) => { const p = store.find(params.id); if (!p.chat) throw new HttpError(404, 'File not found.'); return sendFile(req, res, safeJoin(ctx.chats.filesDir(p.chat.id), q.name)); });

  // ---------- drafts ----------
  route('GET', '/api/drafts', () => drafts.list());
  route('POST', '/api/drafts', ({ body }) => drafts.create(body));
  route('GET', '/api/drafts/:id', ({ params }) => drafts.get(params.id));
  route('PUT', '/api/drafts/:id', ({ params, body }) => drafts.update(params.id, body));
  route('DELETE', '/api/drafts/:id', ({ params }) => drafts.remove(params.id));
  route('POST', '/api/drafts/:id/files', ({ params, q, req }) => drafts.addFile(params.id, q.name, req), { raw: true });
  route('DELETE', '/api/drafts/:id/files', ({ params, q }) => drafts.dropFile(params.id, q.name));
  route('GET', '/api/drafts/:id/file', ({ params, q, req, res }) => sendFile(req, res, drafts.filePath(params.id, q.name)));
  route('GET', '/api/drafts/:id/plan', ({ params }) => drafts.plan(params.id));
  route('PUT', '/api/drafts/:id/plan', ({ params, body }) => drafts.editPlan(params.id, body));
  route('POST', '/api/drafts/:id/talk', async ({ params }) => { await needs.forChat(); return drafts.talk(params.id); });
  route('POST', '/api/drafts/:id/start', ({ params, body }) => drafts.start(params.id, body));
}
