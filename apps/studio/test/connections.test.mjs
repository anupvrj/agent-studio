// The AI connections: each one alone, a clean environment for each program, backups, steps that wait, and the routes.
// Run: npm test. Stand-ins only (fake-agent.mjs, a small server for OpenRouter, a stubbed key check): nothing leaves this Mac.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-connections-')));
const fake = path.join(tmp, 'fake'); const home = path.join(tmp, 'home');
const bin = path.join(here, 'fake-agent.mjs'); fs.chmodSync(bin, 0o755);
const write = (rel, text) => { const f = path.join(tmp, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); return f; };
const K = { anthropic: 'sk-ant-test-000111', openai: 'sk-oai-test-000222', openrouter: 'sk-or-test-000333' };

// The user's own Codex sign-in, which the Studio must never touch.
const mine = write('home/.codex/auth.json', '{"tokens":"A-own-sign-in"}'); fs.mkdirSync(fake);
const ownFiles = () => fs.readdirSync(path.dirname(mine)).map((f) => [f, fs.readFileSync(path.join(path.dirname(mine), f), 'utf8'), fs.statSync(path.join(path.dirname(mine), f)).mtimeMs]);
const before = ownFiles();

const answer = '<<<FILE a.md>>>\n# web\n<<<END FILE>>>\n<<<FILE handoff.json>>>\n{"status":"ok","summary":"Web"}\n<<<END FILE>>>';
let asked = 0;
const server = http.createServer(async (q, r) => {
  let body = ''; for await (const c of q) body += c;
  if (q.headers.authorization !== `Bearer ${K.openrouter}`) { r.writeHead(401, { 'Content-Type': 'application/json' }); return r.end('{"error":{"message":"no"}}'); }
  if (q.url === '/key') { r.writeHead(200, { 'Content-Type': 'application/json' }); return r.end('{"data":{"limit_remaining":10}}'); }
  asked += 1; r.writeHead(200, { 'Content-Type': 'text/event-stream' });
  r.end(`data: ${JSON.stringify({ model: JSON.parse(body).model, choices: [{ delta: { content: answer }, finish_reason: 'stop' }], usage: { prompt_tokens: 100, completion_tokens: 10, cost: 0.5 } })}\n\ndata: [DONE]\n\n`);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r)); test.after(() => server.close());
const STRAY = { OPENAI_API_KEY: 'stray-openai', OPENAI_BASE_URL: 'http://stray', CODEX_API_KEY: 'stray-codex', CODEX_HOME: path.join(tmp, 'stray-codex'), ANTHROPIC_API_KEY: 'stray-anthropic', ANTHROPIC_AUTH_TOKEN: 'stray-token', ANTHROPIC_BASE_URL: 'http://stray',
  OPENROUTER_API_KEY: 'stray-or', GEMINI_API_KEY: 'stray-gemini', GOOGLE_API_KEY: 'stray-google' };
Object.assign(process.env, STRAY, { HOME: home, SUITE_ROOT: tmp, FAKE_DIR: fake, CLAUDE_BIN: bin, CODEX_BIN: bin, GEMINI_BIN: path.join(tmp, 'no-gemini'), STUDIO_RETRY_DELAYS_MS: '20', STUDIO_SESSION_CAPS: '{"all":8}',
  STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault'), OPENROUTER_URL: `http://127.0.0.1:${server.address().port}`, PORT: '0' });

const OLD_MD = '---\nname: worker\ndescription: Does the work.\ntools: Read, Write\nmodel: opus\n---\n\nWork carefully.\n';
const OLD_YAML = 'id: old\nname: Old reel\nstages:\n  - id: a\n    agent: worker\n    outputs: [{ name: main, file: a.md }]\n    model: { provider: codex, id: gpt-6.3-astra }\n    fallback: { provider: claude, id: sonnet }\n  - { id: b, agent: worker, needs: [a], outputs: [{ name: main, file: b.md }] }\n';
const oldMd = write('.claude/agents/worker.md', OLD_MD); const oldYaml = write('pipelines/old.yaml', OLD_YAML);
write('tools/env.mjs', "import fs from 'node:fs'; import path from 'node:path';\nfs.writeFileSync(path.join(process.env.STAGE_DIR, 'env.md'), JSON.stringify(process.env)); fs.writeFileSync(path.join(process.env.STAGE_DIR, 'handoff.json'), '{\"status\":\"ok\"}');\n");
// A key from before connections existed.
const vault = await import('../server/lib/vault.js'); vault.set('key.openai', { apiKey: K.openai });

// The two key checks go to the real services, so they are stubbed. Everything else must stay on this Mac.
const real = globalThis.fetch; const good = { 'https://api.anthropic.com/v1/models?limit=1': (h) => h['x-api-key'] === K.anthropic, 'https://api.openai.com/v1/models': (h) => h.Authorization === `Bearer ${K.openai}` };
globalThis.fetch = (url, o) => { const u = String(url); if (good[u]) return Promise.resolve(new Response('{}', { status: good[u](o.headers) ? 200 : 401 })); assert.match(u, /^http:\/\/127\.0\.0\.1:/); return real(url, o); };

const { handleApi } = await import('../server/api.js');
const { Runner } = await import('../server/lib/runner.js');
const connections = await import('../server/lib/connections.js');
const providers = await import('../server/lib/providers.js');
const settings = await import('../server/lib/settings.js');
const agents = await import('../server/lib/agents.js');
const pipelines = await import('../server/lib/pipelines.js');
const ledger = await import('../server/lib/ledger.js');
const api = http.createServer(async (q, r) => { if (!(await handleApi(q, r))) { r.writeHead(404); r.end('{}'); } });
await new Promise((r) => api.listen(0, '127.0.0.1', r)); test.after(() => api.close());
let said = '';
const call = async (method, p, body) => { const r = await real(`http://127.0.0.1:${api.address().port}${p}`, { method, headers: { ...(await import('./browser.mjs')).headers(`http://127.0.0.1:${api.address().port}`), 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }); const t = await r.text(); said += t; return { status: r.status, body: JSON.parse(t) }; };

const flag = (f, on = true) => (on ? fs.writeFileSync(path.join(fake, f), '') : fs.rmSync(path.join(fake, f), { force: true }));
const plan = (p = {}) => { fs.writeFileSync(path.join(fake, 'plan.json'), JSON.stringify(p)); fs.rmSync(path.join(fake, 'calls.jsonl'), { force: true }); };
const calls = (stage) => { try { return fs.readFileSync(path.join(fake, 'calls.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((c) => c.stage === stage); } catch { return []; } };
const until = async (what, fn, ms = 10000) => { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) assert.fail(`Timed out waiting for: ${what}`); await new Promise((r) => setTimeout(r, 15)); } };
const st = (run, id) => run.stages.find((s) => s.id === id);
const step = (id, over = {}) => ({ id, agent: 'worker', outputs: [{ name: 'main', file: `${id}.md` }], ...over });
const fresh = async () => { connections.bust(); await connections.list(); };
const start = async (stages) => { const runner = new Runner(); runner.gate = providers.known; await fresh(); return { runner, run: runner.start({ goal: 'x', pipelineOverride: { id: 'p', name: 'P', concurrency: 6, stages } }) }; };
const rest = (run) => until(`the run to stop (${run.stages.map((s) => `${s.id}=${s.status}`)})`, () => run.status !== 'running');
const go = async (stages) => { const x = await start(stages); await rest(x.run); return x; };
const ready = async () => Object.fromEntries((await call('GET', '/api/connections?fresh=1')).body.map((c) => [c.id, c.status]));
const signInPlan = async (id) => { const { body } = await call('POST', `/api/connections/${id}/signin`, {}); assert.ok(body.jobId, JSON.stringify(body)); return until('sign-in', async () => { const j = (await call('GET', `/api/connections/jobs/${body.jobId}`)).body; return j.done && j; }); };

test('a key saved before connections existed is the OpenAI key connection, and never the plan', async () => {
  flag('codex-out');
  const r = await ready();
  assert.deepEqual([r['openai-key'], r['codex-plan'], r['claude-plan'], r['claude-key'], r['openrouter-key'], r.gemini], ['ready', 'off', 'ready', 'off', 'off', 'off']);
});

test('sign in: one at a time, a bad key is not saved, and Codex signs in to the Studio folder only', async () => {
  assert.equal((await call('POST', '/api/connections/claude-key/signin', { apiKey: 'sk-ant-wrong-9' })).status, 400); assert.equal(vault.has('key.anthropic'), false);
  assert.equal((await call('POST', '/api/connections/claude-key/signin', { apiKey: K.anthropic })).body.ok, true);
  assert.equal((await call('POST', '/api/connections/openrouter-key/signin', { apiKey: K.openrouter })).body.ok, true);
  const j = await signInPlan('codex-plan'); assert.equal(j.ok, true); assert.match(j.url, /^https:\/\/auth\.openai\.com/); assert.equal(j.connection, 'codex-plan');
  const r = await ready(); assert.deepEqual(Object.values(r).filter((x) => x === 'ready').length, 5);
  const dir = path.join(tmp, '.studio/codex'); assert.equal(fs.statSync(dir).mode & 0o777, 0o700); assert.ok(fs.existsSync(path.join(dir, 'auth.json')));
  assert.deepEqual(ownFiles(), before);
});

test('every program gets its own account only, whatever the shell holds', async () => {
  plan();
  const { runner, run } = await go([step('plan'), step('key', { modelRef: 'claude-key/claude-haiku-5-5' }), step('codex', { modelRef: 'codex-plan/gpt-6.3-astra' }), step('oai', { modelRef: 'openai-key/gpt-6.3-astra' }), { id: 'env', tool: 'tools/env.mjs', outputs: [{ name: 'main', file: 'env.md' }] }]);
  assert.equal(run.status, 'done', JSON.stringify(run.stages.map((s) => s.error)));
  const env = (id) => calls(id)[0].env;
  assert.deepEqual(env('plan'), {});
  assert.deepEqual(env('key'), { ANTHROPIC_API_KEY: K.anthropic, CLAUDE_CONFIG_DIR: path.join(tmp, '.studio/claude-key') });
  assert.deepEqual(env('codex'), { CODEX_HOME: path.join(tmp, '.studio/codex') });
  assert.deepEqual(env('oai'), { CODEX_HOME: path.join(tmp, '.studio/openai-key'), OPENAI_API_KEY: K.openai, CODEX_API_KEY: K.openai });
  const tool = fs.readFileSync(path.join(runner.runDir(run.id), st(run, 'env').folder, 'env.md'), 'utf8'); assert.ok(!/stray/.test(tool.replace(/"_":"[^"]*"/, '')), 'nor does a script');
  // The same model on two accounts: same name, another payer.
  assert.deepEqual([st(run, 'codex').used, st(run, 'codex').paid, st(run, 'oai').used, st(run, 'oai').paid], ['codex-plan/gpt-6.3-astra', false, 'openai-key/gpt-6.3-astra', true]);
  const lines = ledger.entries(runner.runDir(run.id)); const line = (x) => lines.find((l) => l.stage === x);
  assert.deepEqual([line('oai').connection, line('oai').billing, line('codex').connection, line('codex').billing], ['openai-key', 'api', 'codex-plan', 'plan']);
  assert.equal(st(run, 'plan').asked, 'claude-plan/opus'); assert.equal(st(run, 'plan').backupUsed, false);
});

test('each one signed out: only that one changes, and the user’s own Codex sign-in stays', async () => {
  const all = ['claude-plan', 'claude-key', 'codex-plan', 'openai-key', 'openrouter-key'];
  const ref = { 'claude-plan': 'claude-plan/opus', 'claude-key': 'claude-key/opus', 'codex-plan': 'codex-plan/gpt-6-luna', 'openai-key': 'openai-key/gpt-6-luna', 'openrouter-key': 'openrouter-key/openai/gpt-6.3-astra' };
  const back = { 'claude-plan': async () => { flag('claude-out', false); }, 'codex-plan': () => signInPlan('codex-plan'), 'claude-key': () => call('POST', '/api/connections/claude-key/signin', { apiKey: K.anthropic }), 'openai-key': () => call('POST', '/api/connections/openai-key/signin', { apiKey: K.openai }), 'openrouter-key': () => call('POST', '/api/connections/openrouter-key/signin', { apiKey: K.openrouter }) };
  for (const id of all) {
    assert.equal((await call('POST', `/api/connections/${id}/signout`)).status, 200);
    const r = await ready(); for (const x of all) assert.equal(r[x], x === id ? 'off' : 'ready', `${id} out, ${x}`);
    plan();
    const { run } = await go(all.map((x) => step(x === 'openrouter-key' ? 'a' : x, { modelRef: ref[x], backupRef: 'none' })));
    for (const x of all) assert.equal(st(run, x === 'openrouter-key' ? 'a' : x).status, x === id ? 'needs_input' : 'done', `${id} out, step on ${x}`);
    assert.equal(run.status, 'needs_you'); assert.deepEqual(ownFiles(), before);
    await back[id]();
  }
  assert.ok(Object.values(await ready()).filter((x) => x === 'ready').length === 5);
});

test('a sign-in that ends during the run: only that connection is marked, and the backup does the step', async () => {
  flag('claude-expired'); plan();
  const { run } = await go([step('a', { modelRef: 'claude-plan/opus', backupRef: 'codex-plan/gpt-6-luna' }), step('b', { modelRef: 'codex-plan/gpt-6-luna' }), step('c', { modelRef: 'claude-key/opus' })]);
  assert.equal(run.status, 'done'); const a = st(run, 'a');
  assert.deepEqual([a.asked, a.used, a.backupUsed, a.connection, a.paid], ['claude-plan/opus', 'codex-plan/gpt-6-luna', true, 'codex-plan', false]); assert.match(a.backupWhy, /Claude sign-in ended/);
  assert.equal(st(run, 'c').backupUsed, false, 'the key does not care about the plan');
  const r = await ready(); assert.equal(r['claude-plan'], 'expired'); assert.equal(r['claude-key'], 'ready'); assert.equal(r['codex-plan'], 'ready');
  assert.match((await call('POST', '/api/connections/claude-plan/test')).body.error, /expired|did not answer/);
  flag('claude-expired', false); await signInPlan('claude-plan'); assert.equal((await ready())['claude-plan'], 'ready');
});

test('"wait for me": the step waits, the others finish, and signing in lets it carry on by itself', async () => {
  await call('POST', '/api/connections/codex-plan/signout'); plan();
  const { runner, run } = await go([step('a', { modelRef: 'codex-plan/gpt-6-luna', backupRef: 'none' }), step('b'), step('after', { needs: ['a'] })]);
  assert.equal(run.status, 'needs_you'); assert.equal(st(run, 'b').status, 'done'); assert.equal(st(run, 'after').status, 'pending');
  const w = st(run, 'a').waiting; assert.deepEqual([w.kind, w.connection], ['connect', 'codex-plan']); assert.match(w.reason, /Codex is not connected/); assert.equal(calls('a').length, 0);
  assert.throws(() => runner.answer(run.id, 'a', 'purple'), /Pick one of/);
  const stop = connections.onReady((id) => runner.connected(id));
  await signInPlan('codex-plan'); await until('the run to finish', () => run.status === 'done'); stop();
  assert.equal(st(run, 'a').used, 'codex-plan/gpt-6-luna'); assert.equal(st(run, 'a').waiting, undefined);
});

test('an expired sign-in without a backup waits too, instead of failing', async () => {
  flag('codex-expired'); plan();
  const { runner, run } = await go([step('a', { modelRef: 'codex-plan/gpt-6-luna', backupRef: 'none' }), step('b')]);
  assert.equal(st(run, 'a').status, 'needs_input'); assert.match(st(run, 'a').waiting.reason, /Codex sign-in ended/); assert.equal(run.status, 'needs_you');
  flag('codex-expired', false); await signInPlan('codex-plan'); await fresh();
  runner.resume(run.id); await rest(run); assert.equal(run.status, 'done');
});

test('scenes: when the sign-in ends part-way, finished scenes stay and the backup does the rest', async () => {
  write('tools/list.mjs', "import fs from 'node:fs'; import path from 'node:path'; const d = process.env.STAGE_DIR;\nfs.writeFileSync(path.join(d, 'scenes.json'), '{\"scenes\":[{\"id\":\"s1\"},{\"id\":\"s2\"},{\"id\":\"s3\"}]}'); fs.writeFileSync(path.join(d, 'handoff.json'), '{\"status\":\"ok\"}');\n");
  plan({ 'build#s2': [{ sleep: 500 }] });
  const { run } = await start([{ id: 'list', tool: 'tools/list.mjs', outputs: [{ name: 'main', file: 'scenes.json' }] }, step('build', { needs: ['list'], inputs: ['list.main'], forEach: { from: 'list.main', path: 'scenes' }, maxParallel: 1, outputs: [{ name: 'main', file: 'items.json' }], modelRef: 'codex-plan/gpt-6-luna' })]);
  await until('scene 2', () => calls('build#s2').length); flag('codex-expired'); await rest(run);
  assert.equal(run.status, 'done'); assert.equal(calls('build#s1').length, 1, 'scene 1 is not paid for twice'); assert.equal(calls('build#s3').at(-1).args[0], '-p'); assert.equal(st(run, 'build').backupUsed, true);
  flag('codex-expired', false); await signInPlan('codex-plan');
});

test('from a plan to paid use: never without asking', async () => {
  await call('POST', '/api/connections/codex-plan/signout'); plan(); asked = 0;
  const { runner, run } = await go([step('a', { modelRef: 'codex-plan/gpt-6.3-astra', backupRef: 'openrouter-key/openai/gpt-6.3-astra' })]);
  const a = st(run, 'a'); assert.equal(a.waiting.kind, 'paid'); assert.equal(asked, 0); assert.match(a.questions[0].text, /paid per use/);
  runner.answer(run.id, 'a', 'Wait for me'); assert.equal(a.status, 'needs_input');
  runner.answer(run.id, 'a', a.questions[0].options[0]); await rest(run);
  assert.equal(run.status, 'done'); assert.equal(asked, 1); assert.deepEqual([a.used, a.paid, a.backupUsed], ['openrouter-key/openai/gpt-6.3-astra', true, true]);
  // Asked again next time, and never when paid models are off.
  runner.retry(run.id, 'a'); await rest(run); assert.equal(a.waiting.kind, 'paid'); assert.equal(asked, 1);
  settings.set({ permissions: { spend: 'never' } }); runner.resume(run.id); await rest(run); assert.equal(a.waiting.kind, 'connect'); settings.set({ permissions: { spend: 'ask' } });
  await signInPlan('codex-plan');
});

test('the monthly limit stops a paid step before it starts', async () => {
  settings.set({ monthlyPaidUsd: 0.4 }); plan(); asked = 0; assert.ok(ledger.paidThisMonth().usd >= 0.5);
  const { runner, run } = await go([step('a', { modelRef: 'openrouter-key/openai/gpt-6.3-astra' }), step('b')]);
  const a = st(run, 'a'); assert.equal(a.waiting.kind, 'limit'); assert.equal(asked, 0); assert.equal(st(run, 'b').status, 'done');
  runner.answer(run.id, 'a', 'Use the backup this time'); await rest(run); assert.equal(run.status, 'done'); assert.equal(a.connection, 'claude-plan'); assert.equal(asked, 0);
  settings.set({ monthlyPaidUsd: 5 });
});

test('an old Codex session is not opened again: the step starts fresh and says why', async () => {
  plan();
  const { runner, run } = await go([step('a', { modelRef: 'codex-plan/gpt-6-luna' })]); const a = st(run, 'a');
  Object.assign(a, { status: 'cancelled', stoppedWhileRunning: true, sessionId: 'old-id' }); delete a.sessionConnection; run.status = 'cancelled';
  runner.resume(run.id); await rest(run);
  assert.equal(run.status, 'done'); assert.ok(!calls('a').at(-1).args.includes('old-id')); assert.ok(runner.getLog(run.id).some((l) => /before the Studio had its own Codex sign-in/.test(l.text)));
  const n = calls('a').length; Object.assign(a, { status: 'cancelled', stoppedWhileRunning: true }); run.status = 'cancelled'; runner.resume(run.id); await rest(run);
  assert.ok(calls('a')[n].args.includes('resume'), 'one from the Studio folder is');
});

test('old files load, run and stay the same until they are saved; the agent file stays right for Claude Code', async () => {
  const p = pipelines.getPipeline('old'); assert.deepEqual(p.problems, []);
  assert.deepEqual([p.stages[0].modelRef, p.stages[0].backupRef, p.stages[1].modelRef], ['codex-plan/gpt-6.3-astra', 'claude-plan/sonnet', undefined]);
  assert.equal(agents.getAgent('worker').modelRef, 'claude-plan/opus'); plan();
  const runner = new Runner(); await fresh(); const run = runner.start({ pipelineId: 'old', goal: 'x' }); await rest(run); assert.equal(run.status, 'done');
  await call('GET', '/api/agents'); await call('GET', '/api/pipelines'); await call('GET', '/api/connections/codex-plan/impact');
  assert.equal(fs.readFileSync(oldMd, 'utf8'), OLD_MD); assert.equal(fs.readFileSync(oldYaml, 'utf8'), OLD_YAML); assert.ok(!fs.existsSync(path.join(tmp, '.studio/agents/worker.json')));

  // Saving: the page may still send the older fields. Only what changed counts.
  const saved = pipelines.savePipeline({ ...p, stages: [{ ...p.stages[0], model: { provider: 'claude', id: 'haiku' } }, p.stages[1]] }, { previousId: p.id });
  assert.equal(saved.stages[0].modelRef, 'claude-plan/haiku'); assert.equal(saved.stages[0].backupRef, 'claude-plan/sonnet');
  const front = () => /^model: (.*)$/m.exec(fs.readFileSync(oldMd, 'utf8').split('---')[1])?.[1];
  const a = agents.saveAgent({ ...agents.getAgent('worker'), modelRef: 'codex-plan/gpt-6-luna', backupRef: 'none' });
  assert.deepEqual([a.provider, a.providerModel, a.model, a.backupRef, front()], ['openai', 'gpt-6-luna', 'opus', 'none', 'opus'], 'a GPT name never lands in the file');
  assert.equal(agents.saveAgent({ ...a, modelRef: 'claude-key/claude-sonnet-5-5' }).model, 'claude-sonnet-5-5'); assert.equal(front(), 'claude-sonnet-5-5');
  assert.equal(agents.saveAgent({ ...agents.getAgent('worker'), model: 'haiku' }).modelRef, 'claude-key/haiku', 'the older field keeps the account');
  assert.throws(() => agents.saveAgent({ ...agents.getAgent('worker'), modelRef: 'gpt-9' }), /not a model/);
  agents.saveAgent({ ...agents.getAgent('worker'), modelRef: 'claude-plan/opus', backupRef: '' });
});

test('a text-only model is refused where it can not work, with the reason', async () => {
  const p = (over) => ({ pipeline: { id: 'bad', name: 'Bad', stages: [step('a', { modelRef: 'openrouter-key/openai/gpt-6.3-astra', ...over })] } });
  let r = await call('POST', '/api/pipelines', p({ outputs: [{ name: 'v', file: 'v.mp4' }] })); assert.equal(r.status, 400); assert.match(r.body.error, /only writes text files/);
  r = await call('POST', '/api/pipelines', p({ modelRef: '', backupRef: 'openrouter-key/openai/gpt-6.3-astra', outputs: [] })); assert.equal(r.status, 400);
  const o = (await call('GET', '/api/model-options?needs=tools')).body; const by = (id) => o.find((x) => x.connection.id === id);
  assert.match(by('openrouter-key').models[0].blocked, /no tools/); assert.equal(by('codex-plan').models[0].blocked, null);
  const astra = o.flatMap((x) => x.models).filter((m) => m.name === 'GPT-6.3 Astra').map((m) => [m.ref, m.pays]);
  assert.deepEqual(astra, [['codex-plan/gpt-6.3-astra', 'plan'], ['openai-key/gpt-6.3-astra', 'paid'], ['openrouter-key/openai/gpt-6.3-astra', 'paid']]);
  assert.ok(!/fable/i.test(JSON.stringify(o)));
});

test('what uses a connection, and what signing out would do', async () => {
  pipelines.savePipeline({ id: 'daily', name: 'Daily', stages: [step('a', { modelRef: 'codex-plan/gpt-6-luna', backupRef: 'openrouter-key/openai/gpt-6.3-astra' }), step('b', { modelRef: 'codex-plan/gpt-6-luna' })] });
  const s = (await call('POST', '/api/schedules', { name: 'Every day', pipelineId: 'daily', cron: '0 9 * * *', goal: 'x', enabled: false })).body;
  const c = (await call('GET', '/api/connections/codex-plan')).body;
  assert.deepEqual(c.usedBy.steps.map((x) => x.id), ['daily/a', 'daily/b']); assert.deepEqual(c.usedBy.automations.map((x) => x.id), [s.id]); assert.deepEqual(c.usedBy.agents, []);
  const i = (await call('GET', '/api/connections/codex-plan/impact')).body; const of = (id) => i.find((x) => x.id === id);
  assert.deepEqual([of('daily/a').then, of('daily/a').asksFirst, of('daily/b').then, of('daily/b').backup.name, of(s.id).then, of('compare').then], ['wait', true, 'backup', 'Claude', 'wait', 'left-out']);
  assert.equal((await call('GET', '/api/connections/claude-plan/impact')).body.find((x) => x.type === 'agent').then, 'wait');
});

test('work is refused only for what it needs: signed out of Claude, a Codex run and a Codex chat still start', async () => {
  await call('POST', '/api/connections/claude-plan/signout');
  assert.equal((await call('POST', '/api/runs', { pipelineId: 'old', goal: 'x' })).status, 401);
  pipelines.savePipeline({ id: 'gpt', name: 'GPT', stages: [step('a', { modelRef: 'codex-plan/gpt-6-luna' })] }); plan();
  const r = await call('POST', '/api/runs', { pipelineId: 'gpt', goal: 'x' }); assert.equal(r.status, 200);
  await until('the run', async () => (await call('GET', `/api/runs/${r.body.id}`)).body.status === 'done');
  const chat = (await call('POST', '/api/chats', {})).body.id;
  let m = await call('POST', `/api/chats/${chat}/messages`, { text: 'hi' }); assert.equal(m.status, 401); assert.equal(m.body.connection, 'claude-plan');
  await call('PUT', '/api/settings', { chatRef: 'codex-plan/gpt-6-luna' });
  m = await call('POST', `/api/chats/${chat}/messages`, { text: 'hi' }); assert.equal(m.status, 200);
  await call('PUT', '/api/settings', { chatRef: 'claude-plan' }); flag('claude-out', false); connections.bust();
});

test('settings: safe defaults, sending always asks, wrong values change nothing', async () => {
  settings.set({ voiceBudget: 900 });
  const s = (await call('GET', '/api/settings')).body;
  assert.equal(s.permissions.send, 'ask'); assert.equal(s.plansFirst, true); assert.equal(s.voiceBudget, 900); assert.ok(s.concurrency >= 1); assert.deepEqual(s.permissionInfo.send.choices, ['ask', 'never']);
  for (const bad of [{ permissions: { send: 'allow' } }, { permissions: { fly: 'ask' } }, { monthlyPaidUsd: -1 }, { monthlyPaidUsd: '' }, { concurrency: 'many' }, { plansFirst: 'yes' }, { chatRef: 'openrouter-key/x' }]) assert.equal((await call('PUT', '/api/settings', bad)).status, 400, JSON.stringify(bad));
  assert.equal((await call('PUT', '/api/settings', { permissions: { publish: 'never' }, monthlyPaidUsd: null, concurrency: 3 })).body.monthlyPaidUsd, null);
  assert.equal(settings.get().permissions.publish, 'never'); assert.equal(settings.suggestedAgents(16), 2); assert.equal(settings.suggestedAgents(4), 1);
});

test('the voice and the folders are the user’s own choices', async () => {
  let s = (await call('GET', '/api/settings')).body; assert.equal(s.voice, null); assert.deepEqual(s.folders, { music: null, brand: null });
  const songs = path.join(tmp, 'my songs'); fs.mkdirSync(songs); fs.writeFileSync(path.join(tmp, 'a-file'), 'x');
  for (const bad of [{ voice: 'x' }, { voice: { id: '../etc' } }, { voice: { name: 'No id' } }, { folders: { other: songs } }, { folders: { music: 'songs' } }, { folders: { music: path.join(tmp, 'nothing') } }, { folders: { music: path.join(tmp, 'a-file') } }, { folders: { music: '/' } }, { folders: { music: '~' } }, { folders: { music: path.dirname(os.homedir()) } }]) assert.equal((await call('PUT', '/api/settings', bad)).status, 400, JSON.stringify(bad));
  assert.equal((await call('GET', '/api/voices')).status, 409);
  const { about } = await import('../server/routes/settings.js'); assert.equal(about({ gender: 'male', accent: 'indian', language: 'en' }), 'Male, Indian, English'); assert.equal(about(null), ''); assert.equal(about({ accent: 'en-us', language: '??' }), 'En us, ??');
  assert.equal((await call('PUT', '/api/settings', { folders: { music: songs } })).status, 400, 'not inside the Studio');
  const mine = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'my songs '))); s = (await call('PUT', '/api/settings', { folders: { music: mine } })).body; assert.equal(s.folders.music, mine); assert.ok(s.foldersShown.music.endsWith(path.basename(mine))); assert.equal(s.foldersShown.brand, null);
  s = (await call('PUT', '/api/settings', { folders: { music: null } })).body; assert.equal(s.folders.music, null);
  s = (await call('PUT', '/api/settings', { voice: { id: 'abcDEF1234567890abcd', name: ' My  voice ' } })).body; assert.deepEqual(s.voice, { id: 'abcDEF1234567890abcd', name: 'My voice' });
  s = (await call('PUT', '/api/settings', { voice: null })).body; assert.equal(s.voice, null);
});

test('setup says what is here and installs nothing', async () => {
  const s = (await call('GET', '/api/setup')).body; const t = (id) => s.tools.find((x) => x.id === id);
  assert.equal(t('node').version, process.version); assert.equal(t('codex').installed, true); assert.equal(t('codex').install, null); assert.equal(s.done.ai, true); assert.ok(s.memoryGb > 0);
  assert.deepEqual(['python', 'ytdlp'].map((id) => t(id).need), ['required', 'extra']);
  for (const id of ['python', 'ytdlp']) assert.ok(t(id).installed ? t(id).version && !t(id).install : t(id).install.command, id);
});

test('no route ever returned a key or a token, and no file outside the vault holds one', () => {
  for (const x of [...Object.values(K), 'fake-chatgpt-token', 'A-own-sign-in', 'stray-']) assert.ok(!said.includes(x), x);
  const leaks = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => { const f = path.join(d, e.name); if (e.isDirectory()) return ['vault', 'fake'].includes(e.name) ? [] : leaks(f); return Object.values(K).some((k) => fs.readFileSync(f).includes(k)) ? [f] : []; });
  assert.deepEqual(leaks(tmp), []); assert.deepEqual(ownFiles(), before);
});

test('Claude can have a sign-in only for the Studio, and be turned off without signing out', async () => {
  const claude = async () => (await call('GET', '/api/connections/claude-plan')).body;
  const claudeOut = () => fs.existsSync(path.join(fake, 'claude-out')); // the sign-in of Claude Code itself
  flag('claude-out', false); flag('claude-expired', false); connections.bust(); plan();
  assert.deepEqual([(await claude()).place, (await claude()).status, (await claude()).stopped], ['shared', 'ready', false]);

  // Stop: nothing starts, the sign-in stays, and a waiting step goes on when Claude is used again.
  let r = await call('POST', '/api/connections/claude-plan/stop'); assert.equal(r.status, 200);
  assert.deepEqual([r.body.connection.status, r.body.connection.stopped], ['off', true]); assert.match(r.body.connection.message, /still there/);
  assert.equal(claudeOut(), false);
  assert.throws(() => connections.envFor('claude-plan'), /stopped using Claude/);
  const { run } = await go([step('a', { modelRef: 'claude-plan/opus', backupRef: 'none' })]);
  assert.equal(st(run, 'a').status, 'needs_input'); assert.equal(calls('a').length, 0);
  r = await call('POST', '/api/connections/claude-plan/start'); assert.deepEqual([r.body.connection.status, r.body.connection.stopped], ['ready', false]);

  // Separate: the question names what is lost, the new place starts signed out, and the old sign-in is not touched.
  const q = (await call('GET', '/api/connections/claude-plan/place')).body; assert.equal(q.place, 'shared'); assert.equal(q.blocked, null); assert.ok(q.losses.length >= 3);
  assert.equal((await call('PUT', '/api/connections/claude-plan/place', { place: 'elsewhere' })).status, 400);
  r = await call('PUT', '/api/connections/claude-plan/place', { place: 'separate' }); assert.deepEqual([r.body.connection.place, r.body.connection.status], ['separate', 'off']);
  assert.equal(claudeOut(), false);
  await signInPlan('claude-plan'); assert.equal((await claude()).status, 'ready');
  const dir = path.join(tmp, '.studio', 'claude'); assert.equal(fs.statSync(dir).mode & 0o777, 0o700);
  plan(); const two = await go([step('b', { modelRef: 'claude-plan/opus' }), step('k', { modelRef: 'claude-key/opus' })]);
  assert.equal(two.run.status, 'done'); assert.equal(calls('b')[0].env.CLAUDE_CONFIG_DIR, dir); assert.notEqual(calls('k')[0].env.CLAUDE_CONFIG_DIR, dir);

  // Signing out there leaves Claude Code signed in, and the shared sign-in works again at once.
  r = await call('POST', '/api/connections/claude-plan/signout'); assert.match(r.body.hint, /only/); assert.equal((await claude()).status, 'off'); assert.equal(claudeOut(), false);
  r = await call('PUT', '/api/connections/claude-plan/place', { place: 'shared' }); assert.deepEqual([r.body.connection.place, r.body.connection.status], ['shared', 'ready']);
  plan(); await go([step('c', { modelRef: 'claude-plan/opus' })]); assert.equal(calls('c')[0].env.CLAUDE_CONFIG_DIR, undefined);

  // Not while Claude works.
  const { takePlace } = await import('../server/lib/sessions.js'); const free = takePlace('claude-plan');
  assert.equal((await call('PUT', '/api/connections/claude-plan/place', { place: 'separate' })).status, 409); free();
});
