// A stand-in for Zernio's REST API on this computer, shaped after docs.zernio.com. It keeps what it was asked, posts nothing.
import http from 'node:http';

export const KEY = 'sk_fake_zernio_key_123';
/** The key of a second account, with channels of its own: z.second. */
export const KEY2 = 'sk_fake_zernio_key_456';
export async function fakeZernio() {
  const z = { calls: [], uploads: [], files: {}, posts: [], covers: {}, accounts: [], rows: [], growth: null, mode: null, usage: { planName: 'Free', connectedAccounts: 0 }, connection: 'awaiting_authorization' };
  const keys = new Map(); let n = 0;
  z.accounts = [{ id: 'acc_ig', platform: 'instagram', profileId: 'prof_1', username: 'beesdaily', displayName: 'Bees Daily', status: 'connected', isActive: true, isEnabled: true, needsReconnection: false }, { id: 'acc_in', platform: 'linkedin', profileId: 'prof_1', username: 'bee-keeper', displayName: 'Bee Keeper', profileUrl: 'https://www.linkedin.com/in/bee-keeper', status: 'connected', isActive: true, isEnabled: true, needsReconnection: false }];
  const srv = http.createServer(async (q, s) => {
    const u = new URL(q.url, z.base); const parts = []; for await (const c of q) parts.push(c); const raw = Buffer.concat(parts); const p = u.pathname;
    const out = (code, o, h = {}) => { s.writeHead(code, { 'content-type': 'application/json', ...h }); s.end(JSON.stringify(o)); }; const no = (code, c, message = 'No.', details) => out(code, { error: { code: c, type: 'x', message, details } });
    z.calls.push({ method: q.method, path: p, query: Object.fromEntries(u.searchParams), auth: q.headers.authorization || null, idem: q.headers['idempotency-key'] || null, body: p.startsWith('/put/') ? null : raw.toString() });
    if (p.startsWith('/put/')) { z.files[p.slice(5)] = raw; s.writeHead(200); return s.end(); }
    if (p.startsWith('/cover/')) { const c = z.covers[p.slice(7)]; s.writeHead(c ? 200 : 404, { 'content-type': c?.type || 'text/plain' }); return s.end(c?.data); }
    const second = q.headers.authorization === `Bearer ${KEY2}` && z.second; if (q.headers.authorization !== `Bearer ${KEY}` && !second) return no(401, 'invalid_credentials'); const accounts = second || z.accounts;
    if (z.mode === 'down') return no(500, 'internal'); if (z.mode === 'busy') return no(429, 'rate_limited', 'Slow down', { retryAfterSeconds: 60 });
    const body = raw.length ? JSON.parse(raw) : {}; const list = (data) => out(200, { data, pagination: { nextCursor: null, hasMore: false } }); let m;
    if (q.method === 'GET') {
      if (p === '/v2/accounts') return list(accounts); if (p === '/v2/usage') return out(200, { ...z.usage, connectedAccounts: accounts.length }); if (p === '/v2/profiles') return list([{ id: 'prof_1' }]);
      if ((m = /^\/v2\/connections\/(\w+)$/.exec(p))) return out(200, { id: m[1], status: z.connection, error: null });
      if (p === '/v2/posts') return list(z.posts.filter((x) => x.externalId === u.searchParams.get('externalId')));
      if ((m = /^\/v2\/posts\/(\w+)$/.exec(p))) { const x = z.posts.find((y) => y.id === m[1]); return x ? out(200, x) : no(404, 'not_found'); }
      if (p === '/v2/metrics/catalog') return list([{ entity: 'posts', metrics: [{ name: 'averageWatchTime', unit: 'seconds' }] }]);
      if (p === '/v2/metrics/posts') { const by = u.searchParams.get('postId')?.split(','); const acc = u.searchParams.get('accountId')?.split(','); const data = z.rows.filter((r) => (by ? by.includes(r.postId) : acc.includes(r.accountId) && r.publishedAt.slice(0, 10) >= u.searchParams.get('fromDate') && r.publishedAt.slice(0, 10) <= u.searchParams.get('toDate') && !r.unlisted)); return out(200, { data, pagination: { nextCursor: null, hasMore: false }, meta: { syncRequestedAccountIds: by ? undefined : z.syncing } }); }
      if (p === '/v2/metrics/accounts') return z.growth ? list(z.accounts.map((a) => ({ accountId: a.id, metrics: { followersGrowth: z.growth(a.id, u.searchParams.get('toDate')) } }))) : no(402, 'payment_required');
    }
    if (q.method === 'POST') {
      if (p === '/v2/connections') return out(201, { id: 'con1', status: 'awaiting_authorization', authUrl: z.authUrl || `${z.base}/sign-in` });
      if (p === '/v2/media/uploads') { const id = `up${(n += 1)}`; z.uploads.push({ id, ...body }); return out(201, { id, uploadUrl: `${z.base}/put/${id}`, url: `${z.base}/media/${id}`, expiresIn: 3600 }); }
      if ((m = /^\/v2\/media\/uploads\/(\w+)\/complete$/.exec(p))) return z.files[m[1]] ? out(200, { id: m[1], url: `${z.base}/media/${m[1]}`, status: 'completed' }) : no(409, 'not_uploaded');
      if (p === '/v2/posts') {
        if (z.mode === 'refuse') return no(422, 'account_restricted', 'The account is restricted.'); if (z.mode === 'lost') return s.destroy();
        const k = q.headers['idempotency-key']; const old = keys.get(k); if (old) return old.raw === raw.toString() ? out(202, old.post) : no(422, 'idempotency_key_reused');
        const to = body.platforms[0]; const id = `post${(n += 1)}`; const post = { id, ...body, status: body.scheduledFor ? 'scheduled' : 'publishing', platforms: [{ ...to, status: 'pending', platformPostUrl: null }] }; z.posts.push(post); keys.set(k, { raw: raw.toString(), post });
        if (z.mode === 'silent') return s.destroy(); return out(body.scheduledFor ? 201 : 202, post);
      }
    }
    return no(404, 'not_found');
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); z.base = `http://127.0.0.1:${srv.address().port}`;
  /** What the channel says about a post some time later. */
  z.end = (post, status = 'published', message) => { Object.assign(post.platforms[0], { status, publishedAt: status === 'published' ? new Date().toISOString() : null, platformPostUrl: status === 'published' ? `https://www.example.test/p/${post.id}` : null, error: message ? { message } : null }); post.status = status; };
  z.made = () => z.calls.filter((c) => c.method === 'POST' && c.path === '/v2/posts'); z.close = () => { srv.close(); srv.closeAllConnections(); };
  return z;
}
