// Zernio: the panel on the Apps page, "Post this reel" on the Deliver page, and the page "Your posts". All of it is
// private (guard.js), so only the user's own browser gets here. The one route that posts is the last one.
import * as settings from '../lib/settings.js';
import * as zernio from '../lib/zernio.js';

export default function zernioRoutes(route, { poster }) {
  route('GET', '/api/zernio', ({ q }) => zernio.state({ fresh: q.fresh === '1' }));
  route('PUT', '/api/zernio', ({ body }) => { settings.set({ zernio: body }); return zernio.state(); });
  route('POST', '/api/zernio/channels', ({ body }) => zernio.addChannel(body.platform));
  route('GET', '/api/zernio/channels/:id', ({ params }) => zernio.addStatus(params.id));
  route('GET', '/api/zernio/posts', async ({ q }) => zernio.posts({ channel: q.channel, days: q.days, own: zernio.connected() ? await poster.published() : [], ...poster.origin() }));

  route('GET', '/api/zernio/projects/:id', ({ params }) => poster.view(params.id));
  // Only from the user's own press on "Post to … channels". Nothing else in the Studio calls start().
  route('POST', '/api/zernio/projects/:id/post', ({ params, body }) => poster.start(params.id, body));
}
