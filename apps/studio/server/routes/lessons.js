// Reel lessons: "Your posts" with a lesson for each reel, the lessons in use, and the warning in a project's chat. Private
// (guard.js), except the small pictures of a post and of a reel's first seconds: a picture tag can not send the page's own half of the key.
import * as lessons from '../lib/lessons.js';
import { coverFile } from '../lib/zernio.js';
import { sendFile } from './projects.js';

export default function lessonRoutes(route, ctx) {
  const l = new lessons.Lessons(ctx); ctx.content.lessons = l; ctx.poster.lessons = l; l.watch();
  route('GET', '/api/lessons', () => lessons.list());
  route('PUT', '/api/lessons/:id', ({ params, body }) => lessons.change(params.id, body));
  route('GET', '/api/lessons/posts', ({ q }) => l.view({ channel: q.channel, days: q.days, from: q.from, to: q.to }));
  route('POST', '/api/lessons/reels/:key', ({ params, body }) => lessons.judge(params.key, body));
  route('GET', '/api/reel-frames/:key/:n', ({ params, req, res }) => sendFile(req, res, l.frameFile(params.key, params.n), { age: 3600 }));
  route('GET', '/api/post-covers/:key', async ({ params, req, res }) => sendFile(req, res, await coverFile(params.key), { age: 86400 }));
  // The warning over the chat box. `key` is "<step>:<lesson>".
  route('POST', '/api/projects/:id/lessons/:key/keep', ({ params }) => l.keep(params.id, params.key));
  route('POST', '/api/projects/:id/lessons/:key/fix', ({ params, body }) => l.fix(params.id, params.key, body));
  route('POST', '/api/projects/:id/lessons/:key/suggest', ({ params }) => l.suggest(params.id));
}
