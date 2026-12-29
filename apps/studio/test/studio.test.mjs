// Smoke tests for the provider gate, vault, app OAuth discovery and the tool gateway.
// Run: node --test test/  (uses a temp workspace, a fake `claude`, and a file vault key; no paid calls).
// The HeyGen test talks to https://mcp.heygen.com (discovery + client registration) and stops at the authorization URL.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-test-'));
const stateFile = path.join(tmp, 'claude-state');
fs.writeFileSync(stateFile, 'out');
Object.assign(process.env, {
  SUITE_ROOT: tmp, CLAUDE_BIN: path.join(here, 'fake-claude.sh'), FAKE_CLAUDE_STATE: stateFile,
  STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault'), PORT: '0',
});

const listen = (handler) => new Promise((resolve) => { const s = http.createServer(handler).listen(0, '127.0.0.1', () => resolve(s)); });
const base = (s) => `http://127.0.0.1:${s.address().port}`;

test('vault: AES-256-GCM round trip, tamper check, file key mode 600, nothing in plain text', async () => {
  const vault = await import('../server/lib/vault.js');
  vault.set('key.demo', { apiKey: 'sk-demo-123456' });
  assert.equal(vault.secret('demo'), 'sk-demo-123456');
  const raw = fs.readFileSync(path.join(tmp, '.studio', 'vault', 'key.demo.enc'), 'utf8');
  assert.ok(!raw.includes('sk-demo'), 'ciphertext must not contain the key');
  const box = JSON.parse(raw);
  assert.equal(box.alg, 'A256GCM');
  const keyFile = path.join(tmp, '.studio', 'vault', '.key');
  assert.equal(fs.statSync(keyFile).mode & 0o777, 0o600);
  assert.equal(vault.info().keySource, 'file');
  // Flip one byte: GCM must refuse it.
  const bad = { ...box, data: Buffer.from(Buffer.from(box.data, 'base64').map((b, i) => (i === 0 ? b ^ 1 : b))).toString('base64') };
  assert.throws(() => vault.decrypt(bad));
  // Legacy secrets.json moves into the vault and the plain file goes away.
  fs.writeFileSync(path.join(tmp, '.studio', 'secrets.json'), JSON.stringify({ elevenlabsApiKey: 'el-legacy-key' }));
  assert.deepEqual(vault.migrateLegacySecrets().moved, ['elevenlabs']);
  assert.equal(vault.secret('elevenlabs'), 'el-legacy-key');
  assert.ok(!fs.existsSync(path.join(tmp, '.studio', 'secrets.json')));
  // The tool-step helper (steps/lib/secrets.mjs) reads it through the vault.
  const { appSecret } = await import('../../../steps/lib/secrets.mjs');
  delete process.env.ELEVENLABS_API_KEY;
  assert.equal(await appSecret('elevenlabs', tmp), 'el-legacy-key');
});

test('provider gate: signed out refuses chats and runs with 401; sign-in is seen after the cache is busted', async () => {
  const { handleApi } = await import('../server/api.js');
  const providers = await import('../server/lib/providers.js');
  const srv = await listen(async (req, res) => { if (!(await handleApi(req, res))) { res.writeHead(404); res.end(); } });
  const call = async (method, p, body) => {
    const r = await fetch(base(srv) + p, { method, headers: (await import('./browser.mjs')).headers(base(srv), body ? { 'content-type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json() };
  };
  try {
    providers.bust();
    let r = await call('GET', '/api/auth/state');
    assert.equal(r.body.signedIn, false);
    const chat = (await call('POST', '/api/chats', {})).body;
    fs.rmSync(`${stateFile}.calls`, { force: true });
    r = await call('POST', `/api/chats/${chat.id}/messages`, { text: 'Make a reel about resumes' });
    assert.equal(r.status, 401);
    assert.equal(r.body.signedOut, true);
    assert.match(r.body.error, /signed out of Claude/);
    assert.ok(!fs.existsSync(`${stateFile}.calls`), 'no claude session may start while signed out');
    const saved = (await call('GET', `/api/chats/${chat.id}`)).body;
    assert.equal(saved.messages.length, 0, 'a refused message is not saved or answered');
    // A run is refused for the connections its own steps need, so this one needs a real pipeline.
    fs.mkdirSync(path.join(tmp, 'pipelines'), { recursive: true }); fs.mkdirSync(path.join(tmp, '.claude/agents'), { recursive: true });
    fs.writeFileSync(path.join(tmp, '.claude/agents/worker.md'), '---\nname: worker\ndescription: Works.\n---\n\nWork.\n');
    fs.writeFileSync(path.join(tmp, 'pipelines/x.yaml'), 'id: x\nname: X\nstages:\n  - id: a\n    agent: worker\n');
    r = await call('POST', '/api/runs', { pipelineId: 'x', goal: 'y' });
    assert.equal(r.status, 401); assert.equal(r.body.connection, 'claude-plan'); assert.deepEqual(r.body.steps, ['a']);
    r = await call('POST', '/api/agents/draft', { goal: 'x' });
    assert.equal(r.status, 401);

    // Sign in (outside the Studio): the 30 s cache still says signed out until it is busted, as login/logout do.
    fs.writeFileSync(stateFile, 'in');
    assert.equal((await call('GET', '/api/auth/state')).body.signedIn, false, 'cached for 30 s');
    providers.bust('claude');
    assert.equal((await call('GET', '/api/auth/state')).body.signedIn, true);
    assert.equal(providers.known('claude'), true);

    // Sign out through the Studio busts the cache at once.
    await call('POST', '/api/account/logout');
    assert.equal((await call('GET', '/api/auth/state')).body.signedIn, false);
    assert.equal(providers.known('claude'), false);
  } finally { srv.close(); }
});

test('runner gate: a new step of a running run does not start while signed out', async () => {
  const { Runner } = await import('../server/lib/runner.js');
  const r = new Runner();
  r.gate = () => false;
  const run = { id: 'gate-test', status: 'running', costUsd: 0, pipeline: { stages: [{ id: 'a' }], concurrency: 1 }, stages: [{ id: 'a', agent: 'nobody', status: 'pending', needs: [], folder: '01-a' }] };
  fs.mkdirSync(path.join(r.runDir(run.id), 'logs'), { recursive: true });
  r.tick(run);
  assert.equal(run.stages[0].status, 'needs_input', 'it waits, it does not fail'); assert.equal(run.status, 'needs_you');
  assert.equal(run.stages[0].signedOut, 'claude'); assert.equal(run.stages[0].waiting.connection, 'claude-plan');
  assert.match(run.stages[0].questions[0].text, /Claude is not connected/);
});

test('OAuth discovery for HeyGen: registration + PKCE, stops at the authorization URL', { timeout: 60000 }, async () => {
  const apps = await import('../server/lib/apps.js');
  const vault = await import('../server/lib/vault.js');
  const r = await apps.connect('heygen');
  assert.ok(r.authorizeUrl, 'an authorization URL comes back');
  const u = new URL(r.authorizeUrl);
  assert.equal(u.protocol, 'https:');
  assert.equal(u.searchParams.get('response_type'), 'code');
  assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
  assert.ok(u.searchParams.get('code_challenge'));
  assert.ok(u.searchParams.get('state'));
  assert.ok(u.searchParams.get('client_id'));
  assert.equal(u.searchParams.get('redirect_uri'), 'http://localhost:0/api/apps/callback'); // PORT=0 in tests
  const entry = vault.get('app.heygen');
  assert.ok(entry.client?.client_id, 'dynamic client registration saved in the vault');
  assert.ok(entry.verifier, 'PKCE verifier kept for the callback');
  assert.equal(apps.status('heygen').connected, false);
  console.log(`    HeyGen authorize URL host: ${u.host}${u.pathname}`);
  apps.disconnect('heygen');
});

test('tool gateway: lists and calls a mocked app’s tools, prefixed, behind its token', async () => {
  const { McpServer } = await import('@modelcontextprotocol/sdk/server/mcp.js');
  const { StreamableHTTPServerTransport } = await import('@modelcontextprotocol/sdk/server/streamableHttp.js');
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
  const { StreamableHTTPClientTransport } = await import('@modelcontextprotocol/sdk/client/streamableHttp.js');
  const { z } = await import('zod');
  const apps = await import('../server/lib/apps.js');
  const vault = await import('../server/lib/vault.js');
  const gateway = await import('../server/lib/gateway.js');
  const { handleApi } = await import('../server/api.js');

  let sawAuth = null;
  const mock = await listen(async (req, res) => {
    sawAuth = req.headers.authorization;
    const s = new McpServer({ name: 'mock', version: '1.0.0' });
    s.tool('echo', 'Echo text back', { text: z.string() }, async ({ text }) => ({ content: [{ type: 'text', text: `echo:${text}` }] }));
    const t = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => { t.close(); s.close(); });
    await s.connect(t); await t.handleRequest(req, res);
  });
  const studio = await listen(async (req, res) => { if (!(await handleApi(req, res))) { res.writeHead(404); res.end(); } });
  try {
    const { id } = apps.addCustom({ name: 'Mock', url: `${base(mock)}/mcp` });
    vault.set(`app.${id}`, { tokens: { access_token: 'mock-token', token_type: 'bearer' }, method: 'oauth', tokenSavedAt: Date.now() });

    const noToken = await fetch(`${base(studio)}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    assert.equal(noToken.status, 401, 'the gateway needs its token');

    (await import('../server/lib/agents.js')).saveAgent({ name: 'demo-agent', description: 'Shows the gateway', apps: [id] });
    const client = new Client({ name: 'test', version: '1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(`${base(studio)}/mcp?apps=${id}`), { requestInit: { headers: { Authorization: `Bearer ${(await import('../server/lib/google/tools.js')).grantFor('demo-agent', null, { apps: [id] })}` } } }));
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((t) => t.name), ['mock__echo']);
    // A tool the Studio does not know waits for the user's OK, given on a page of the Studio.
    const asked = client.callTool({ name: 'mock__echo', arguments: { text: 'hi' } });
    let open = []; for (let i = 0; i < 100 && !open.length; i++) { await new Promise((r) => setTimeout(r, 20)); open = (await (await fetch(`${base(studio)}/api/approvals`, { headers: (await import('./browser.mjs')).headers(base(studio)) })).json()).open; }
    assert.equal(sawAuth && open[0].tool, 'echo');
    await fetch(`${base(studio)}/api/approvals/${open[0].id}`, { method: 'POST', headers: (await import('./browser.mjs')).headers(base(studio), { 'content-type': 'application/json' }), body: JSON.stringify({ decision: 'once', seal: open[0].seal }) });
    const out = await asked;
    assert.equal(out.content[0].text, 'echo:hi');
    assert.equal(sawAuth, 'Bearer mock-token', 'the app gets the vault token, never the agent');
    const denied = await client.callTool({ name: 'heygen__anything', arguments: {} });
    assert.equal(denied.isError, true, 'apps outside the allowlist are refused');
    await client.close();

    const cfg = gateway.mcpConfigFor('demo-agent', [id]);
    assert.equal(fs.statSync(cfg.file).mode & 0o777, 0o600);
    assert.equal(JSON.parse(fs.readFileSync(cfg.file, 'utf8')).mcpServers.studio.type, 'http');
  } finally { mock.close(); studio.close(); }
});

// api.js starts the scheduler and timers; end the process once the tests are done.
test.after(() => setTimeout(() => process.exit(process.exitCode || 0), 200).unref?.());
