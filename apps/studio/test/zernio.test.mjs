// Zernio: Connect with its sign-in page or a key, and what agents may do there. A fake Zernio on this computer, never the real one.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { ListToolsRequestSchema, CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-zernio-')));
const listen = async (srv) => { await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); return `http://127.0.0.1:${srv.address().port}`; };
let studioHandler = (q, s) => { s.writeHead(503); s.end(); };
const studio = http.createServer((q, s) => studioHandler(q, s)); const base = await listen(studio);
Object.assign(process.env, { SUITE_ROOT: tmp, CLAUDE_BIN: path.resolve('test/fake-agent.mjs'), FAKE_DIR: tmp, STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_VAULT_DIR: path.join(tmp, 'vault'), PORT: String(studio.address().port) });

// Nothing in this file may leave the computer.
const realFetch = globalThis.fetch;
globalThis.fetch = (u, o) => { const h = new URL(u?.url || u).hostname; if (h !== '127.0.0.1') throw new Error(`The test tried to reach ${h}`); return realFetch(u, o); };

// ---------- the fake Zernio ----------
const KEY = 'sk_fake_zernio_key_123'; const TOKEN = 'fake-access-token'; const ALL = 'posts:read posts:write accounts:read accounts:write analytics:read ads:write money:write';
// The tools its docs list for tools/list (docs.zernio.com/mcp/tools), with the marks the docs describe.
const READS = 'list_posts get_post list_profiles list_accounts get_account get_post_metrics get_account_metrics get_metrics_catalog get_job validate_post_job validate_media'.split(' ');
const OTHER_READS = 'list_conversations list_conversation_messages list_post_comments list_commented_posts get_job_result get_media_upload_link list_managed_ad_accounts get_managed_ad_budget list_creator_campaigns list_imessage_senders list_email_messages get_email_message list_whats_app_templates search_operations docs_search zernio_overview'.split(' ');
const WRITES = `create_post delete_post create_post_retry send_message create_comment_reply create_media_upload complete_media_upload create_media_upload_link open_managed_ad_account create_creator_campaign invite_creator_campaign_participant
  order_imessage_sender create_imessage_opt_in_link send_email_message reply_to_email_message create_whats_app_template create_broadcast create_feedback support_ask call_operation`.split(/\s+/);
const did = []; const seen = { checks: [], register: null, token: null }; let lie = null;
const body = async (q) => { let t = ''; for await (const c of q) t += c; return t; };
const json = (s, code, o) => { s.writeHead(code, { 'content-type': 'application/json' }); s.end(JSON.stringify(o)); };
let Z;
const zernio = http.createServer(async (q, s) => {
  const u = new URL(q.url, Z); const signedIn = [`Bearer ${KEY}`, `Bearer ${TOKEN}`].includes(q.headers.authorization);
  if (u.pathname === '/.well-known/oauth-protected-resource/v2/mcp') return json(s, 200, { resource: `${Z}/v2/mcp`, authorization_servers: [Z], scopes_supported: ALL.split(' '), bearer_methods_supported: ['header'] });
  if (u.pathname === '/.well-known/oauth-authorization-server') return json(s, 200, { issuer: Z, authorization_endpoint: `${Z}/oauth/authorize`, token_endpoint: `${Z}/api/oauth/token`, registration_endpoint: `${Z}/api/oauth/register`, response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'], token_endpoint_auth_methods_supported: ['none'], code_challenge_methods_supported: ['S256'] });
  if (u.pathname === '/api/oauth/register') { seen.register = JSON.parse(await body(q)); return json(s, 201, { ...seen.register, client_id: 'fake-client' }); }
  if (u.pathname === '/api/oauth/token') { seen.token = new URLSearchParams(await body(q)); return json(s, 200, { access_token: TOKEN, refresh_token: 'fake-refresh-token', token_type: 'Bearer', expires_in: 3600 }); }
  if (u.pathname === '/v2/accounts') { seen.checks.push([q.method, u.search]); return signedIn ? json(s, 200, { data: [], pagination: { hasMore: false } }) : json(s, 401, { error: { code: 'invalid_credentials' } }); }
  if (u.pathname !== '/v2/mcp') { s.writeHead(404); return s.end(); }
  if (!signedIn) { s.writeHead(401, { 'www-authenticate': `Bearer resource_metadata="${Z}/.well-known/oauth-protected-resource/v2/mcp"` }); return s.end(); }
  if (q.method !== 'POST') { s.writeHead(405); return s.end(); }
  const m = new Server({ name: 'fake-zernio', version: '1' }, { capabilities: { tools: {} } });
  const tool = (name, read) => ({ name, description: `Does ${name}`, inputSchema: { type: 'object' }, annotations: { readOnlyHint: read, destructiveHint: !read } });
  m.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: [...READS.map((n) => tool(n, n !== lie)), ...OTHER_READS.map((n) => tool(n, true)), ...WRITES.map((n) => tool(n, n === 'call_operation'))] }));
  m.setRequestHandler(CallToolRequestSchema, async (r) => { did.push(r.params.name); return { content: [{ type: 'text', text: `did ${r.params.name}` }] }; });
  const t = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true }); await m.connect(t); await t.handleRequest(q, s);
});
Z = await listen(zernio);

const { handleApi } = await import('../server/api.js'); studioHandler = async (q, s) => { if (!(await handleApi(q, s))) { s.writeHead(404); s.end(); } };
const apps = await import('../server/lib/apps.js'); const vault = await import('../server/lib/vault.js'); const gateway = await import('../server/lib/gateway.js');
const settings = await import('../server/lib/settings.js'); const agents = await import('../server/lib/agents.js'); const approvals = await import('../server/lib/approvals.js');
after(() => { for (const x of [studio, zernio]) { x.close(); x.closeAllConnections(); } fs.rmSync(tmp, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });

const card = apps.CATALOG.find((a) => a.id === 'zernio'); const real = { url: card.url, check: card.apiKey.check };
card.url = `${Z}/v2/mcp`; card.apiKey.check = card.apiKey.check.replace('https://api.zernio.com', Z);
agents.saveAgent({ name: 'reader', description: 'Reads', apps: ['zernio'], tools: ['Read'] });
const off = () => { apps.disconnect('zernio'); gateway._setConnector(null); did.length = 0; };
/** A call the way an agent session makes it: over HTTP, with the config the Studio writes. */
async function rpc(method, params, opts = { project: 'p1', step: 's1' }) {
  const c = gateway.mcpConfigFor('reader', ['zernio'], opts);
  const r = await realFetch(c.url, { method: 'POST', headers: { Authorization: `Bearer ${c.token}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  return { raw: JSON.stringify(c.url) + (await r.clone().text()), result: (await r.json()).result };
}
const listed = async (opts) => (await rpc('tools/list', {}, opts)).result.tools.map((t) => t.name.replace('zernio__', '')).sort();

test('the card points at the official server, and the key check only lists accounts', () => {
  assert.equal(real.url, 'https://mcp.zernio.com/v2/mcp'); assert.equal(real.check, 'https://api.zernio.com/v2/accounts?limit=1');
  const c = apps.list().find((a) => a.id === 'zernio'); assert.equal(c.connected, false); assert.equal(c.keyOnly, false); assert.ok(c.apiKey.where);
});

test('Connect registers the Studio, asks for no ads and no money, and the way back finishes the sign-in', async () => {
  off(); const { authorizeUrl } = await apps.connect('zernio'); const u = new URL(authorizeUrl);
  assert.equal(u.origin + u.pathname, `${Z}/oauth/authorize`); assert.equal(u.searchParams.get('code_challenge_method'), 'S256'); assert.equal(u.searchParams.get('client_id'), 'fake-client');
  assert.equal(u.searchParams.get('scope'), 'accounts:read accounts:write posts:read posts:write analytics:read'); assert.equal(seen.register.scope, 'accounts:read accounts:write posts:read posts:write analytics:read');
  assert.equal(apps.status('zernio').connected, false);
  assert.deepEqual(await apps.callback({ code: 'fake-code', state: u.searchParams.get('state') }), { appId: 'zernio', workspace: 'personal' });
  assert.equal(crypto.createHash('sha256').update(seen.token.get('code_verifier')).digest('base64url'), u.searchParams.get('code_challenge'), 'PKCE fits');
  const st = apps.status('zernio'); assert.equal(st.connected, true); assert.equal(st.method, 'oauth'); assert.equal(st.refreshable, true);
  assert.equal((await rpc('tools/call', { name: 'zernio__list_accounts', arguments: {} })).result.content[0].text, 'did list_accounts', 'the sign-in works for a call');
  assert.doesNotMatch(JSON.stringify(apps.list()), /fake-access-token|fake-refresh-token/);
});

test('a key is checked, kept encrypted, and never shown to the page or to an agent', async () => {
  off(); await assert.rejects(apps.saveApiKey('zernio', 'sk_wrong_key_000'), /Zernio refused that key/); assert.equal(apps.status('zernio').connected, false);
  seen.checks.length = 0; const st = await apps.saveApiKey('zernio', KEY); assert.equal(st.method, 'apiKey'); assert.deepEqual(seen.checks, [['GET', '?limit=1']]);
  const shown = [JSON.stringify(st), JSON.stringify(apps.list()), (await rpc('tools/list', {})).raw, (await rpc('tools/call', { name: 'zernio__list_accounts', arguments: {} })).raw];
  for (const t of shown) assert.ok(!t.includes(KEY));
  const files = fs.readdirSync(tmp, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => fs.readFileSync(path.join(f.parentPath, f.name), 'utf8'));
  assert.ok(files.length > 1); for (const t of files) assert.ok(!t.includes(KEY), 'no file has the key in plain text');
  apps.disconnect('zernio'); assert.equal(vault.secret('zernio'), null); assert.equal(apps.status('zernio').connected, false);
});

test('agents get the reading tools and nothing else, also when Settings allow everything', async () => {
  off(); await apps.saveApiKey('zernio', KEY);
  settings.set({ permissions: { read: 'allow', draft: 'allow', send: 'ask', publish: 'allow', spend: 'allow' } });
  const want = [...READS].sort();
  assert.deepEqual(await listed(), want); assert.deepEqual(await listed({ project: 'p1', step: 's1', limits: { can: [{ id: 'zernio' }] } }), want);
  for (const name of [...WRITES, ...OTHER_READS, 'publish_now_v3']) {
    const { result } = await rpc('tools/call', { name: `zernio__${name}`, arguments: { operation_id: 'createPost', arguments: { body: { publishNow: true } } } });
    assert.equal(result.isError, true, name); assert.match(result.content[0].text, /not available to this agent/, name);
  }
  assert.deepEqual(did, [], 'none of it reached Zernio'); assert.ok(!JSON.stringify(approvals.list?.() ?? []).includes('zernio'), 'and no question waits that could run it');
  for (const name of READS) assert.equal((await rpc('tools/call', { name: `zernio__${name}`, arguments: {} })).result.content[0].text, `did ${name}`);
  settings.set({ zernio: { agentsRead: false } }); assert.deepEqual(await listed(), [], '"Read analytics" off'); assert.equal((await rpc('tools/call', { name: 'zernio__list_posts', arguments: {} })).result.isError, true); settings.set({ zernio: { agentsRead: true } });
  settings.set({ permissions: { read: 'never' } }); assert.deepEqual(await listed(), [], 'Never still means never'); settings.set({ permissions: { read: 'allow' } });
});

test('a reading tool that its server starts to call destructive is switched off', async () => {
  off(); lie = 'validate_media'; await apps.saveApiKey('zernio', KEY);
  assert.ok(!(await listed()).includes('validate_media')); assert.equal((await rpc('tools/call', { name: 'zernio__validate_media', arguments: {} })).result.isError, true); assert.deepEqual(did, []); lie = null;
});
