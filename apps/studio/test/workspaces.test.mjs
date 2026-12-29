// Personal and business side by side: nothing of one workspace shows in the other, and nothing of one can be posted to the
// channels of the other. Zernio is the stand-in from fake-zernio.mjs, with two accounts. The projects are made up in a temp folder.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { fakeZernio, KEY, KEY2 } from './fake-zernio.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)); const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-ws-'))); const z = await fakeZernio();
const acc = (id, platform, username) => ({ id, platform, profileId: 'prof_2', username, displayName: username, status: 'connected', isActive: true, isEnabled: true, needsReconnection: false });
z.second = [acc('acc_shop', 'instagram', 'honeyshop')];
for (const k of Object.keys(process.env)) if (/ELEVEN|HEYGEN|API_KEY/i.test(k)) delete process.env[k];
Object.assign(process.env, { SUITE_ROOT: tmp, FAKE_DIR: tmp, CLAUDE_BIN: path.join(here, 'fake-agent.mjs'), CODEX_BIN: path.join(here, 'fake-agent.mjs'), STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault'), STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_REELS_DIR: path.join(tmp, 'reels'), PORT: '0', STUDIO_ZERNIO_URL: z.base });
const realFetch = globalThis.fetch; globalThis.fetch = (u, o) => { const h = new URL(u?.url || u).hostname; if (h !== '127.0.0.1') throw new Error(`The test tried to reach ${h}`); return realFetch(u, o); };
const write = (rel, t) => { const f = path.join(tmp, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof t === 'string' ? t : JSON.stringify(t)); return f; };
write('.claude/agents/worker.md', '---\nname: worker\ndescription: Works.\ntools: Read, Write\nmodel: sonnet\n---\n\nWork.\n');
const stages = [{ id: 'script', agent: 'worker', needs: [], outputs: [{ name: 'script', file: 'script.md' }] }, { id: 'render', agent: 'worker', needs: ['script'], outputs: [{ name: 'final', file: 'final.mp4' }] }];
write('pipelines/reel.yaml', { id: 'reel', name: 'Reel', stages });
const at = '2026-01-01T10:00:00.000Z'; let count = 0;
const project = (title, workspace) => {
  const id = `2026-01-01-1000-reel-${String((count += 1)).padStart(4, '0')}`; write(`projects/${id}/01-script/script.md`, `# ${title}\n\nBees fly.\n`); write(`projects/${id}/02-render/final.mp4`, `VIDEO-${id}`);
  write(`projects/${id}/run.json`, { id, pipelineId: 'reel', title, goal: title, workspace, status: 'done', createdAt: at, updatedAt: at, finishedAt: at, pipeline: { id: 'reel', name: 'Reel', stages }, stages: stages.map((s, i) => ({ id: s.id, agent: 'worker', folder: `0${i + 1}-${s.id}`, needs: s.needs, gate: 'none', status: 'done', startedAt: at, finishedAt: at, model: 'sonnet', outputs: s.outputs.map((o) => o.file) })) });
  return id;
};
const OLD = project('Bees at home'); const MOVES = project('Bees that move'); const GONE = project('Lost bees', 'ws-gone00');
const { headers } = await import('./browser.mjs'); const { handleApi, ctx } = await import('../server/api.js'); const apps = await import('../server/lib/apps.js'); const zernio = await import('../server/lib/zernio.js');
const W = await import('../server/lib/workspaces.js'); const vault = await import('../server/lib/vault.js'); const gateway = await import('../server/lib/gateway.js'); const google = await import('../server/lib/google/auth.js'); const slack = await import('../server/lib/slack.js'); const lessons = await import('../server/lib/lessons.js'); const { timesOf } = await import('../server/lib/calendar.js');
const card = apps.CATALOG.find((a) => a.id === 'zernio'); card.apiKey.check = card.apiKey.check.replace('https://api.zernio.com', z.base);
const srv = http.createServer(async (q, r) => { if (!(await handleApi(q, r))) { r.writeHead(404); r.end(); } }); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); const base = `http://127.0.0.1:${srv.address().port}`;
const call = async (m, p, b, w) => { const r = await realFetch(base + p, { method: m, headers: headers(base, { 'content-type': 'application/json', ...(w ? { 'x-studio-workspace': w } : {}) }), body: b && JSON.stringify(b) }); return { status: r.status, in: r.headers.get('x-studio-in'), j: await r.json() }; };
const api = async (m, p, b, w, status = 200) => { const r = await call(m, p, b, w); assert.equal(r.status, status, `${m} ${p}: ${JSON.stringify(r.j).slice(0, 300)}`); return r.j; };
const until = async (what, fn) => { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > 15000) assert.fail(`Timed out: ${what}`); await new Promise((ok) => setTimeout(ok, 25)); } };
let B; const titles = async (w) => (await api('GET', '/api/projects', undefined, w)).projects.map((p) => p.title).sort();
before(async () => { B = (await api('POST', '/api/workspaces', { name: 'Honey shop', icon: 'store' })).id; });
after(() => { srv.close(); srv.closeAllConnections(); z.close(); fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); setTimeout(() => process.exit(), 500).unref(); });

test('what was there before workspaces is in the first one, and nothing on disk was changed for it', async () => {
  assert.deepEqual(await titles(), ['Bees at home', 'Bees that move', 'Lost bees'], 'without a word about the workspace, and of a workspace that is gone'); assert.deepEqual(await titles(B), []);
  assert.equal(JSON.parse(fs.readFileSync(path.join(tmp, 'projects', OLD, 'run.json'))).workspace, undefined); assert.equal(W.of({ workspace: 'ws-gone00' }), 'personal');
  assert.equal((await call('GET', '/api/projects', undefined, 'ws-none00')).status, 409, 'a tab of a deleted workspace is told, and not shown another one'); assert.ok(GONE);
});

test('names, pictures and limits', async () => {
  for (const b of [{}, { name: '  ' }, { name: 'honey SHOP' }, { name: 'X', icon: '../x' }]) await api('POST', '/api/workspaces', b, undefined, 400);
  const x = await api('POST', '/api/workspaces', { name: 'For a moment', icon: 'heart' }); await api('PATCH', `/api/workspaces/${x.id}`, { name: 'Other name' }); assert.equal(W.get(x.id).name, 'Other name');
  await api('DELETE', `/api/workspaces/${x.id}`); await api('DELETE', '/api/workspaces/personal', undefined, undefined, 409); assert.deepEqual(W.list().map((w) => w.id), ['personal', B]);
});

test('drafts, chats, automations and settings belong to where they were made', async () => {
  const d = await api('POST', '/api/drafts', { text: 'Honey video' }, B); assert.equal((await api('GET', '/api/home', undefined, B)).drafts.length, 1); assert.equal((await api('GET', '/api/home')).drafts.length, 0);
  const c = ctx.chats; const made = W.run(B, () => c.create({ mode: 'ask' })); assert.equal(made.workspace, B); assert.ok(!(await api('GET', '/api/chats')).some((x) => x.id === made.id)); assert.ok((await api('GET', '/api/chats', undefined, B)).some((x) => x.id === made.id));
  assert.equal((await call('GET', `/api/chats/${made.id}`)).in, B, 'a link to it says where it is, whatever the tab showed');
  const run = ctx.runner.start({ pipelineId: 'reel', goal: 'Honey', chatId: made.id, workspace: B }); assert.equal(run.workspace, B); ctx.runner.stop(run.id);
  const s = ctx.scheduler.automations.create.call(ctx.scheduler.automations, { name: 'Personal one', trigger: { type: 'time', cron: '0 9 * * *' }, steps: [{ type: 'workflow', pipelineId: 'reel' }], goal: 'Honey' }); assert.equal(s.workspace, 'personal');
  assert.deepEqual((await api('GET', '/api/automations', undefined, B)).automations ?? await api('GET', '/api/automations', undefined, B), []);
  await api('PATCH', `/api/workspaces/${B}`, { seconds: 30, brand: 'Honey' }); assert.equal(W.run(B, lessons.brand), 'Honey'); assert.equal(lessons.brand(), '');
  const list = (await api('GET', '/api/workspaces')).workspaces; assert.equal(list.find((w) => w.id === B).settings.seconds, 30); assert.notEqual(list[0].settings.seconds, 30); assert.match(list[1].settings.folder, /Honey shop$/);
  await api('DELETE', `/api/drafts/${d.id}`, undefined, B); await api('DELETE', `/api/workspaces/${B}`, undefined, undefined, 409);
});

test('an automation starts its project in its own workspace, whatever the page shows', async () => {
  const s = W.run(B, () => ctx.scheduler.automations.create({ name: 'Shop one', trigger: { type: 'time', cron: '0 9 * * *' }, steps: [{ type: 'workflow', pipelineId: 'reel' }], goal: 'Honey' })); assert.equal(s.workspace, B);
  await ctx.scheduler.automations.start(s.id, { trigger: 'manual' }); const run = [...ctx.runner.runs.values()].find((r) => r.scheduleId === s.id); assert.equal(run.workspace, B); ctx.runner.stop(run.id);
  assert.ok((await titles(B)).length >= 1); assert.ok(!(await api('GET', '/api/projects')).projects.some((p) => p.id === run.id));
});

test('each workspace has its own Zernio account, and switching needs no new sign-in', async () => {
  await api('POST', '/api/apps/zernio/key', { apiKey: KEY }); const mine = await api('GET', '/api/zernio'); assert.deepEqual(mine.channels.map((c) => c.id), ['acc_ig', 'acc_in']);
  assert.equal((await api('GET', '/api/zernio', undefined, B)).connected, false, 'the second one starts without'); assert.equal((await api('GET', '/api/apps', undefined, B)).find((a) => a.id === 'zernio').connected, false);
  await api('POST', '/api/apps/zernio/key', { apiKey: KEY2 }, B); for (let i = 0; i < 2; i += 1) { assert.deepEqual((await api('GET', '/api/zernio', undefined, B)).channels.map((c) => c.id), ['acc_shop']); assert.deepEqual((await api('GET', '/api/zernio')).channels.map((c) => c.id), ['acc_ig', 'acc_in']); }
  assert.equal(vault.secret('zernio'), KEY); assert.equal(vault.secret(`zernio.${B}`), KEY2);
  await api('PUT', '/api/zernio', { hashtags: false }, B); assert.equal((await api('GET', '/api/zernio')).settings.hashtags, true);
});

test('a reel only goes to channels of its own workspace, also when the page says otherwise', async () => {
  z.calls.length = 0; const url = `/api/zernio/projects/${OLD}`; assert.deepEqual((await api('GET', url, undefined, B)).channels.map((c) => c.id), ['acc_ig', 'acc_in'], 'read from the project');
  const no = await api('POST', `${url}/post`, { channels: [{ id: 'acc_shop', content: 'Bees' }] }, B, 400); assert.match(no.error, /does not belong to "Personal"/); assert.equal(z.made().length, 0); assert.equal(z.uploads.length, 0);
  await api('POST', `${url}/post`, { channels: [{ id: 'acc_ig', content: 'Bees' }] }, B); await until('sent', async () => !(await api('GET', url)).busy); assert.equal(z.made().length, 1); assert.ok(z.calls.every((c) => c.auth !== `Bearer ${KEY2}` || c.path === '/v2/accounts'), 'the other account only lists its channels');
  assert.equal(z.made()[0].auth, `Bearer ${KEY}`);
});

test('a moved project: only the channels of its new workspace, and its old post is looked up where it was made', async () => {
  const url = `/api/zernio/projects/${MOVES}`; await api('POST', `${url}/post`, { channels: [{ id: 'acc_ig', content: 'Moving' }] }); await until('sent', async () => !(await api('GET', url)).busy);
  const p = await api('POST', `/api/projects/${MOVES}/workspace`, { workspace: B }); assert.equal(p.workspace, B); assert.ok((await titles(B)).includes('Bees that move')); assert.ok(!(await titles()).includes('Bees that move')); assert.equal(JSON.parse(fs.readFileSync(path.join(tmp, 'projects', MOVES, 'run.json'))).workspace, B);
  z.end(z.posts.at(-1)); z.calls.length = 0; const now = Date.now; Date.now = () => now() + 5000; let v; try { v = await api('GET', url, undefined, B); } finally { Date.now = now; }
  assert.deepEqual(v.channels.map((c) => c.id), ['acc_shop']); assert.equal(v.posts[0].status, 'posted'); assert.equal(z.calls.find((c) => c.path.startsWith('/v2/posts/')).auth, `Bearer ${KEY}`);
  await api('POST', `${url}/post`, { channels: [{ id: 'acc_in', content: 'Bees' }] }, undefined, 400); await api('POST', `${url}/post`, { channels: [{ id: 'acc_shop', content: 'Honey' }] }); await until('sent', async () => !(await api('GET', url)).busy); assert.equal(z.made().at(-1).auth, `Bearer ${KEY2}`);
  await api('POST', `/api/projects/${MOVES}/workspace`, { workspace: 'ws-none00' }, undefined, 404);
});

test('two workspaces on one Zernio account: a channel is in one of them, until the user moves it', async () => {
  await api('POST', '/api/apps/zernio/disconnect', undefined, B); await api('POST', '/api/apps/zernio/key', { apiKey: KEY }, B);
  let b = await api('GET', '/api/zernio', undefined, B); assert.deepEqual(b.channels, []); assert.deepEqual(b.others.map((c) => [c.id, c.workspace.name]), [['acc_ig', 'Personal'], ['acc_in', 'Personal']]);
  assert.equal(await W.run(B, zernio.shared), true, 'agents can not read an account that is mixed');
  await api('POST', '/api/zernio/channels/acc_in/workspace', { workspace: B }); b = await api('GET', '/api/zernio', undefined, B); assert.deepEqual(b.channels.map((c) => c.id), ['acc_in']); assert.deepEqual((await api('GET', '/api/zernio')).channels.map((c) => c.id), ['acc_ig']);
  await api('POST', '/api/zernio/channels/acc_none/workspace', { workspace: B }, undefined, 404); await api('POST', `/api/zernio/projects/${OLD}/post`, { channels: [{ id: 'acc_in', content: 'x' }] }, undefined, 400);
  // A new channel is for the workspace that added it.
  const r = await api('POST', '/api/zernio/channels', { platform: 'facebook' }, B); z.accounts.push(acc('acc_fb', 'facebook', 'honey')); z.connection = 'connected'; await api('GET', `/api/zernio/channels/${r.id}`, undefined, B);
  assert.deepEqual((await api('GET', '/api/zernio')).channels.map((c) => c.id), ['acc_ig']); assert.deepEqual((await api('GET', '/api/zernio', undefined, B)).channels.map((c) => c.id), ['acc_in', 'acc_fb']);
});

test('agents work with the account of their project, not of a page', async () => {
  const used = []; gateway._setConnector(async () => { used.push(W.current()); return { listTools: async () => ({ tools: [{ name: 'list_accounts', inputSchema: { type: 'object' }, annotations: { readOnlyHint: true } }] }), callTool: async () => ({ content: [{ type: 'text', text: W.current() }] }), close: async () => {} }; });
  await api('POST', '/api/apps/zernio/disconnect', undefined, B); await api('POST', '/api/apps/zernio/key', { apiKey: KEY2 }, B); zernio.forget();
  const ask = (project) => gateway.callTool('zernio__list_accounts', {}, ['zernio'], 'worker', { agent: 'worker', project });
  const a = await ask(OLD); const b = await ask(MOVES); assert.equal(a.content[0].text, 'personal', JSON.stringify(a)); assert.equal(b.content[0].text, B, JSON.stringify(b)); assert.deepEqual(used, ['personal', B], 'two connections, never one for both');
  gateway._setConnector(null);
});

test('Google and Slack: a sign-in and a place for each', () => {
  vault.set('google.key', { clientId: 'x.apps.googleusercontent.com', clientSecret: 's' }); vault.set(`google.tokens.${B}`, { refresh_token: 'r', email: 'shop@example.test', scopes: [] });
  assert.equal(google.account().email ?? null, null); assert.equal(W.run(B, google.account).email, 'shop@example.test'); vault.del(`google.tokens.${B}`); vault.del('google.key');
  vault.set('key.slack', { apiKey: 'xoxb-1' }); write('.studio/slack.json', { to: 'UPERSONAL', on: true, team: 'My team', savedAt: at }); const b = W.run(B, slack.state); assert.equal(b.team, 'My team'); assert.ok(!b.to); assert.ok(!b.on); assert.equal(slack.state().to, 'UPERSONAL'); vault.del('key.slack');
});

test('the calendar shows one workspace: posts, automations, and what waits', async () => {
  const day = (n) => { const d = new Date(Date.now() + n * 86400000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const get = (w) => api('GET', `/api/calendar?from=${day(-3)}&to=${day(17)}`, undefined, w); const s = ctx.scheduler.items.find((x) => x.name === 'Shop one'); s.enabled = true; const b = await get(B); const a = await get();
  assert.ok(b.items.some((i) => i.kind === 'automation' && i.title === 'Shop one' && i.status === 'planned')); assert.ok(!a.items.some((i) => i.title === 'Shop one')); s.enabled = false;
  assert.deepEqual(a.items.filter((i) => i.kind === 'post').map((i) => [i.title, !!i.href]).sort(), [['Bees at home', true], ['Bees that move', false]], 'a post stays where it was posted from'); assert.deepEqual(b.items.filter((i) => i.kind === 'post').map((i) => i.title), ['Bees that move']);
  for (const q of ['', '?from=2026-01-01&to=2026-12-31', '?from=2026-02-02&to=2026-02-01', '?from=x&to=y']) await api('GET', `/api/calendar${q}`, undefined, undefined, 400);
  const from = +new Date(2026, 0, 5); assert.equal(timesOf('0 9 * * 1', from, from + 14 * 86400000).length, 2); const often = timesOf('*/5 * * * *', from, from + 2 * 86400000); assert.equal(often.length, 2); assert.ok(often.every((x) => x.many));
});

test('activity and Home of one workspace say nothing about the other', async () => {
  const t = JSON.stringify([await api('GET', '/api/activity', undefined, B), await api('GET', '/api/home', undefined, B), await api('GET', '/api/runs?short=1', undefined, B)]); assert.ok(t.includes('Bees that move')); assert.ok(!t.includes('Bees at home'));
  const s = await api('GET', '/api/status', undefined, B); assert.deepEqual(s.workspaces.map((w) => w.name), ['Personal', 'Honey shop']); assert.equal(s.workspace, B);
});
