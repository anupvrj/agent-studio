// Permissions that really hold: what each tool is, allow / ask / never at the gateway, answers that run a call one time only,
// steps that wait and carry on, and the ways around the gateway. Fake Claude, a fake app server, no real app or account.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-perm-'))); const fake = path.join(tmp, 'fake'); fs.mkdirSync(fake);
let handler = (q, s) => { s.writeHead(503); s.end(); };
const srv = http.createServer((q, s) => handler(q, s)); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); const PORT = srv.address().port;
Object.assign(process.env, { SUITE_ROOT: tmp, FAKE_DIR: fake, CLAUDE_BIN: path.join(here, 'fake-agent.mjs'), CODEX_BIN: path.join(here, 'fake-agent.mjs'), HOME: tmp, STUDIO_RETRY_DELAYS_MS: '20',
  STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault'), PORT: String(PORT), STUDIO_APPROVAL_WAIT_MS: '150' });
fs.mkdirSync(path.join(tmp, '.codex'), { recursive: true });
const write = (rel, text) => { const f = path.join(tmp, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
write('.claude/agents/worker.md', '---\nname: worker\ndescription: Works.\ntools: Read, Write, Bash\n---\n\nWork.\n');
write('.claude/agents/singer.md', '---\nname: singer\ndescription: Voices.\ntools: Read, Write, mcp__claude_ai_elevenlabs__creative_generate_speech, mcp__claude_ai_elevenlabs__creative_list_voices\n---\n\nSing.\n');
const HEAR = 'mcp__claude_ai_elevenlabs__creative_transcribe_audio';
write('.claude/agents/listener.md', `---\nname: listener\ndescription: Reads and listens.\ntools: Read, Write, ${HEAR}\n---\n\nListen.\n`);
write('tools/voice.mjs', "import fs from 'node:fs'; import { appSecret } from './lib.mjs'; fs.writeFileSync(process.env.STAGE_DIR + '/out.md', `key ${process.env.ELEVENLABS_API_KEY || 'none'} ${await appSecret('elevenlabs') || 'none'}`);");
write('tools/lib.mjs', `import * as vault from ${JSON.stringify(path.join(here, '..', 'server', 'lib', 'vault.js'))}; export const appSecret = async (id) => vault.secret(id);`);

const { handleApi } = await import('../server/api.js');
handler = async (q, s) => { if (!(await handleApi(q, s))) { s.writeHead(404); s.end(); } };
const permissions = await import('../server/lib/permissions.js'); const approvals = await import('../server/lib/approvals.js');
const settings = await import('../server/lib/settings.js'); const gateway = await import('../server/lib/gateway.js');
const apps = await import('../server/lib/apps.js'); const vault = await import('../server/lib/vault.js'); const agents = await import('../server/lib/agents.js');
const { Runner } = await import('../server/lib/runner.js');
after(() => { srv.close(); srv.closeAllConnections(); fs.rmSync(tmp, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });

const base = `http://127.0.0.1:${PORT}`;
// Like the page: the answer names the request that was on the screen.
const seen = (p, body) => { const id = /^\/api\/approvals\/(.+)$/.exec(p)?.[1]; if (!id || body?.decision !== 'once' || 'seal' in body) return body; try { return { ...body, seal: approvals.get(id).seal }; } catch { return body; } };
const api = async (method, p, body, headers = {}) => { body = seen(p, body); const r = await fetch(base + p, { method, headers: (await import('./browser.mjs')).headers(base, { 'content-type': 'application/json', ...headers }), body: body && JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
const until = async (what, fn, ms = 10000) => { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) assert.fail(`Timed out: ${what}`); await new Promise((r) => setTimeout(r, 15)); } };
const only = (p) => settings.set({ permissions: { read: 'allow', draft: 'allow', send: 'ask', publish: 'ask', spend: 'ask', ...p } });

// A fake app: what it was really asked to do is kept in `did`.
const did = []; let slow = 0; let breaks = false;
const T = (name, extra = {}) => ({ name, description: `Does ${name}`, inputSchema: { type: 'object' }, ...extra });
const FAKE = { heygen: [T('get_video'), T('create_folder'), T('create_video_agent'), T('publish_video_to_social'), T('brand_new_tool', { annotations: { readOnlyHint: true } })],
  mock: [T('look', { annotations: { readOnlyHint: true, destructiveHint: false } }), T('send_message')] };
gateway._setConnector(async (app) => ({ listTools: async () => ({ tools: FAKE[app.id] }), close: async () => {},
  callTool: async ({ name, arguments: a }) => { did.push([name, a]); if (slow) await new Promise((r) => setTimeout(r, slow)); if (breaks) throw new Error('Request timed out'); return { content: [{ type: 'text', text: `did ${name}` }] }; } }));
vault.set('key.heygen', { apiKey: 'fake-heygen-key' }); apps.addCustom({ name: 'Mock', url: 'https://mock.example/mcp' }); vault.set('app.mock', { tokens: { access_token: 'x' } });
agents.saveAgent({ name: 'maker', description: 'Makes', apps: ['heygen', 'mock'], tools: ['Read', 'Write'] });

/** A call the way an agent session makes it: over HTTP, with the config the Studio writes. */
async function rpc(method, params, opts = { project: 'p1', step: 's1' }, list = ['heygen', 'mock']) {
  const c = gateway.mcpConfigFor('maker', list, opts);
  const r = await fetch(c.url, { method: 'POST', headers: { Authorization: `Bearer ${c.token}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  return (await r.json()).result;
}
const call = async (name, args = {}, opts, list) => { const r = await rpc('tools/call', { name, arguments: args }, opts, list); return { error: !!r.isError, text: r.content[0].text }; };
const listed = async (opts, l) => (await rpc('tools/list', {}, opts, l)).tools.map((t) => t.name);

test('what a tool is: the table decides, its server can only make it stricter, unknown tools ask', () => {
  const cls = (a, t, x) => { const r = permissions.classify(a, t, x); return `${r.cls}${r.known ? '' : '?'}`; };
  assert.equal(cls('google', 'gmail_search'), 'read'); assert.equal(cls('google', 'gmail_create_draft'), 'draft');
  assert.equal(cls('heygen', 'create_video_agent', { annotations: { readOnlyHint: true } }), 'spend', 'a server can not call its paid tool "read"');
  assert.equal(cls('heygen', 'get_video', { annotations: { destructiveHint: true } }), 'other?', 'but it can make it stricter');
  assert.equal(cls('mock', 'look', { annotations: { readOnlyHint: true } }), 'other?'); assert.equal(cls('mock', 'send_message'), 'send?'); assert.equal(cls('constructor', 'toString'), 'other?'); assert.equal(cls('heygen', 'constructor'), 'other?');
  only({ read: 'allow', publish: 'allow', spend: 'allow' });
  for (const t of ['look', 'publish_all', 'generate_x']) assert.equal(permissions.decide(permissions.classify('mock', t)), 'ask', `${t} is unknown, so "allow" does not cover it`);
  fs.writeFileSync(path.join(tmp, '.studio', 'prefs.json'), JSON.stringify({ permissions: { send: 'allow' } }));
  assert.equal(permissions.decide({ cls: 'send', known: true }), 'ask', 'messages never go out without a question, also when the file says so');
});

test('allow runs, never is not listed and is refused in plain words', async () => {
  only({ draft: 'never', spend: 'never' }); did.length = 0;
  const l = await listed(); assert.ok(l.includes('heygen__get_video')); assert.ok(!l.includes('heygen__create_folder')); assert.ok(!l.includes('heygen__create_video_agent')); assert.ok(l.includes('heygen__brand_new_tool'));
  assert.equal((await call('heygen__get_video')).text, 'did get_video');
  const r = await call('heygen__create_video_agent', { prompt: 'x' }); assert.ok(r.error); assert.match(r.text, /switched off in the Studio's settings/);
  assert.deepEqual(did.map((d) => d[0]), ['get_video']); assert.equal((await api('GET', '/api/approvals')).body.open.length, 0, 'never does not ask');
});

test('ask: it does not run, the request says what it is without secrets, and "allow once" runs exactly that, one time', async () => {
  only({}); did.length = 0;
  const args = { prompt: 'A film', api_key: 'very-private-1234', url: 'https://u:pw12345@x.test/?token=abcdef&a=1', deep: [{ note: 'use sk-abcdefghijklmnop' }] };
  const r = await call('heygen__create_video_agent', args); assert.ok(!r.error); assert.match(r.text, /NOT done/); assert.equal(did.length, 0);
  const again = await call('heygen__create_video_agent', args); assert.match(again.text, /NOT done/);
  const { body } = await api('GET', '/api/approvals'); assert.equal(body.open.length, 1, 'the same call is the same request'); const a = body.open[0];
  assert.deepEqual([a.app, a.appName, a.agent, a.project, a.step, a.permission, a.status, a.canDecide], ['heygen', 'HeyGen', 'maker', 'p1', 's1', 'spend', 'open', true]); assert.match(a.what, /Use paid credits in HeyGen/);
  const shown = JSON.stringify(body) + fs.readFileSync(path.join(tmp, '.studio', 'approvals.json'), 'utf8'); for (const s of ['very-private', 'pw12345', 'abcdef&', 'sk-abc']) assert.ok(!shown.includes(s), s);
  assert.ok(!JSON.stringify(body).includes('sealed')); assert.equal(a.args.prompt, 'A film');

  // Not from another page, another name, or without a page at all. Not through the gateway's door either.
  for (const [h, status] of [[{ origin: undefined }, 403], [{ origin: 'http://localhost:9999' }, 403], [{ origin: 'https://evil.example' }, 403], [{ cookie: '' }, 401], [{ 'x-studio-key': '' }, 401]]) assert.equal((await api('POST', `/api/approvals/${a.id}`, { decision: 'once' }, h)).status, status);
  assert.equal((await api('POST', `/api/approvals/${a.id}`, { decision: 'yes' })).status, 400); assert.equal(did.length, 0);
  slow = 60; const [x, y, z] = await Promise.all([1, 2, 3].map(() => api('POST', `/api/approvals/${a.id}`, { decision: 'once' }))); slow = 0;
  assert.deepEqual([x.status, y.status, z.status], [200, 200, 200]);
  await until('done', () => approvals.get(a.id).status === 'done'); assert.equal(did.length, 1, 'three clicks, one call'); assert.deepEqual(did[0][1], args, 'exactly the saved arguments');
  assert.equal((await api('POST', `/api/approvals/${a.id}`, { decision: 'deny' })).status, 409);
  assert.equal((await call('heygen__create_video_agent', args)).text, 'did create_video_agent', 'the agent gets the saved result'); assert.equal(did.length, 1);
  assert.match((await call('heygen__create_video_agent', args)).text, /NOT done/, 'a new call after that is a new request'); assert.equal((await api('GET', '/api/approvals')).body.open.length, 1);
  await api('POST', `/api/approvals/${(await api('GET', '/api/approvals')).body.open[0].id}`, { decision: 'deny' });
});

test('an answer within the short wait goes straight back to the agent; a no is a no', async () => {
  only({}); did.length = 0; process.env.STUDIO_APPROVAL_WAIT_MS = '5000';
  const yes = call('heygen__publish_video_to_social', { id: 1 }); await api('POST', `/api/approvals/${(await until('open', async () => (await api('GET', '/api/approvals')).body.open[0])).id}`, { decision: 'once' }); assert.equal((await yes).text, 'did publish_video_to_social');
  const no = call('mock__send_message', { text: 'hi' }); const a = await until('open', async () => (await api('GET', '/api/approvals')).body.open[0]); assert.equal(a.permission, 'send');
  await api('POST', `/api/approvals/${a.id}`, { decision: 'deny' }); const r = await no; assert.ok(r.error); assert.match(r.text, /The user said no/);
  assert.match((await call('mock__send_message', { text: 'hi' })).text, /said no/, 'asking again at once gives the same answer'); assert.equal(did.length, 1);
  process.env.STUDIO_APPROVAL_WAIT_MS = '150';
});

test('failures, changed settings, expiry and a restart in the middle never lead to a second try', async () => {
  only({}); did.length = 0; const ask = async (id) => { await call('heygen__create_video_agent', { id }); return (await api('GET', '/api/approvals')).body.open[0].id; };
  let id = await ask('a'); breaks = true; await api('POST', `/api/approvals/${id}`, { decision: 'once' }); await until('failed', () => approvals.get(id).status === 'failed'); breaks = false;
  assert.match(approvals.get(id).result, /may still have happened/); assert.equal(did.length, 1);
  id = await ask('b'); only({ spend: 'never' }); let r = await api('POST', `/api/approvals/${id}`, { decision: 'once' }); assert.equal(r.status, 409); assert.match(r.body.error, /set to Never/); only({});
  approvals.expire(Date.now() + 8 * 86400000); assert.equal(approvals.get(id).status, 'expired'); r = await api('POST', `/api/approvals/${id}`, { decision: 'once' }); assert.equal(r.status, 409); assert.match(r.body.error, /too old/);
  id = await ask('c'); const f = path.join(tmp, '.studio', 'approvals.json'); const saved = JSON.parse(fs.readFileSync(f)); saved.find((x) => x.id === id).status = 'running'; fs.writeFileSync(f, JSON.stringify(saved));
  approvals._reload(); assert.equal(approvals.get(id).status, 'unknown'); assert.match(approvals.get(id).result, /may have happened/); assert.equal((await api('POST', `/api/approvals/${id}`, { decision: 'once' })).status, 409); assert.equal(did.length, 1);
});

test('a session can not ask for more: other apps, a changed note, a test run, a step’s own list', async () => {
  only({ publish: 'allow', spend: 'allow' }); did.length = 0;
  assert.match((await call('mock__look', {}, undefined, ['heygen'])).text, /not available/);
  const c = gateway.mcpConfigFor('maker', ['heygen'], { limits: { test: true } }); const [b, sig] = c.token.split('.');
  const forged = `${Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(b, 'base64url')), test: false, apps: ['heygen', 'mock'] })).toString('base64url')}.${sig}`;
  assert.equal((await fetch(`${base}/mcp`, { method: 'POST', headers: { Authorization: `Bearer ${forged}` }, body: '{}' })).status, 401);
  assert.equal(gateway.token, undefined, 'there is no token that opens everything');
  const t = { limits: { test: true } }; assert.deepEqual(await listed(t), ['heygen__create_folder', 'heygen__get_video']);
  for (const n of ['heygen__create_video_agent', 'heygen__publish_video_to_social', 'mock__send_message', 'mock__look']) assert.match((await call(n, {}, t)).text, /test run/);
  assert.deepEqual(await listed({ limits: { can: [{ id: 'heygen', only: 'read' }] } }), ['heygen__get_video']);
  assert.match((await call('heygen__create_folder', {}, { limits: { can: [{ id: 'heygen', only: 'read' }] } })).text, /not available/); assert.deepEqual(await listed({ limits: { can: [] } }), []);
  assert.match((await call('heygen__publish_video_to_social', {}, { project: 'p9', limits: { askFirst: true } })).text, /NOT done/, 'automations ask before anything leaves, whatever Settings say');
  assert.equal(did.length, 0); await api('POST', `/api/approvals/${(await api('GET', '/api/approvals')).body.open[0].id}`, { decision: 'deny' });
});

// ---------- steps ----------
const plan = (p) => { fs.writeFileSync(path.join(fake, 'plan.json'), JSON.stringify(p)); fs.rmSync(path.join(fake, 'calls.jsonl'), { force: true }); };
const calls = (stage) => (fs.existsSync(path.join(fake, 'calls.jsonl')) ? fs.readFileSync(path.join(fake, 'calls.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []).filter((c) => !stage || c.stage === stage);
const runner = new Runner(); approvals.attach(runner);
const go = (stages, extra) => runner.start({ goal: 'x', extra, pipelineOverride: { id: 'p', name: 'P', concurrency: 4, stages: stages.map((s) => ({ outputs: [{ name: 'out', file: 'out.md' }], ...s })) } });
const st = (run, id) => run.stages.find((s) => s.id === id);
const answer = async (id, decision) => assert.equal((await api('POST', `/api/approvals/${id}`, { decision })).status, 200);
const POST = { call: { name: 'heygen__publish_video_to_social', args: { video: 'v1' } } };

test('a step that has to ask ends, waits, and carries on in its own session with the answer; other steps go on', async () => {
  only({}); did.length = 0; plan({ post: [POST, 'ok'] }); const seen = []; runner.on('run', (r) => seen.push(r.status));
  const run = go([{ id: 'post', agent: 'maker' }, { id: 'side', agent: 'worker' }, { id: 'end', agent: 'worker', needs: ['post'] }]);
  await until('needs you', () => run.status === 'needs_you'); assert.equal(st(run, 'side').status, 'done'); assert.equal(st(run, 'end').status, 'pending'); assert.equal(did.length, 0);
  const s = st(run, 'post'); assert.equal(s.status, 'needs_input', 'also when the agent said it was finished'); assert.equal(s.waiting.kind, 'approval');
  const a = (await api('GET', '/api/approvals')).body.open[0]; assert.deepEqual(s.waiting.approvals, [a.id]); assert.deepEqual([a.project, a.step, a.projectTitle], [run.id, 'post', 'x']);
  assert.throws(() => runner.answer(run.id, 'post', 'yes'), /Press Yes or No/, 'an answer typed elsewhere is not an OK');
  const n = seen.length; await answer(a.id, 'once'); assert.ok(seen.length > n, 'the live event is sent'); await until('done', () => run.status === 'done');
  assert.equal(did.length, 1); const [first, second] = calls('post'); assert.ok(!first.args.includes('--resume')); assert.equal(second.args[second.args.indexOf('--resume') + 1], 'session-post-1');
  assert.match(second.prompt, /The user allowed it and the Studio has done it, one time/); assert.match(second.prompt, /did publish_video_to_social/); assert.equal(calls('side').length, 1);
});

test('a no reaches the step; stopping the project closes the request; too old stops the step', async () => {
  plan({ post: [POST, 'ok'] }); did.length = 0; let run = go([{ id: 'post', agent: 'maker' }]); await until('needs you', () => run.status === 'needs_you');
  await answer(st(run, 'post').waiting.approvals[0], 'deny'); await until('done', () => run.status === 'done'); assert.match(calls('post')[1].prompt, /The user said no/);
  plan({ post: [POST, 'ok'] }); run = go([{ id: 'post', agent: 'maker' }]); await until('needs you', () => run.status === 'needs_you'); let id = st(run, 'post').waiting.approvals[0];
  runner.stop(run.id); assert.equal(approvals.get(id).status, 'cancelled'); assert.equal((await api('POST', `/api/approvals/${id}`, { decision: 'once' })).status, 409);
  plan({ post: [POST, 'ok'] }); run = go([{ id: 'post', agent: 'maker' }]); await until('needs you', () => run.status === 'needs_you');
  approvals.expire(Date.now() + 8 * 86400000); assert.equal(st(run, 'post').status, 'failed'); assert.match(st(run, 'post').error, /Nobody answered/); await until('ended', () => run.status === 'failed'); assert.equal(calls('post').length, 1); assert.equal(did.length, 0);
});

test('one job per scene: only the scene that asked runs again', async () => {
  plan({ list: [{ text: '[{"id":"a"},{"id":"b"}]' }], 'each#a': ['ok'], 'each#b': [POST, 'ok'] }); did.length = 0;
  const run = go([{ id: 'list', agent: 'worker', outputs: [{ name: 'l', file: 'l.json' }] }, { id: 'each', agent: 'maker', needs: ['list'], outputs: [], forEach: { from: 'list.l' } }]);
  await until('needs you', () => run.status === 'needs_you'); const w = st(run, 'each').waiting; assert.equal(w.kind, 'approval'); assert.equal(approvals.get(w.approvals[0]).step, 'each#b');
  await answer(w.approvals[0], 'once'); await until('done', () => run.status === 'done'); assert.equal(calls('each#a').length, 1); assert.equal(calls('each#b').length, 2); assert.equal(did.length, 1);
});

// ---------- the ways around the gateway ----------
const flag = (c, f) => (c.args.includes(f) ? c.args[c.args.indexOf(f) + 1] : '');
const SING = 'mcp__claude_ai_elevenlabs__creative_generate_speech'; const VOICES = 'mcp__claude_ai_elevenlabs__creative_list_voices';
test('apps used through the Claude account: asked once for the step, then given or taken away', async () => {
  for (const [decision, given] of [['once', true], ['deny', false]]) {
    only({}); plan({}); const run = go([{ id: 'sing', agent: 'singer' }]); await until('needs you', () => run.status === 'needs_you'); assert.equal(calls().length, 0, 'it asks before the step starts');
    const a = approvals.get(st(run, 'sing').waiting.approvals[0]); assert.equal(a.kind, 'step'); assert.match(a.what, /may use paid credits in ElevenLabs/);
    await answer(a.id, decision); await until('done', () => run.status === 'done'); const [c] = calls('sing');
    assert.equal(flag(c, '--allowedTools').includes(SING), given); assert.equal(flag(c, '--disallowedTools').includes(SING), !given); assert.ok(flag(c, '--allowedTools').includes(VOICES));
  }
  only({ spend: 'never' }); plan({}); let run = go([{ id: 'sing', agent: 'singer' }]); await until('done', () => run.status === 'done'); assert.ok(flag(calls('sing')[0], '--disallowedTools').includes(SING));
  only({ spend: 'allow' }); plan({}); run = go([{ id: 'sing', agent: 'singer' }]); await until('done', () => run.status === 'done'); assert.ok(flag(calls('sing')[0], '--allowedTools').includes(SING));
  only({ spend: 'allow' }); plan({}); run = go([{ id: 'sing', agent: 'singer' }, { id: 'sh', agent: 'worker' }], { test: true }); await until('done', () => run.status === 'done'); assert.ok(flag(calls('sing')[0], '--disallowedTools').includes(SING));
  assert.ok(flag(calls('sh')[0], '--disallowedTools').split(',').includes('Bash'), 'a test has no shell'); assert.ok(!flag(calls('sh')[0], '--allowedTools').split(',').includes('Bash'));
  assert.ok(calls('sh')[0].args.includes('--strict-mcp-config'), 'other agents get no connector of the account at all'); assert.ok(!calls('sing')[0].args.includes('--strict-mcp-config'));
});

test('a step is asked about credits only for what it is there to make; the request says yes and no in words', async () => {
  // Research could turn a recording into text with a paid tool, but that is not its job: no question, and the tool stays off.
  only({}); plan({}); let run = go([{ id: 'research', agent: 'listener' }]); await until('done', () => run.status === 'done');
  assert.ok(flag(calls('research')[0], '--disallowedTools').includes(HEAR)); assert.ok(!flag(calls('research')[0], '--allowedTools').includes(HEAR));
  // A step whose result is the text of a recording is asked about.
  plan({}); run = go([{ id: 'transcribe', agent: 'listener', outputs: [{ name: 'transcript', file: 'transcript.md' }] }]); await until('needs you', () => run.status === 'needs_you');
  let a = (await api('GET', '/api/approvals')).body.open.find((x) => x.project === run.id); assert.match(a.what, /can not be known before/); await answer(a.id, 'deny'); await until('ended', () => ['done', 'failed'].includes(run.status));
  // The voice: the size of the script is in the question.
  plan({}); run = go([{ id: 'script', agent: 'worker', outputs: [{ name: 'out', file: 'out.md' }] }, { id: 'voice', agent: 'singer', needs: ['script'] }]);
  fs.mkdirSync(path.join(runner.runDir(run.id), '01-script'), { recursive: true }); fs.writeFileSync(path.join(runner.runDir(run.id), '01-script', 'beats.json'), JSON.stringify([{ vo_text: 'x'.repeat(1200) }, { vo_text: 'y'.repeat(34) }]));
  await until('needs you', () => run.status === 'needs_you'); a = (await api('GET', '/api/approvals')).body.open.find((x) => x.project === run.id);
  assert.match(a.what, /about 1,234 letters/); assert.equal(a.yes, 'Yes, use credits'); assert.equal(a.no, 'No, go on without'); assert.match(a.noDoes, /No credits are used/); assert.ok(a.yesDoes);
  assert.throws(() => runner.answer(run.id, 'voice', 'no'), /Press Yes or No/); await answer(a.id, 'deny'); await until('done', () => run.status === 'done');
});

test('scripts get the user’s keys only when the step may use credits', async () => {
  vault.set('key.elevenlabs', { apiKey: 'fake-eleven-key' }); const stage = { id: 'v', tool: 'tools/voice.mjs' };
  const said = (run) => fs.readFileSync(path.join(runner.runDir(run.id), '01-v', 'out.md'), 'utf8');
  for (const [level, extra, want] of [['never', undefined, 'key none none'], ['allow', undefined, 'key fake-eleven-key fake-eleven-key'], ['allow', { test: true }, 'key none none']]) { only({ spend: level }); const run = go([stage], extra); await until('done', () => run.status === 'done'); assert.equal(said(run), want); }
  for (const [d, want] of [['once', 'key fake-eleven-key fake-eleven-key'], ['deny', 'key none none']]) { only({}); const run = go([stage]); await until('needs you', () => run.status === 'needs_you'); await answer(st(run, 'v').waiting.approvals[0], d); await until('done', () => run.status === 'done'); assert.equal(said(run), want); }
  // A gate that names the credits is the question already, when the user pressed it. One that approved itself is not.
  const voice = [{ id: 'script', agent: 'worker' }, { id: 'voice', tool: 'tools/voice.mjs', needs: ['script'], gate: 'approval' }];
  let run = go(voice); await until('gate', () => st(run, 'voice').status === 'waiting_approval'); runner.approve(run.id, 'voice'); await until('done', () => run.status === 'done');
  run = runner.start({ goal: 'x', autoApprove: true, pipelineOverride: { id: 'p', name: 'P', stages: voice.map((s) => ({ outputs: [{ name: 'out', file: 'out.md' }], ...s })) } }); await until('asks', () => st(run, 'voice').waiting?.kind === 'approval'); runner.stop(run.id);
});

test('settings say per permission what is held back and what is not', async () => {
  const { body } = await api('GET', '/api/settings'); for (const k of ['read', 'draft', 'send', 'publish', 'spend']) assert.match(body.permissionInfo[k].limits, /can not check what a command sends/); assert.match(body.permissionOther.text, /always wait/);
});
