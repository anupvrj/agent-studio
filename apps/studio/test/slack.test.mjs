// Slack messages and starting a comparison from the page. Only stand-ins: no real Slack, OpenRouter, Claude or Codex.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-slack-')));
const fake = path.join(tmp, 'fake'); const home = path.join(tmp, 'home');
for (const d of [fake, home, path.join(home, '.codex')]) fs.mkdirSync(d, { recursive: true });
const write = (f, t) => { const p = path.join(tmp, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); return p; };
const listen = async (fn) => { const s = http.createServer(fn); await new Promise((ok) => s.listen(0, '127.0.0.1', ok)); test.after(() => s.close()); return s.address().port; };
const body = async (q) => { let t = ''; for await (const c of q) t += c; return t ? JSON.parse(t) : {}; };

const TOKEN = 'xoxb-111-222-secretsecret'; const posts = []; let slackSays = null;
const slackPort = await listen(async (q, r) => {
  const b = await body(q); const json = (o) => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); };
  if (q.headers.authorization !== `Bearer ${TOKEN}`) return json({ ok: false, error: 'invalid_auth' });
  if (q.url === '/auth.test') return json({ ok: true, team: 'My team', user_id: 'UBOT', bot_id: 'B1' });
  if (slackSays) return json({ ok: false, error: slackSays });
  posts.push(b); return json({ ok: true });
});

const ORKEY = 'sk-or-test-key-123456'; let price = 0.000001; let asked = 0; let hold = null;
const file = (n, t) => `<<<FILE ${n}>>>\n${t}\n<<<END FILE>>>\n`;
const beats = '[{"vo_text":"One two three","on_screen_text":"x","visual_idea":"y"}]';
const orPort = await listen(async (q, r) => {
  if (q.url === '/models') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify({ data: ['openai/gpt-6.3-astra', 'moonshotai/kimi-k3.1-pro', 'deepseek/deepseek-v4.1-flash-1214'].map((id) => ({ id, pricing: { prompt: String(price), completion: String(price * 4) } })) })); }
  if (q.url === '/key') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end('{"data":{"limit_remaining":10}}'); }
  const b = await body(q); asked += 1; if (hold) await hold;
  r.writeHead(200, { 'content-type': 'text/event-stream' });
  r.end(`data: ${JSON.stringify({ model: b.model, choices: [{ delta: { content: answer }, finish_reason: 'stop' }], usage: { prompt_tokens: 100, completion_tokens: 10, cost: 0.01 } })}\n\ndata: [DONE]\n\n`);
});

const bin = path.join(here, 'fake-agent.mjs');
Object.assign(process.env, { HOME: home, SUITE_ROOT: tmp, FAKE_DIR: fake, CLAUDE_BIN: bin, CODEX_BIN: bin, GEMINI_BIN: path.join(tmp, 'none'), STUDIO_RETRY_DELAYS_MS: '20', STUDIO_VAULT_NO_KEYCHAIN: '1',
  STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault'), OPENROUTER_URL: `http://127.0.0.1:${orPort}`, STUDIO_SLACK_URL: `http://127.0.0.1:${slackPort}`, PORT: '0' });
write('fake/codex-out', '');
write('.claude/agents/writer.md', '---\nname: writer\ndescription: Writes.\ntools: Read, Write\n---\n\nWrite.\n');
const answer = file('script.md', '# Script') + file('beats.json', beats) + file('handoff.json', '{"status":"ok"}');

const { handleApi } = await import('../server/api.js');
const slack = await import('../server/lib/slack.js');
const gateway = await import('../server/lib/gateway.js');
const vault = await import('../server/lib/vault.js');
const port = await listen(async (q, r) => { if (!(await handleApi(q, r))) { r.writeHead(404); r.end('{}'); } });
let said = '';
const call = async (method, p, b, headers = {}) => { const r = await fetch(`http://127.0.0.1:${port}${p}`, { method, headers: { ...(await import('./browser.mjs')).headers(`http://127.0.0.1:${port}`), 'content-type': 'application/json', ...headers }, body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); said += t; return { status: r.status, ...JSON.parse(t) }; };

test('Slack: a token is checked first, one place is chosen, and the token never comes back', async () => {
  assert.equal((await call('POST', '/api/slack/token', { token: 'xoxp-1234567890123' })).status, 400);
  assert.match((await call('POST', '/api/slack/token', { token: 'xoxb-999-wrong-token' })).error, /refused the token/);
  assert.equal(vault.has('key.slack'), false);
  assert.equal((await call('PUT', '/api/slack', { to: 'U012AB3CD' })).status, 400, 'no token yet');
  const s = await call('POST', '/api/slack/token', { token: TOKEN });
  assert.equal((await call('GET', '/api/apps')).status, 200); assert.equal(slack.appStatus().connectedAt, null, 'no place yet: not connected, and not ended either');
  assert.equal(s.team, 'My team'); assert.equal(s.on, false); assert.equal(posts.length, 0, 'saving sends nothing');
  assert.match(decodeURIComponent(s.createUrl), /"bot":\["chat:write"\]/);
  assert.equal((await call('PUT', '/api/slack', { on: true })).status, 400, 'nowhere to send to');
  for (const to of ['general', '@me', 'https://evil.example/archives/C012AB3CD', 'U012AB3CD,C99999999']) assert.equal((await call('PUT', '/api/slack', { to })).status, 400, to);
  assert.equal((await call('PUT', '/api/slack', { to: 'https://team.slack.com/archives/C012AB3CD' })).to, 'C012AB3CD');
  assert.equal((await call('PUT', '/api/slack', { to: 'U012AB3CD', on: true })).kind, 'you');
  assert.equal((await call('POST', '/api/slack/test')).status, 200); assert.equal(posts.at(-1).channel, 'U012AB3CD');
  slackSays = 'not_in_channel'; assert.match((await call('POST', '/api/slack/test')).error, /Add your Slack app/); slackSays = null;
  const other = await new Promise((ok) => http.get({ port, host: '127.0.0.1', path: '/api/slack', headers: { host: 'evil.example' } }, (x) => { x.resume(); ok(x.statusCode); }));
  assert.equal(other, 403, 'a website that points its name here gets nothing');
});

test('Slack: one message for each new thing that waits, in the Studio’s own words', async () => {
  let wait = [{ id: 'old', title: 'Old', kind: 'approval' }]; slack.watch(() => wait);
  await call('PUT', '/api/slack', { on: false }); await call('PUT', '/api/slack', { on: true }); posts.length = 0;
  assert.equal(await slack.tell(), false, 'what already waited is not sent');
  wait = [...wait, { id: 'r:script', title: '<!channel> *Reel* & more\n<https://evil.example|x>', kind: 'approval' }];
  assert.equal(await slack.tell(), true); assert.equal(await slack.tell(), false, 'once');
  const p = posts[0]; assert.equal(posts.length, 1); assert.equal(p.channel, 'U012AB3CD'); assert.equal(p.unfurl_links, false);
  assert.ok(!/<[!@h]/.test(p.text), p.text); assert.match(p.text, /&lt;!channel&gt;/);
  wait = [wait[0]]; await slack.tell(); wait = [...wait, { id: 'r:script', title: 'Reel', kind: 'question' }];
  assert.equal(await slack.tell(), true, 'the same step may ask again later'); assert.equal(posts.length, 2);
  slackSays = 'token_revoked'; wait = [...wait, { id: 'x', title: 'X', kind: 'question' }]; await slack.tell(); slackSays = null;
  assert.equal(slack.state().ended, true); await slack.tell(); assert.equal(posts.length, 2, 'no more tries with a dead token');
});

test('Slack: agents get no tool for it', async () => {
  assert.deepEqual((await gateway.listTools(['slack'])).tools, []);
  assert.equal((await gateway.callTool('slack__post', { text: 'hi' }, ['slack'])).isError, true);
  assert.equal((await call('POST', '/api/apps/slack/connect')).status, 400);
  await call('POST', '/api/apps/slack/disconnect'); assert.equal(vault.has('key.slack'), false);
  assert.ok(!said.includes(TOKEN)); assert.ok(!fs.readFileSync(path.join(tmp, '.studio', 'slack.json'), 'utf8').includes(TOKEN));
});

const RUN = '2026-01-01-test';
const makeRun = () => { const dir = `projects/${RUN}`; write(`${dir}/02-script/prompt.md`, `Write into ${path.join(tmp, dir, '02-script')}`); write(`${dir}/02-script/script.md`, 'old');
  const st = [{ id: 'script', agent: 'writer', status: 'done', folder: '02-script', inputs: [], needs: [], outputs: [] }];
  write(`${dir}/run.json`, JSON.stringify({ id: RUN, goal: 'A reel', status: 'done', stages: st, pipeline: { id: 'p', name: 'P', stages: [{ id: 'script', agent: 'writer', needs: [], inputs: [], outputs: [{ name: 'script', file: 'script.md' }, { name: 'beats', file: 'beats.json' }] }] } })); };

test('comparison: models without an account are left out with the reason, and one model is not enough', async () => {
  makeRun(); const q = await call('GET', `/api/compare/quote?run=${RUN}`);
  assert.equal(q.status, 200, q.error); assert.match(q.blocked, /two models/); assert.equal(q.most, 0);
  assert.deepEqual(q.writers.map((w) => w.ready), [true, false, false, false, false]);
  assert.match(q.writers[1].reason, /OpenRouter is not connected/); assert.match(q.writers[4].reason, /ChatGPT is not signed in/);
  assert.equal((await call('POST', '/api/compare', { runId: RUN, most: 0 })).status, 400); assert.equal(asked, 0);
});

test('comparison: starts only for the price that was shown, under the limit, one at a time, and can be stopped', async () => {
  vault.set('key.openrouter', { apiKey: ORKEY }); (await import('../server/lib/connections.js')).bust();
  const q = await call('GET', `/api/compare/quote?run=${RUN}`);
  assert.equal(q.blocked, null); assert.equal(q.writers.filter((w) => w.ready).length, 4); assert.ok(q.most > 0 && q.most < 2);
  assert.equal((await call('POST', '/api/compare', { runId: RUN })).status, 400, 'no price seen');
  price *= 2; assert.match((await call('POST', '/api/compare', { runId: RUN, most: q.most })).error, /price went up/);
  price *= 50; const dear = await call('GET', `/api/compare/quote?run=${RUN}`); assert.match(dear.blocked, /limit/); assert.equal((await call('POST', '/api/compare', { runId: RUN, most: 99 })).status, 400);
  assert.equal(asked, 0, 'nothing was sent so far'); price = 0.000001;
  let free; hold = new Promise((ok) => { free = ok; });
  const r = await call('POST', '/api/compare', { runId: RUN, most: q.most }); assert.equal(r.status, 200, r.error);
  assert.match((await call('POST', '/api/compare', { runId: RUN, most: q.most })).error, /Another comparison/);
  const v = await call('GET', `/api/compare/${r.id}`); assert.equal(v.status, 'running'); assert.equal(v.writers, undefined); assert.equal(v.pid, undefined);
  assert.equal((await call('POST', `/api/compare/${r.id}/stop`)).ok, true); free(); hold = null;
  for (let i = 0; i < 200; i++) { if ((await call('GET', `/api/compare/${r.id}`)).status === 'ready') break; await new Promise((ok) => setTimeout(ok, 25)); }
  assert.equal((await call('GET', `/api/compare/${r.id}`)).status, 'ready'); assert.equal((await call('POST', `/api/compare/${r.id}/stop`)).status, 409);
});

test('comparison: finishes by itself, and one cut off by a restart is not shown as running', async () => {
  const q = await call('GET', `/api/compare/quote?run=${RUN}`); const r = await call('POST', '/api/compare', { runId: RUN, most: q.most });
  let v; for (let i = 0; i < 300; i++) { v = await call('GET', `/api/compare/${r.id}`); if (v.status === 'ready') break; await new Promise((ok) => setTimeout(ok, 25)); }
  assert.equal(v.status, 'ready'); assert.ok(v.scripts.filter((x) => x.ok).length >= 3, JSON.stringify(v.scripts.map((x) => x.ok)));
  assert.ok(!said.includes(ORKEY));
  write('.studio/compare/202601010000-dead/compare.json', JSON.stringify({ id: '202601010000-dead', runId: RUN, status: 'running', pid: 999999, labels: [{ label: 'A', ok: null }] }));
  assert.equal((await call('GET', '/api/compare/202601010000-dead')).status, 'ready');
});
