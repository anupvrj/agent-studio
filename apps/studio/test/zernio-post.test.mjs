// Zernio's settings, "Post this reel" and "Your posts". Zernio is the stand-in from fake-zernio.mjs: nothing real is posted or
// asked. The project is made up in a temp folder, and the vault stays away from the macOS Keychain.
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { fakeZernio, KEY } from './fake-zernio.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)); const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-post-'))); const z = await fakeZernio();
for (const k of Object.keys(process.env)) if (/ELEVEN|HEYGEN|API_KEY/i.test(k)) delete process.env[k];
Object.assign(process.env, { SUITE_ROOT: tmp, FAKE_DIR: tmp, CLAUDE_BIN: path.join(here, 'fake-agent.mjs'), CODEX_BIN: path.join(here, 'fake-agent.mjs'), STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault'), STUDIO_VAULT_NO_KEYCHAIN: '1', PORT: '0', STUDIO_ZERNIO_URL: z.base });
const realFetch = globalThis.fetch; globalThis.fetch = (u, o) => { const h = new URL(u?.url || u).hostname; if (h !== '127.0.0.1') throw new Error(`The test tried to reach ${h}`); return realFetch(u, o); };
const write = (rel, t) => { const f = path.join(tmp, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof t === 'string' ? t : JSON.stringify(t)); return f; };
write('.claude/agents/worker.md', '---\nname: worker\ndescription: Works.\ntools: Read, Write\nmodel: sonnet\n---\n\nWork.\n');
const stages = [{ id: 'script', agent: 'worker', needs: [], outputs: [{ name: 'script', file: 'script.md' }] }, { id: 'render', agent: 'worker', needs: ['script'], outputs: [{ name: 'final', file: 'final.mp4' }] }];
write('pipelines/reel.yaml', { id: 'reel', name: 'Reel', stages });
const at = '2026-01-01T10:00:00.000Z'; let count = 0; let ID;
const project = () => {
  const id = `2026-01-01-1000-reel-${String((count += 1)).padStart(4, '0')}`; write(`projects/${id}/01-script/script.md`, '# Bees\n\nBees fly.\n'); write(`projects/${id}/02-render/final.mp4`, `VIDEO-${id}`);
  write(`projects/${id}/run.json`, { id, pipelineId: 'reel', title: 'Bees', goal: 'Bees', status: 'done', createdAt: at, updatedAt: at, finishedAt: at, pipeline: { id: 'reel', name: 'Reel', stages }, stages: stages.map((s, i) => ({ id: s.id, agent: 'worker', folder: `0${i + 1}-${s.id}`, needs: s.needs, gate: 'none', status: 'done', startedAt: at, finishedAt: at, model: 'sonnet', outputs: s.outputs.map((o) => o.file) })) });
  return id;
};
const IDS = Array.from({ length: 16 }, project);
const { headers } = await import('./browser.mjs'); const { handleApi } = await import('../server/api.js'); const apps = await import('../server/lib/apps.js'); const zernio = await import('../server/lib/zernio.js');
const card = apps.CATALOG.find((a) => a.id === 'zernio'); card.apiKey.check = card.apiKey.check.replace('https://api.zernio.com', z.base);
const srv = http.createServer(async (q, r) => { if (!(await handleApi(q, r))) { r.writeHead(404); r.end(); } }); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); const base = `http://127.0.0.1:${srv.address().port}`;
const ask = async (m, p, b, h = headers(base, { 'content-type': 'application/json' })) => { const r = await realFetch(base + p, { method: m, headers: h, body: b && JSON.stringify(b) }); return { status: r.status, j: await r.json() }; };
const api = async (m, p, b, status = 200) => { const r = await ask(m, p, b); assert.equal(r.status, status, `${m} ${p}: ${JSON.stringify(r.j).slice(0, 300)}`); assert.ok(!JSON.stringify(r.j).includes(KEY), 'the key never goes to the page'); return r.j; };
const view = (id = ID) => api('GET', `/api/zernio/projects/${id}`); const post = (b, status, id = ID) => api('POST', `/api/zernio/projects/${id}/post`, b, status);
const until = async (what, fn) => { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > 15000) assert.fail(`Timed out: ${what}`); await new Promise((ok) => setTimeout(ok, 25)); } };
const settled = (id = ID) => until('sending ends', async () => { const v = await view(id); return !v.busy && v; });
const { P } = await import('../server/lib/util.js'); const STATE = path.join(P.studio, 'projects'); const stateOf = (id) => path.join(STATE, `${id}.json`); const stateFile = (id) => JSON.parse(fs.readFileSync(stateOf(id), 'utf8'));
/** Makes the waiting between two looks at Zernio pass, by moving the clock. */
const later = async (ms, fn) => { const now = Date.now; Date.now = () => now() + ms; try { return await fn(); } finally { Date.now = now; } };
const both = [{ id: 'acc_ig', content: 'Bees fly.\n\n#bees' }, { id: 'acc_in', content: 'Bees at work.' }];
beforeEach(async () => { ID = IDS.pop(); z.calls.length = 0; z.mode = null; zernio.forget(); if (!apps.status('zernio').connected) await apps.saveApiKey('zernio', KEY); z.calls.length = 0; });
after(() => { srv.close(); srv.closeAllConnections(); z.close(); fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); setTimeout(() => process.exit(), 500).unref(); });

test('the panel: channels, plan and settings; agents can never be allowed to post', async () => {
  const s = await api('GET', '/api/zernio'); assert.equal(s.connected, true); assert.deepEqual(s.channels.map((c) => [c.name, c.handle, c.canPost]), [['Instagram', '@beesdaily', true], ['LinkedIn', 'Bee Keeper', true]]); assert.deepEqual(s.plan, { name: 'Free', used: 2, free: 2 });
  assert.deepEqual(s.settings, { off: [], captionFromScript: true, hashtags: true, firstComment: false, defaultTime: 'now', agentsRead: true });
  assert.deepEqual((await api('PUT', '/api/zernio', { off: ['acc_in'], defaultTime: 'ask' })).settings.off, ['acc_in']); const v = await view(); assert.deepEqual(v.channels.map((c) => c.ticked), [true, false]); assert.equal(v.settings.defaultTime, 'ask');
  for (const b of [{ agentsPost: true }, { agentsPost: false }, { other: 1 }, { hashtags: 'yes' }, { defaultTime: 'never' }, { off: 'acc_in' }, { off: ['../x'] }]) await api('PUT', '/api/zernio', b, 400);
  await api('PUT', '/api/zernio', { off: [], defaultTime: 'now' }); assert.ok(!fs.readFileSync(path.join(P.studio, 'prefs.json'), 'utf8').includes(KEY));
});

test('adding a channel gives Zernio’s own sign-in address, and only a safe one', async () => {
  const r = await api('POST', '/api/zernio/channels', { platform: 'facebook' }); assert.equal(r.url, `${z.base}/sign-in`); assert.deepEqual(JSON.parse(z.calls.at(-1).body), { platform: 'facebook', profileId: 'prof_1' });
  z.connection = 'connected'; assert.equal((await api('GET', `/api/zernio/channels/${r.id}`)).status, 'connected');
  z.authUrl = 'javascript:alert(1)'; await api('POST', '/api/zernio/channels', { platform: 'facebook' }, 502); z.authUrl = null; for (const platform of ['metaads', 'constructor', undefined]) await api('POST', '/api/zernio/channels', { platform }, 400);
});

test('only the user’s own browser can post: no halves, one half or another page is refused', async () => {
  const all = headers(base, { 'content-type': 'application/json' });
  for (const h of [{ 'content-type': 'application/json' }, { ...all, cookie: '' }, { ...all, 'x-studio-key': '' }, { ...all, origin: 'http://localhost:9999' }]) assert.ok([401, 403].includes((await ask('POST', `/api/zernio/projects/${ID}/post`, { channels: both }, h)).status));
  assert.ok([401, 403].includes((await ask('GET', '/api/zernio', undefined, { cookie: all.cookie })).status), 'reading needs both halves too'); assert.equal(z.made().length, 0); assert.equal(z.uploads.length, 0);
});

test('one press: one upload, one post per channel, own words, then state, link and numbers', async () => {
  const two = await Promise.all([1, 2].map(() => ask('POST', `/api/zernio/projects/${ID}/post`, { channels: both }))); assert.deepEqual(two.map((x) => x.status).sort(), [200, 409], 'two presses post once');
  let v = await settled(); assert.equal(z.uploads.length, 1); assert.equal(z.uploads[0].contentType, 'video/mp4'); assert.equal(z.files[z.uploads[0].id].toString(), `VIDEO-${ID}`); assert.equal(z.calls.find((c) => c.path.startsWith('/put/')).auth, null, 'the key does not go along with the file');
  const made = z.made().map((c) => ({ ...JSON.parse(c.body), idem: c.idem })); assert.equal(made.length, 2); assert.deepEqual(made.map((m) => [m.platforms[0].platform, m.platforms[0].accountId, m.content, m.publishNow]), [['instagram', 'acc_ig', both[0].content, true], ['linkedin', 'acc_in', both[1].content, true]]); assert.equal(new Set(made.map((m) => m.idem)).size, 2); assert.ok(made.every((m) => m.idem && m.externalId === m.idem));
  assert.deepEqual(v.posts.map((p) => p.status), ['posting', 'posting']); assert.ok(!/"(print|key)"/.test(JSON.stringify(v.posts)));
  z.end(z.posts.at(-2)); z.end(z.posts.at(-1), 'failed', 'Video too <b>long'); z.rows = [{ postId: z.posts.at(-2).id, accountId: 'acc_ig', platform: 'instagram', publishedAt: new Date().toISOString(), metrics: { views: 1240, likes: 86, saves: null } }];
  v = await later(5000, view); assert.deepEqual(v.posts.map((p) => p.status), ['posted', 'failed']); assert.match(v.posts[0].url, /^https:/); assert.equal(v.posts[0].numbers.views, 1240); assert.equal(v.posts[0].numbers.saves, null); assert.match(v.posts[1].error, /did not take it: Video too b long/);
  assert.equal(v.channels[0].state, 'done'); assert.equal(v.channels[0].canPost, false); await post({ channels: [both[0]], again: ['acc_ig'] }, 409);
  await post({ channels: [both[1]] }); await settled(); assert.equal(z.made().length, 3, 'a channel that refused it can be tried again, by hand'); assert.notEqual(z.made()[2].idem, z.made()[1].idem);
  write(`projects/${ID}/02-render/final.mp4`, 'NEWER'); v = await view(); assert.equal(v.channels[0].state, 'older'); assert.equal(v.channels[0].ticked, false); assert.equal((await post({ channels: [both[0]] }, 409)).needsConfirm, true); await post({ channels: [both[0]], again: ['acc_ig'] }); await settled(); assert.equal(z.made().length, 4);
});

test('no answer from Zernio: nothing is sent again, the post is looked up', async () => {
  z.mode = 'silent'; await post({ channels: [both[0]] }); await until('no answer', () => stateFile(ID).posts[0].status === 'unknown'); z.mode = 'down'; await view(); z.mode = null; await post({ channels: [both[0]] }, 409);
  const v = await later(5000, view); assert.equal(v.posts[0].status, 'posting', 'found under its number'); assert.equal(z.made().length, 1);
  const other = IDS.pop(); z.mode = 'lost'; await post({ channels: [both[0]] }, 200, other); await until('no answer', () => stateFile(other).posts[0].status === 'unknown'); z.mode = null; assert.equal((await later(5000, () => view(other))).posts[0].status, 'unknown', 'too early to say');
  const w = await later(200000, () => view(other)); assert.equal(w.posts[0].status, 'failed'); assert.match(w.posts[0].error, /did not reach Zernio/); const idem = z.made().at(-1).idem; const n = z.made().length; for (let i = 0; i < 3; i += 1) await later(300000, () => view(other)); assert.equal(z.made().length, n, 'looking never posts');
  await post({ channels: [both[0]] }, 200, other); await settled(other); assert.equal(z.made().at(-1).idem, idem, 'the same number, so it can not be there twice'); assert.equal(stateFile(other).posts.length, 1);
});

test('refused posts say why; a Studio that closed during the upload does not go on by itself', async () => {
  z.mode = 'refuse'; await post({ channels: [both[0]] }); let v = await settled(); assert.equal(v.posts[0].status, 'failed'); assert.match(v.posts[0].error, /refused the last posts/); z.mode = null;
  const other = IDS.pop(); const s = stateFile(ID); s.posts[0].status = 'uploading'; fs.writeFileSync(stateOf(other), JSON.stringify(s));
  const n = z.made().length; v = await view(other); assert.equal(v.posts[0].status, 'failed'); assert.match(v.posts[0].error, /closed during the upload/); assert.equal(z.made().length, n);
});

test('a time, a first comment, and everything that is not right is refused before the upload', async () => {
  const bad = [{}, { channels: [] }, { channels: [both[0], both[0]] }, { channels: [{ id: 'nope', content: 'x' }] }, { channels: [{ id: 'acc_ig', content: ' ' }] }, { channels: [{ id: 'acc_ig', content: 'x'.repeat(2201) }] }, { channels: both, when: 'soon' }, { channels: both, when: '2030-01-01T10:00' }, { channels: both, when: new Date(Date.now() - 1000).toISOString() }, { channels: both, when: new Date(Date.now() + 1e7).toISOString(), timezone: 'Mars/Base' }, { channels: both, firstComment: 'x'.repeat(1001) }];
  for (const b of bad) await post(b, 400); z.accounts[1].needsReconnection = true; await post({ channels: [both[1]] }, 409); z.accounts[1].needsReconnection = false; assert.equal(z.calls.filter((c) => c.method === 'POST').length, 0);
  const when = new Date(Date.now() + 86400000).toISOString(); await post({ channels: both, when, timezone: 'Asia/Kolkata', firstComment: 'Link here' }); const v = await settled(); assert.deepEqual(v.posts.map((p) => p.status), ['scheduled', 'scheduled']);
  for (const c of z.made()) { const b = JSON.parse(c.body); assert.equal(b.publishNow, undefined); assert.equal(b.scheduledFor, when); assert.equal(b.timezone, 'Asia/Kolkata'); assert.equal(b.platforms[0].platformOptions.firstComment, 'Link here'); }
});

test('Your posts: also from before the Studio, filtered, compared, and asked at most once an hour', async () => {
  const day = (n) => new Date(Date.now() - n * 86400000).toISOString(); const row = (id, accountId, platform, n, metrics, more = {}) => ({ postId: null, platformPostId: id, accountId, platform, publishedAt: day(n), platformPostUrl: `https://example.test/${id}`, metrics, post: { content: `${id} text\nmore`, mediaType: 'video', videoDurationSeconds: 31 }, ...more });
  fs.rmSync(path.join(P.studio, 'zernio-posts.json'), { force: true }); // the reels of the tests before
  await post({ channels: [both[0]] }); await settled(); const mine = z.posts.at(-1).id;
  z.rows = [row('new', 'acc_ig', 'instagram', 0, { views: 300, likes: 30, saves: 3, averageWatchTime: 6.2 }, { postId: mine }), row('old', 'acc_ig', 'instagram', 40, { views: 100, likes: 10, saves: 1 }), row('in', 'acc_in', 'linkedin', 50, { views: 100, likes: 5, saves: null }), row('before', 'acc_ig', 'instagram', 120, { views: 250, likes: 90, saves: 4 })]; z.growth = (id, to) => (to === day(0).slice(0, 10) ? 20 : 10);
  z.calls.length = 0; const p = await api('GET', '/api/zernio/posts?days=90'); assert.deepEqual(p.rows.map((r) => r.madeIn), ['Studio', 'Before Studio', 'Before Studio']); assert.equal(p.rows[0].title, 'new text', 'the first line of the caption'); assert.equal(p.rows[0].project, ID); assert.equal(p.rows[1].title, 'old text'); assert.equal(p.rows[0].numbers.averageWatchTime, 6200); assert.equal(p.rows[2].numbers.saves, null);
  assert.deepEqual(p.totals, { views: { value: 500, change: 100 }, likes: { value: 45, change: -50 }, saves: { value: 4, change: 0 }, followers: { value: 40, change: 100 } });
  const n = z.calls.length; const one = await api('GET', '/api/zernio/posts?days=90&channel=acc_in'); assert.equal(one.rows.length, 1); assert.equal(one.totals.saves.value, null); await api('GET', '/api/zernio/posts?days=90'); assert.equal(z.calls.length, n, 'kept for an hour');
  z.mode = 'busy'; const old = await later(3700000, () => api('GET', '/api/zernio/posts?days=90')); assert.equal(old.old, true); assert.equal(old.rows.length, 3); z.mode = null; z.growth = null; zernio.forget(); assert.equal((await api('GET', '/api/zernio/posts')).totals.followers.value, null, 'a plan without followers');
});

test('Your posts: a reel posted here shows at once, also when Zernio does not list it, and LinkedIn’s limit is said', async () => {
  const get = (q = '') => api('GET', `/api/zernio/posts?days=30${q}`); const here = (p) => p.rows.filter((r) => r.project === ID); z.rows = []; z.growth = null;
  await get(); await post({ channels: both }); await settled(); const [ig, li] = z.posts.slice(-2); assert.equal(here(await get()).length, 0, 'not out yet'); z.end(ig); z.end(li);
  let p = await later(5000, get); assert.deepEqual(here(p).map((r) => [r.channel, r.title, r.madeIn, r.numbers.views]).sort(), [['Instagram', 'Bees fly.', 'Studio', null], ['LinkedIn', 'Bees at work.', 'Studio', null]]); assert.ok(here(p).every((r) => r.url && r.at)); assert.deepEqual(p.unlisted, ['acc_in']);
  const now = new Date().toISOString(); z.rows = [{ postId: li.id, accountId: 'acc_in', platform: 'linkedin', publishedAt: now, unlisted: true, metrics: { views: 53, likes: 4 } }, { postId: ig.id, accountId: 'acc_ig', platform: 'instagram', publishedAt: now, metrics: { views: 900, likes: 8 } }];
  p = await later(400000, () => get('&channel=acc_in')); assert.equal(here(p)[0].numbers.views, 53, 'no numbers yet is not kept for an hour'); assert.equal(p.totals.views.value, 53);
  p = await later(3700000, get); assert.equal(here(p).length, 2, 'once Zernio lists it, it is not there twice'); assert.equal(here(p).find((r) => r.platform === 'instagram').numbers.views, 900);
  assert.deepEqual((await get('&channel=acc_ig')).unlisted, []); const me = z.accounts[1].profileUrl; z.accounts[1].profileUrl = 'https://www.linkedin.com/company/bees'; zernio.forget(); assert.deepEqual((await get()).unlisted, [], 'a company page lists its posts'); z.accounts[1].profileUrl = me;
});

test('Your posts: named by the first line of the caption, then the project, then "Untitled post"', async () => {
  const titles = async () => Object.fromEntries((await api('GET', '/api/zernio/posts?days=30')).rows.map((r) => [r.url, r.title])); const now = new Date().toISOString(); z.rows = []; z.growth = null;
  await post({ channels: [{ id: 'acc_ig', content: '\n  \n  Bees   dance a map.  \n\n#bees' }, both[1]] }); await settled(); const [ig, li] = z.posts.slice(-2); z.end(ig); z.end(li); const at = (p) => p.platforms[0].platformPostUrl;
  assert.equal((await later(5000, titles))[at(ig)], 'Bees dance a map.', 'a post already saved, not in the list of Zernio yet');
  const row = (p, accountId, platform, content) => ({ postId: p.id, accountId, platform, platformPostUrl: at(p), publishedAt: now, metrics: {}, post: { content } }); z.rows = [row(ig, 'acc_ig', 'instagram', 'Changed on Instagram.\nMore'), row(li, 'acc_in', 'linkedin', ''), { postId: null, platformPostId: 'none', accountId: 'acc_ig', platform: 'instagram', platformPostUrl: 'https://www.example.test/p/none', publishedAt: now, metrics: {}, post: { content: ' \n ' } }]; zernio.forget();
  let t = await titles(); assert.equal(t[at(ig)], 'Changed on Instagram.'); assert.equal(t[at(li)], 'Bees at work.', 'LinkedIn gives no words, the saved ones are used'); assert.equal(t['https://www.example.test/p/none'], 'Untitled post');
  const f = path.join(P.studio, 'zernio-posts.json'); const was = fs.readFileSync(f, 'utf8'); fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(was), gone: { projectId: 'deleted', title: 'Old bees', at: now } }));
  z.rows.push(row({ id: 'gone', platforms: [{ platformPostUrl: 'https://www.example.test/p/gone' }] }, 'acc_in', 'linkedin', '')); zernio.forget(); t = await titles(); assert.equal(t['https://www.example.test/p/gone'], 'Old bees', 'no caption left: the name of the project'); fs.writeFileSync(f, was);
});

test('Your posts: a channel whose first posts are still coming is asked again after minutes, LinkedIn is not', async () => {
  const asked = () => z.calls.filter((c) => c.path === '/v2/metrics/posts' && c.query.accountId).length; const get = () => api('GET', '/api/zernio/posts?days=30'); z.rows = [];
  z.syncing = ['acc_ig']; await get(); await later(400000, get); assert.equal(asked(), 2); zernio.forget(); z.calls.length = 0; z.syncing = ['acc_in']; await get(); await later(400000, get); assert.equal(asked(), 1); z.syncing = undefined;
});

test('disconnected: nothing is posted and nothing is asked', async () => {
  apps.disconnect('zernio'); assert.equal((await api('GET', '/api/zernio')).connected, false); assert.equal((await view()).connected, false); assert.equal((await api('GET', '/api/zernio/posts')).connected, false); await post({ channels: both }, 409); assert.equal(z.calls.length, 0);
});
