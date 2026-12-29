// A stand-in for Google on 127.0.0.1, for tests only. It checks PKCE and tokens, and records every call.
import http from 'node:http';
import crypto from 'node:crypto';

export const CLIENT = { id: '1234-test.apps.googleusercontent.com', secret: 'GOCSPX-test-secret-value' };
export async function fakeGoogle() {
  const g = { calls: [], drafts: {}, sent: [], uploads: [], events: [], folders: {}, labels: [{ id: 'INBOX', name: 'INBOX', type: 'system' }, { id: 'L1', name: 'Briefs', type: 'user' }],
    messages: [], files: {}, rows: [['Topic', 'Notes']], history: [], historyId: 100, historyGone: false, deny: [], access: new Set(), refresh: new Set(), codes: new Map(), n: 0, refreshes: 0, revoked: [], failPut: 0, uploadHost: null };
  const b64 = (s) => Buffer.from(s).toString('base64url');
  g.addMail = (m) => { const x = { id: `m${++g.n}`, threadId: m.threadId || `t${g.n}`, labelIds: m.labelIds || ['INBOX'], internalDate: String(m.at || Date.now()), snippet: m.text.slice(0, 50), ...m }; g.messages.push(x); g.history.push({ id: String(++g.historyId), messagesAdded: [{ message: { id: x.id, threadId: x.threadId, labelIds: x.labelIds } }] }); return x; };
  g.label = (id, l) => { g.messages.find((m) => m.id === id).labelIds.push(l); g.history.push({ id: String(++g.historyId), labelsAdded: [{ message: { id }, labelIds: [l] }] }); };
  const shape = (m) => ({ id: m.id, threadId: m.threadId, labelIds: m.labelIds, internalDate: m.internalDate, snippet: m.snippet, payload: { mimeType: 'multipart/mixed',
    headers: [['From', m.from], ['To', m.to || 'me@example.test'], ['Subject', m.subject], ['Message-ID', `<${m.id}@mail.test>`], ...(m.references ? [['References', m.references]] : [])].map(([name, value]) => ({ name, value })),
    parts: [m.html ? { mimeType: 'text/html', body: { data: b64(m.html) } } : { mimeType: 'text/plain', body: { data: b64(m.text) } }, ...(m.attachment ? [{ filename: m.attachment, mimeType: 'application/pdf', body: { attachmentId: 'a', size: 123 } }] : [])] } });
  const grant = (scope) => { const a = `ya29.fake-${crypto.randomBytes(8).toString('hex')}`; g.access.add(a); g.scopes = g.scopes || {}; g.scopes[a] = scope; return a; };

  const srv = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x'); const chunks = []; for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks); const text = raw.toString('utf8');
    g.calls.push({ method: req.method, path: u.pathname, query: u.searchParams, body: text.length < 100000 ? text : '', headers: req.headers });
    const send = (status, body, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(Buffer.isBuffer(body) || typeof body === 'string' ? body : JSON.stringify(body)); };
    const p = u.pathname;
    if (p === '/token') {
      const f = new URLSearchParams(text);
      if (f.get('client_id') !== CLIENT.id || f.get('client_secret') !== CLIENT.secret) return send(401, { error: 'invalid_client' });
      if (f.get('grant_type') === 'authorization_code') {
        const c = g.codes.get(f.get('code')); g.codes.delete(f.get('code'));
        if (!c || c.redirect !== f.get('redirect_uri') || crypto.createHash('sha256').update(f.get('code_verifier') || '').digest('base64url') !== c.challenge) return send(400, { error: 'invalid_grant' });
        const r = `1//fake-refresh-${crypto.randomBytes(12).toString('hex')}`; g.refresh.add(r); g.scope = c.scope;
        return send(200, { access_token: grant(c.scope), refresh_token: r, expires_in: g.expiresIn || 3600, scope: c.scope, token_type: 'Bearer', id_token: `x.${b64(JSON.stringify({ email: 'me@example.test' }))}.y` });
      }
      g.refreshes++;
      if (!g.refresh.has(f.get('refresh_token'))) return send(400, { error: 'invalid_grant', error_description: `Bad ${f.get('refresh_token')}` });
      return send(200, { access_token: grant(g.scope), expires_in: 3600, scope: g.scope, token_type: 'Bearer' });
    }
    if (p === '/revoke') { const t = new URLSearchParams(text).get('token'); g.revoked.push(t); g.refresh.delete(t); g.access.clear(); return send(200, {}); }
    const tok = String(req.headers.authorization || '').slice(7);
    if (!g.access.has(tok)) return send(401, { error: { code: 401, message: 'Invalid Credentials', status: 'UNAUTHENTICATED' } });
    if (g.apiOff && p.startsWith(g.apiOff)) return send(403, { error: { code: 403, message: 'off', errors: [{ reason: 'accessNotConfigured' }] } });
    let m;
    const gm = '/gmail/v1/users/me';
    if (p === `${gm}/profile`) return send(200, { emailAddress: 'me@example.test', historyId: String(g.historyId) });
    if (p === `${gm}/labels`) return send(200, { labels: g.labels });
    if (p === `${gm}/history`) {
      if (g.historyGone) return send(404, { error: { code: 404 } });
      return send(200, { history: g.history.filter((h) => Number(h.id) > Number(u.searchParams.get('startHistoryId'))), historyId: String(g.historyId) });
    }
    if (p === `${gm}/messages`) {
      const l = u.searchParams.get('labelIds'); const after = Number(/after:(\d+)/.exec(u.searchParams.get('q') || '')?.[1] || 0);
      return send(200, { messages: g.messages.filter((x) => (!l || x.labelIds.includes(l)) && Number(x.internalDate) / 1000 >= after).reverse().map((x) => ({ id: x.id, threadId: x.threadId })) });
    }
    if ((m = new RegExp(`^${gm}/messages/(\\w+)$`).exec(p))) { const x = g.messages.find((y) => y.id === m[1]); return x ? send(200, shape(x)) : send(404, { error: { code: 404 } }); }
    if ((m = new RegExp(`^${gm}/threads/(\\w+)$`).exec(p))) return send(200, { id: m[1], messages: g.messages.filter((x) => x.threadId === m[1]).map(shape) });
    if (p === `${gm}/drafts` && req.method === 'POST') { const id = `d${++g.n}`; g.drafts[id] = JSON.parse(text).message; return send(200, { id, message: { id: `dm${g.n}`, threadId: g.drafts[id].threadId } }); }
    if (p === `${gm}/drafts/send`) { g.sent.push(JSON.parse(text).id); return send(200, { id: 'sent1', threadId: 't1' }); }
    if (p === '/drive/v3/about') return send(200, { user: { emailAddress: 'me@example.test' } });
    if (p === '/drive/v3/files' && req.method === 'POST') { const f = JSON.parse(text); const id = `folder${++g.n}`; g.folders[id] = f; return send(200, { id, name: f.name }); }
    if (p === '/drive/v3/files') return send(200, { files: Object.values(g.files) });
    if ((m = /^\/drive\/v3\/files\/([\w-]+)(\/export)?$/.exec(p))) {
      if (g.folders[m[1]]) return send(200, { id: m[1], trashed: !!g.folders[m[1]].trashed });
      const f = g.files[m[1]]; if (!f) return send(404, { error: { code: 404, message: 'File not found' } });
      return m[2] || u.searchParams.get('alt') === 'media' ? send(200, g.content[m[1]], { 'content-type': 'application/octet-stream' }) : send(200, f);
    }
    if (p === '/upload/drive/v3/files') { const f = JSON.parse(text); g.uploads.push({ ...f, size: Number(req.headers['x-upload-content-length']), data: Buffer.alloc(0) }); return send(200, '', { location: `${g.uploadHost || g.base}/upload/session/${g.uploads.length - 1}` }); }
    if ((m = /^\/upload\/session\/(\d+)$/.exec(p))) {
      const up = g.uploads[Number(m[1])];
      if (raw.length) { if (g.failPut > 0) { g.failPut--; return send(503, {}); } const at = Number(/bytes (\d+)-/.exec(req.headers['content-range'])[1]); up.data = Buffer.concat([up.data.subarray(0, at), raw]); }
      if (up.data.length >= up.size) return send(200, { id: `up${m[1]}`, name: up.name, mimeType: 'video/mp4', size: String(up.size), webViewLink: `https://drive.google.com/file/d/up${m[1]}/view` });
      return send(308, '', up.data.length ? { range: `bytes=0-${up.data.length - 1}` } : {});
    }
    if (p === '/calendar/v3/calendars/primary/events') { if (req.method === 'POST') { const e = { id: `e${++g.n}`, ...JSON.parse(text) }; g.events.push(e); return send(200, e); } return send(200, { items: g.events }); }
    if ((m = /^\/v4\/spreadsheets\/([\w-]+)\/values\/([^/]+?)(:append)?$/.exec(p))) { if (m[3]) { g.rows.push(JSON.parse(text).values[0]); return send(200, { updates: { updatedRange: `Ideas!A${g.rows.length}` } }); } return send(200, { values: g.rows }); }
    return send(404, { error: { code: 404, message: `no route ${p}` } });
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  g.base = `http://127.0.0.1:${srv.address().port}`; g.content = {};
  /** What the user's browser does on Google's page: allow (all but g.deny) and go back to the Studio's address. */
  g.approve = async (url, change = {}) => {
    const q = new URL(url).searchParams; const code = `4/code-${++g.n}`;
    g.codes.set(code, { redirect: q.get('redirect_uri'), challenge: q.get('code_challenge'), scope: q.get('scope').split(' ').filter((s) => !g.deny.some((d) => s.includes(d))).join(' ') });
    const back = new URL(q.get('redirect_uri')); for (const [k, v] of Object.entries({ code, state: q.get('state'), ...change })) if (v != null) back.searchParams.set(k, v);
    const r = await fetch(back); return { status: r.status, text: await r.text() };
  };
  g.close = () => { srv.close(); srv.closeAllConnections(); };
  return g;
}
