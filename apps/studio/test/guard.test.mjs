// Agents against the Studio: a program on this computer tries to approve its own request, change a permission, read
// private data, use another session's note and answer with an old approval. Every try must fail. No account, no internet.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-guard-')));
const bin = path.join(here, 'fake-agent.mjs');
Object.assign(process.env, { SUITE_ROOT: tmp, FAKE_DIR: tmp, CLAUDE_BIN: bin, CODEX_BIN: bin, STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault'), STUDIO_APPROVAL_WAIT_MS: '30', PORT: '0' });
const said = []; for (const k of ['log', 'error', 'warn', 'info']) { const old = console[k]; console[k] = (...a) => { said.push(a.join(' ')); old(...a); }; }
const { handleApi } = await import('../server/api.js');
const guard = await import('../server/lib/guard.js'); const approvals = await import('../server/lib/approvals.js'); const agents = await import('../server/lib/agents.js');
const gateway = await import('../server/lib/gateway.js'); const apps = await import('../server/lib/apps.js'); const vault = await import('../server/lib/vault.js'); const tools = await import('../server/lib/google/tools.js');
const settings = await import('../server/lib/settings.js');
const srv = http.createServer(async (q, s) => { if (!(await handleApi(q, s))) { s.writeHead(404); s.end(); } }); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const port = srv.address().port; const base = `http://127.0.0.1:${port}`;
after(() => { srv.close(); srv.closeAllConnections(); fs.rmSync(tmp, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });
/** A request exactly as written, also with a made-up Host. */
const raw = (method, p, headers = {}, body) => new Promise((ok, no) => { const r = http.request({ host: '127.0.0.1', port, method, path: p, headers: { host: `127.0.0.1:${port}`, ...headers } }, (s) => { let t = ''; s.on('data', (c) => { t += c; }); s.on('end', () => ok({ status: s.statusCode, headers: s.headers, text: t, json: (() => { try { return JSON.parse(t); } catch { return null; } })() })); }); r.on('error', no); r.end(body && JSON.stringify(body)); });
const page = { origin: base, 'content-type': 'application/json' };
const me = { name: 'Test Owner', email: 'owner@example.com', password: 'a long test password' }; // the first code makes this account, a later one sets its password again

let code = ''; guard._setShow((c) => { code = c; return { how: 'window', close() {} }; });
const connect = async () => { const s = await raw('POST', '/api/guard/start', page); const r = await raw('POST', '/api/guard/confirm', page, { ...me, id: s.json.id, code }); return { cookie: r.headers['set-cookie'][0].split(';')[0], key: r.json.key, set: r.headers['set-cookie'][0], start: s }; };

test('without the user’s browser nothing opens: every address of the Studio, with a made-up origin too', async () => {
  const files = ['api.js', ...fs.readdirSync(path.join(here, '../server/routes')).map((f) => `routes/${f}`)];
  const all = files.flatMap((f) => [...fs.readFileSync(path.join(here, '../server', f), 'utf8').matchAll(/route\('(GET|POST|PUT|PATCH|DELETE)', '([^']+)'/g)].map((m) => [m[1], m[2].replace(/:\w+/g, 'x')]));
  assert.ok(all.length > 100, `${all.length} addresses`);
  // Installing comes before the account, for the Studio's own page only: test/install.test.mjs.
  const early = (m, p, h) => p.startsWith('/api/install') && (m === 'GET' || h.origin);
  for (const [m, p] of [...all, ['GET', '/api/raw?run=x'], ['GET', '/api/stream'], ['GET', '/api/templates/x/preview'], ['POST', '/api/chats/x/upload?name=a']]) {
    for (const h of [{}, page, { ...page, cookie: 'studio_browser=guess', 'x-studio-key': 'guess' }]) { if (early(m, p, h)) continue; const r = await raw(m, p, h, ['GET', 'DELETE'].includes(m) ? undefined : {}); assert.ok([401, 403].includes(r.status), `${m} ${p}: ${r.status}`); }
  }
});

test('a browser is let in with the code only, and the code never leaves the user’s own window', async () => {
  const s = await raw('POST', '/api/guard/start', page); assert.equal(s.status, 200); assert.ok(!s.text.includes(code));
  assert.equal((await raw('POST', '/api/guard/start', { origin: 'http://127.0.0.1:9' })).status, 403); assert.equal((await raw('POST', '/api/guard/start')).status, 403);
  const wrong = code === '000000' ? '111111' : '000000';
  for (let i = 0; i < 4; i++) assert.equal((await raw('POST', '/api/guard/confirm', page, { ...me, id: s.json.id, code: wrong })).status, 400);
  assert.equal((await raw('POST', '/api/guard/confirm', page, { ...me, id: s.json.id, code: wrong })).status, 410); assert.equal((await raw('POST', '/api/guard/confirm', page, { ...me, id: s.json.id, code })).status, 410, 'also the right one, after five wrong ones');
  const b = await connect(); assert.match(b.set, /HttpOnly; SameSite=Strict; Path=\//);
  assert.equal((await raw('POST', '/api/guard/confirm', page, { ...me, id: b.start.json.id, code })).status, 410, 'a code works once');
  const secrets = [b.cookie.split('=')[1], b.key];
  for (const f of fs.readdirSync(tmp, { recursive: true, withFileTypes: true })) if (f.isFile()) { const t = fs.readFileSync(path.join(f.parentPath, f.name), 'utf8'); for (const x of secrets) assert.ok(!t.includes(x), f.name); }
  for (const x of secrets) assert.ok(!said.join('\n').includes(x) && !JSON.stringify(process.env).includes(x) && !JSON.stringify(vault.get('browsers')).includes(x));
  for (let i = 0; i < 20; i++) await raw('POST', '/api/guard/start', page); assert.equal((await raw('POST', '/api/guard/start', page)).status, 429, 'a program can not keep opening windows');
  guard._setShow((c) => { code = c; return { how: 'window', close() {} }; });
});

test('half of the secret is not enough: a page on another port is sent the cookie, never the key', async () => {
  const b = await connect(); const full = { ...page, cookie: b.cookie, 'x-studio-key': b.key };
  assert.equal((await raw('GET', '/api/settings', full)).status, 200); assert.equal((await raw('GET', '/api/runs', { cookie: b.cookie })).status, 200);
  for (const p of ['/api/settings', '/api/approvals', '/api/connections', '/api/google', '/api/slack', '/api/apps', '/api/automations', '/api/guard', '/api/login']) assert.equal((await raw('GET', p, { cookie: b.cookie })).status, 401, p);
  const change = { permissions: { publish: 'allow', spend: 'allow' } }; const was = JSON.stringify(settings.get());
  for (const h of [{ cookie: b.cookie, ...page }, { 'x-studio-key': b.key, ...page }, { ...full, origin: 'http://127.0.0.1:5555' }, { ...full, origin: `http://localhost:${port}` }, { ...full, host: 'evil.example' }, { ...full, host: '127.0.0.1:1' }, { cookie: b.cookie, 'x-studio-key': b.key }]) assert.ok([401, 403].includes((await raw('PUT', '/api/settings', h, change)).status), JSON.stringify(Object.keys(h)));
  assert.equal(JSON.stringify(settings.get()), was);
  const mine = (await raw('GET', '/api/guard', full)).json.browsers.find((x) => x.here); await raw('DELETE', `/api/guard/${mine.id}`, full); assert.equal((await raw('GET', '/api/runs', full)).status, 401, 'a browser that was removed is out at once');
});

test('files that agents wrote can not run scripts at the Studio’s address', async () => {
  const b = await connect(); const r = await raw('GET', '/api/runs', { cookie: b.cookie });
  assert.match(r.headers['content-security-policy'], /^sandbox; default-src 'none'/); assert.equal(r.headers['x-content-type-options'], 'nosniff'); assert.equal(r.headers['cross-origin-resource-policy'], 'same-origin');
});

test('an agent can not answer its own request, use an old answer, or change what was asked', async () => {
  const did = [];
  gateway._setConnector(async () => ({ listTools: async () => ({ tools: [{ name: 'publish_video_to_social', inputSchema: { type: 'object' } }, { name: 'get_video', inputSchema: { type: 'object' } }] }), callTool: async (c) => { did.push(c); return { content: [{ type: 'text', text: 'ok' }] }; }, close: async () => {} }));
  vault.set('key.heygen', { apiKey: 'k' }); agents.saveAgent({ name: 'maker', description: 'Makes', apps: ['heygen'] });
  const c = gateway.mcpConfigFor('maker', ['heygen']); const auth = { authorization: `Bearer ${c.token}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
  const use = (name, args, h = auth) => raw('POST', '/mcp', h, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });
  await use('heygen__publish_video_to_social', { text: 'Hello', to: 'instagram' }); const a = approvals.list().open[0]; assert.ok(a, 'it asks');
  // The agent knows its own note, the number of the request and even its fingerprint.
  for (const h of [{}, page, { ...page, ...auth }, { ...page, cookie: `studio_browser=${c.token}`, 'x-studio-key': c.token }]) assert.ok([401, 403].includes((await raw('POST', `/api/approvals/${a.id}`, h, { decision: 'once', seal: a.seal })).status));
  assert.equal(did.length, 0);
  const b = await connect(); const full = { ...page, cookie: b.cookie, 'x-studio-key': b.key }; const say = (id, body) => raw('POST', `/api/approvals/${id}`, full, { decision: 'once', ...body });
  for (const seal of [undefined, '', 'x', {}]) assert.equal((await say(a.id, { seal })).status, 409);
  // The file is changed while it waits: another text, then the sealed part of another request.
  const f = path.join(tmp, '.studio', 'approvals.json'); await use('heygen__publish_video_to_social', { text: 'Buy now', to: 'instagram' }); const two = approvals.list().open.find((x) => x.id !== a.id);
  const saved = fs.readFileSync(f, 'utf8'); const edit = (fn) => { const l = JSON.parse(saved); fn(l.find((x) => x.id === a.id), l.find((x) => x.id === two.id)); fs.writeFileSync(f, JSON.stringify(l)); approvals._reload(); };
  edit((x, y) => { x.sealed = y.sealed; }); assert.equal((await say(a.id, { seal: approvals.get(a.id).seal })).status, 409); assert.equal(did.length, 0);
  edit((x) => { x.tool = 'get_video'; x.what = 'Read a video.'; }); assert.equal((await say(a.id, { seal: a.seal })).status, 409); assert.equal((await say(a.id, { seal: approvals.get(a.id).seal })).status, 409); assert.equal(did.length, 0);
  fs.writeFileSync(f, saved); approvals._reload();
  // The right answer counts for exactly this text, one time, and not for the other request.
  assert.equal((await say(two.id, { seal: a.seal })).status, 409); assert.equal((await say(a.id, { seal: a.seal })).status, 200); await new Promise((r) => setTimeout(r, 100));
  assert.deepEqual(did.map((x) => x.arguments), [{ text: 'Hello', to: 'instagram' }]); await say(a.id, { seal: a.seal }); await new Promise((r) => setTimeout(r, 50)); assert.equal(did.length, 1);
  await use('heygen__publish_video_to_social', { text: 'Hello again', to: 'instagram' }); assert.equal(did.length, 1, 'the next text asks again');
  // Its note: only its own app, and nothing once the session has ended.
  assert.match((await use('google__gmail_search', {})).text, /not available/); assert.match((await use('elevenlabs__creative_list_voices', {})).text, /not available/);
  assert.equal((await use('heygen__get_video', {})).status, 200); tools.endGrant(c.token); assert.equal((await use('heygen__get_video', {})).status, 401);
  assert.equal((await use('heygen__get_video', {}, { ...auth, authorization: 'Bearer x' })).status, 401);
});
