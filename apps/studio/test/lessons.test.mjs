// Reel lessons: counted from made-up numbers of a stand-in Zernio (fake-zernio.mjs), checked on made-up projects in a temp folder.
// Nothing real is posted or asked, and the vault stays away from the macOS Keychain.
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { fakeZernio, KEY } from './fake-zernio.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)); const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-lessons-'))); const z = await fakeZernio();
for (const k of Object.keys(process.env)) if (/ELEVEN|HEYGEN|API_KEY/i.test(k)) delete process.env[k];
Object.assign(process.env, { SUITE_ROOT: tmp, FAKE_DIR: tmp, CLAUDE_BIN: path.join(here, 'fake-agent.mjs'), CODEX_BIN: path.join(here, 'fake-agent.mjs'), STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault'), STUDIO_VAULT_NO_KEYCHAIN: '1', PORT: '0', STUDIO_ZERNIO_URL: z.base });
const realFetch = globalThis.fetch; globalThis.fetch = (u, o) => { const h = new URL(u?.url || u).hostname; if (h !== '127.0.0.1') throw new Error(`The test tried to reach ${h}`); return realFetch(u, o); };
const write = (rel, t) => { const f = path.join(tmp, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof t === 'string' || Buffer.isBuffer(t) ? t : JSON.stringify(t)); return f; };
write('.claude/agents/worker.md', '---\nname: worker\ndescription: Works.\ntools: Read, Write\nmodel: sonnet\n---\n\nWork.\n');
const stages = [{ id: 'script', agent: 'worker', needs: [], outputs: [{ name: 'beats', file: 'beats.json' }] }, { id: 'storyboard', agent: 'worker', needs: ['script'], gate: 'approval', outputs: [{ name: 'board', file: 'storyboard.json' }] }, { id: 'render', agent: 'worker', needs: ['storyboard'], gate: 'approval', outputs: [{ name: 'final', file: 'final.mp4' }] }];
write('pipelines/reel.yaml', { id: 'reel', name: 'Reel', stages }); const at = '2026-01-01T10:00:00.000Z'; let count = 0;
const HIDES = ['Your office job changed this week.', 'Hive 6 can finish a task while you are in a meeting.', 'You give it the goal, and it plans the steps.', 'So what is left for you?', 'With Hive 6 you only check the result.', 'Send this to a friend with too many reports.'];
const NAMES = ['Hive 6 just did my office job.', ...HIDES.slice(1)];
/** A project that is at one step: 'script' or 'storyboard' waits for its approval, or 'done'. */
const project = ({ lines = HIDES, scene = {}, step = 'script', status, end = 40 } = {}) => {
  const id = `2026-01-01-1000-reel-${String((count += 1)).padStart(4, '0')}`; const n = { script: 1, storyboard: 2, done: 3 }[step];
  write(`projects/${id}/01-script/beats.json`, lines.map((t, i) => ({ id: `b${i + 1}`, vo_text: t, on_screen_text: '', seconds: end / lines.length })));
  if (n > 1) write(`projects/${id}/02-storyboard/storyboard.json`, { scenes: [{ id: 's1', start: 0, end: 4, brief: 'Light canvas. The number 2x in large type, two pill bars race under it.', template: 'custom', ...scene }, { id: 's2', start: 4, end: 8, brief: 'A man at his desk' }] });
  if (n > 2) write(`projects/${id}/03-render/final.mp4`, `VIDEO-${id}`);
  write(`projects/${id}/run.json`, { id, pipelineId: 'reel', title: 'Office jobs', goal: 'Office jobs', status: status || (step === 'done' ? 'done' : 'waiting_approval'), createdAt: at, updatedAt: at, pipeline: { id: 'reel', name: 'Reel', stages }, stages: stages.map((s, i) => ({ id: s.id, agent: 'worker', folder: `0${i + 1}-${s.id}`, needs: s.needs, ...(s.gate ? { gate: s.gate } : {}), status: i < n ? 'done' : i === n && !status ? 'waiting_approval' : 'pending', ...(i < n ? { finishedAt: at } : {}) })) });
  return id;
};
const P1 = { hidden: project(), hidden2: project(), named: project({ lines: NAMES }), long: project({ lines: NAMES, end: 190 }), noAsk: project({ lines: [...NAMES.slice(0, 5), 'That is all.'] }), brand: project({ lines: ['BeeCoach helps you.', ...HIDES.slice(1)] }), board: project({ lines: NAMES, step: 'storyboard' }), face: project({ lines: NAMES, step: 'storyboard', scene: { brief: 'The founder looks into the camera, the words over the photo.' } }), unsure: project({ lines: NAMES, step: 'storyboard', scene: { brief: 'Full-screen photo with the title over it, slow push in.' } }), done: project({ step: 'done' }) };
const { headers } = await import('./browser.mjs'); const { handleApi } = await import('../server/api.js'); const apps = await import('../server/lib/apps.js'); const zernio = await import('../server/lib/zernio.js'); const lessons = await import('../server/lib/lessons.js');
const card = apps.CATALOG.find((a) => a.id === 'zernio'); card.apiKey.check = card.apiKey.check.replace('https://api.zernio.com', z.base);
const srv = http.createServer(async (q, r) => { if (!(await handleApi(q, r))) { r.writeHead(404); r.end(); } }); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); const base = `http://127.0.0.1:${srv.address().port}`;
const ask = async (m, p, b, h = headers(base, { 'content-type': 'application/json' })) => { const r = await realFetch(base + p, { method: m, headers: h, body: b && JSON.stringify(b) }); return { status: r.status, j: await r.json().catch(() => null) }; };
const api = async (m, p, b, status = 200) => { const r = await ask(m, p, b); assert.equal(r.status, status, `${m} ${p}: ${JSON.stringify(r.j).slice(0, 300)}`); return r.j; };
const FILE = path.join(tmp, '.studio', 'reel-lessons.json'); const store = () => JSON.parse(fs.readFileSync(FILE, 'utf8')); const DAY = 86400000;

// 24 reels, one a day: 6 open on text (75%), 4 on a face (50%), 6 on the product (62%), 8 on the maker (55%).
const reel = (code, ago, m, content = `Reel ${code}`, sec = 60) => ({ accountId: 'acc_ig', postId: `p-${code}`, platformPostId: code, publishedAt: new Date(Date.now() - ago * DAY).toISOString(), platform: 'instagram', platformPostUrl: `https://www.instagram.com/reel/${code}/`, post: { content, mediaType: 'video', videoDurationSeconds: sec }, metrics: { views: 400, likes: 3, saves: 1, shares: 1, comments: 0, averageWatchTime: 9, ...m } });
const reels = {}; const rows = []; const add = (kind, n, skip, views, more = {}) => { for (let i = 1; i <= n; i += 1) { const code = `${kind}AAAA${i}`; reels[code] = { opening: kind, ...(kind === 'text' && i < 3 ? { hides: ['Comb', 'Nectar'][i - 1] } : {}) }; rows.push(reel(code, 5 + rows.length, { skipRate: skip + i, views: views + i, ...more }, undefined, kind === 'camera' && i < 4 ? 200 : 60)); } };
add('text', 6, 72, 500); add('face', 4, 48, 1500, { shares: 9 }); add('product', 6, 59, 300); add('camera', 8, 52, 420);
const fresh = () => { z.rows = [...rows, reel('newAAAA1', 1, { views: 90, skipRate: null }), { ...reel('x', 6, {}), accountId: 'acc_in', postId: 'li1', platform: 'linkedin', platformPostUrl: 'https://www.linkedin.com/feed/1', metrics: { views: 20 } }]; };
beforeEach(async () => { fresh(); z.calls.length = 0; z.mode = null; zernio.forget(); write('.studio/reel-lessons.json', { brand: 'BeeCoach', reels }); if (!apps.status('zernio').connected) await apps.saveApiKey('zernio', KEY); });
after(() => { srv.close(); srv.closeAllConnections(); z.close(); fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); setTimeout(() => process.exit(), 500).unref(); });

test('Your posts: Instagram first, the usual reel, and a lesson for each reel that is 2 days old', async () => {
  const d = await api('GET', '/api/lessons/posts?days=180'); assert.equal(d.channel, 'acc_ig'); assert.equal(d.rows.length, 25); assert.equal(d.usual.reels, 24); assert.ok(d.usual.skip > 57 && d.usual.skip < 61); assert.equal(d.usual.watch, 9000); assert.equal(d.sums.reels, 25);
  const by = Object.fromEntries(d.rows.map((r) => [r.key, r])); const t = by.textAAAA1; assert.equal(t.tone, 'worse'); assert.equal(t.lesson, 'ready'); assert.match(t.held, /does not say Comb/); assert.equal(t.next, 'Say the name or the news in the first line.');
  assert.equal(by.faceAAAA1.tone, 'better'); assert.match(by.faceAAAA1.worked, /face or place people know.*9 people sent it on/); assert.equal(by.newAAAA1.lesson, 'waiting'); assert.ok(Date.parse(by.newAAAA1.due) > Date.now());
  const all = await api('GET', '/api/lessons/posts?days=180&channel=all'); assert.equal(all.channel, null); const li = all.rows.find((r) => r.platform === 'linkedin'); assert.equal(li.lesson, null); assert.equal(li.numbers.skipRate, null);
  for (const h of [{}, { cookie: headers(base, {}).cookie }]) assert.ok([401, 403].includes((await ask('GET', '/api/lessons/posts', undefined, h)).status), 'only the user’s own page reads it');
});

test('lessons in use: proof, strong or early, a switch that stays, and one that is not true any more', async () => {
  await api('GET', '/api/lessons/posts?days=180'); let l = (await api('GET', '/api/lessons')).lessons; const get = (id) => l.find((x) => x.id === id);
  assert.deepEqual(get('face'), { id: 'face', title: 'Open on a face or place people know', text: 'Skipped 51% with one, 76% with text only', reels: 10, level: 'early', on: true }); assert.equal(get('name').text, 'Comb lost 73%, Nectar lost 74%'); assert.equal(get('name').level, 'early');
  assert.equal(get('product').title, "Bring BeeCoach in after the viewer's problem"); assert.equal(get('product').text, 'None that opened on it passed 400 views'); assert.equal(get('daily'), undefined, 'nothing to compare: always one a day');
  l = (await api('PUT', '/api/lessons/face', { on: false })).lessons; assert.equal(get('face').on, false); assert.equal(store().use.face, false); await api('PUT', '/api/lessons/face', { on: 'yes' }, 400); await api('PUT', '/api/lessons/constructor', { on: true }, 404);
  z.rows = z.rows.map((r) => (r.platformPostId?.startsWith('face') ? { ...r, metrics: { ...r.metrics, skipRate: 90 } } : r)); zernio.forget(); await api('GET', '/api/lessons/posts?days=180'); l = (await api('GET', '/api/lessons')).lessons; assert.equal(get('face').level, 'no longer');
});

test('Keep and Not right: a reel that is not right does not count any more', async () => {
  await api('POST', '/api/lessons/reels/textAAAA1', { verdict: 'no' }); const d = await api('GET', '/api/lessons/posts?days=180'); assert.equal(d.rows.find((r) => r.key === 'textAAAA1').lesson, 'no'); assert.equal((await api('GET', '/api/lessons')).lessons.find((x) => x.id === 'name').text, 'Nectar lost 74%');
  await api('POST', '/api/lessons/reels/textAAAA1', { verdict: null }); await api('POST', '/api/lessons/reels/textAAAA2', { verdict: 'keep' }); const e = await api('GET', '/api/lessons/posts?days=180'); assert.deepEqual(['textAAAA1', 'textAAAA2'].map((k) => e.rows.find((r) => r.key === k).lesson), ['ready', 'kept']);
  await api('POST', '/api/lessons/reels/__proto__', { verdict: 'no' }, 404); await api('POST', '/api/lessons/reels/a%2F..%2Fb', { verdict: 'no' }, 404); await api('POST', '/api/lessons/reels/textAAAA2', { verdict: 'bad' }, 400);
});

test('the pictures of the first seconds are only served from their own folder', async () => {
  write('.studio/reel-frames/textAAAA1/0.jpg', Buffer.from([0xff, 0xd8, 0xff])); write('.studio/reel-frames/secret.jpg', 'x'); const d = await api('GET', '/api/lessons/posts?days=180'); assert.deepEqual(d.rows.find((r) => r.key === 'textAAAA1').frames, ['/api/reel-frames/textAAAA1/0']);
  assert.equal((await ask('GET', '/api/reel-frames/textAAAA1/0')).status, 200); for (const p of ['textAAAA1/1', 'textAAAA1/9', '..%2Freel-frames%2FtextAAAA1/0', '..%2F..%2F.studio/0', 'textAAAA1/..%2F..%2Fsecret']) assert.equal((await ask('GET', `/api/reel-frames/${p}`)).status, 404, p);
});

const tips = async (id) => (await api('GET', `/api/projects/${id}/chat`)).tips;
test('the script warning: only when the first line hides the name the script is about', async () => {
  assert.deepEqual(await tips(P1.hidden), [], 'no numbers yet: no warning'); await api('GET', '/api/lessons/posts?days=180');
  const [t] = await tips(P1.hidden); assert.equal(t.title, 'Line 1 does not say Hive 6'); assert.equal(t.text, 'Comb and Nectar also hid the name. They lost 73% and 74% in 3 seconds.'); assert.equal(t.kind, 'lesson'); assert.equal(t.line, 'b1');
  const chat = await api('GET', `/api/projects/${P1.hidden}/chat`); assert.ok(chat.waits.every((w) => w.kind !== 'lesson'), 'a warning is never something that waits'); assert.equal((await api('GET', `/api/projects/${P1.hidden}/steps/script`)).tips.length, 1);
  assert.deepEqual(await tips(P1.named), []); assert.deepEqual(await tips(P1.done), [], 'a finished project is left alone'); assert.match((await tips(P1.long))[0].title, /3 min 10 s/); assert.match((await tips(P1.noAsk))[0].title, /no reason to send/); assert.equal((await tips(P1.brand))[0].title, 'Line 1 opens on BeeCoach');
  await api('PUT', '/api/lessons/name', { on: false }); assert.deepEqual(await tips(P1.hidden), []);
});

test('Keep it: this project is not asked again, the others are', async () => {
  await api('GET', '/api/lessons/posts?days=180'); await api('POST', `/api/projects/${P1.hidden2}/lessons/script%3Aname/keep`, {}); assert.deepEqual(await tips(P1.hidden2), []); assert.equal((await tips(P1.hidden)).length, 1); await api('POST', `/api/projects/${P1.hidden2}/lessons/script%3Aname/keep`, {}, 409);
});

test('Fix line 1: a suggested line is written in as a change by hand, and the warning goes', async () => {
  await api('GET', '/api/lessons/posts?days=180'); const { P } = await import('../server/lib/util.js'); const f = path.join(P.studio, 'projects', `${P1.hidden}.json`); const { sha } = await import('../server/lib/util.js');
  const L = new lessons.Lessons({ ...(await import('../server/api.js')).ctx, ask: async () => ({ text: '"Hive 6 just did my office job."\n' }) }); assert.ok(L.store, 'the Studio’s own parts'); assert.equal((await L.suggest(P1.hidden)).text, 'Hive 6 just did my office job.');
  assert.equal(JSON.parse(fs.readFileSync(f, 'utf8')).lessonTry.for, sha(HIDES[0])); assert.equal((await tips(P1.hidden))[0].try, 'Hive 6 just did my office job.');
  await api('POST', `/api/projects/${P1.hidden}/lessons/script%3Aname/fix`, {}); assert.deepEqual(await tips(P1.hidden), []); assert.equal(JSON.parse(fs.readFileSync(path.join(tmp, 'projects', P1.hidden, '01-script', 'beats.json'), 'utf8'))[0].vo_text, 'Hive 6 just did my office job.');
});

test('the storyboard warning: only when scene 1 is surely words and shapes', async () => {
  await api('GET', '/api/lessons/posts?days=180'); const [t] = await tips(P1.board); assert.equal(t.title, 'Scene 1 has no clear face'); assert.equal(t.scene, 's1'); assert.match(t.text, /lose 51% in 3 seconds. Text-only openings lose 76%/); assert.deepEqual(await tips(P1.face), []); assert.deepEqual(await tips(P1.unsure), [], 'a photo may show a face: no warning');
});

test('the expected result is shown on Deliver, kept with the post, and compared after 2 and 7 days', async () => {
  await api('GET', '/api/lessons/posts?days=180'); const c = (await api('GET', `/api/projects/${P1.done}/steps/deliver`)).content.expected; assert.equal(c.from, 'text'); assert.ok(c.low >= 68 && c.high <= 80 && c.high - c.low >= 8, `${c.low} to ${c.high}`);
  await api('POST', `/api/zernio/projects/${P1.done}/post`, { channels: [{ id: 'acc_ig', content: 'Office jobs' }, { id: 'acc_in', content: 'Office jobs' }] }); const f = path.join(tmp, '.studio', 'projects', `${P1.done}.json`); const recs = () => JSON.parse(fs.readFileSync(f, 'utf8')).posts;
  for (let i = 0; i < 400 && !recs().every((r) => r.postId); i += 1) await new Promise((ok) => setTimeout(ok, 25)); const ig = () => recs().find((r) => r.platform === 'instagram'); assert.equal(ig().expected.low, c.low); assert.deepEqual(ig().learn, { opening: 'text', hides: 'Hive 6', seconds: 40 }); assert.equal(recs().find((r) => r.platform === 'linkedin').expected, undefined);
  const v = await api('GET', `/api/zernio/projects/${P1.done}`); assert.ok(!JSON.stringify(v.posts).includes('expected'), 'the panel gets none of it');
  const post = z.posts.find((p) => p.platforms[0].accountId === 'acc_ig'); z.end(post); const { ctx } = await import('../server/api.js'); ctx.poster.put(P1.done, ig().ref, { status: 'posted', postedAt: new Date(Date.now() - 3 * DAY).toISOString() });
  z.rows.push({ ...reel('mineAAA1', 3, { views: 1240, skipRate: 48, shares: 9, averageWatchTime: 14 }), postId: ig().postId }); zernio.forget(); assert.equal(await ctx.content.lessons.check(), 1); assert.equal(ig().checks[2].skipRate, 48); assert.equal(await ctx.content.lessons.check(), 0, 'once for each day');
  const r = (await api('GET', '/api/lessons/posts?days=180')).rows.find((x) => x.key === 'mineAAA1'); assert.equal(r.result.how, 'better'); assert.equal(r.result.skip, 48); assert.equal(r.project, P1.done);
});

test('the agents get the lessons in use, and nothing before there are any', async () => {
  assert.equal(lessons.forPrompt(['beats.json']), ''); await api('GET', '/api/lessons/posts?days=180'); const s = lessons.forPrompt(['beats.json']); assert.match(s, /The first spoken line says the name/); assert.ok(!/readable words/.test(s)); assert.match(lessons.forPrompt(['storyboard.json']), /shows a face or a real place/); assert.equal(lessons.forPrompt(['cues.json']), '');
  assert.ok(z.calls.every((c) => c.method === 'GET'), 'reading only');
});

test('what a script is about', () => {
  const l = (...t) => t.map((text, i) => ({ id: i, text })); const three = ['Bees know Nectar well.', 'With Nectar they win.', 'Try Nectar today.'];
  assert.equal(lessons.hidden(l('We all know this guy.', ...three)), 'Nectar'); assert.equal(lessons.hidden(l('Nectar is new.', ...three)), null); assert.equal(lessons.hidden(l('Did Comb win?', ...three)), null, 'it names somebody'); assert.equal(lessons.hidden(l('A short one.', 'Now go.', 'Now stop.')), null);
  assert.equal(lessons.opening({ brief: 'Close-up portrait of the founder, big title' }), 'face'); assert.equal(lessons.opening({ brief: 'Animated headline on a plain background, no people, a bar chart grows' }), 'text'); assert.equal(lessons.opening({ template: 'custom' }), null);
});

test('the page "Your posts": in the main menu, out of Activity, and the old addresses lead to it', async () => {
  const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'); const menu = read('components/Shell.jsx'); assert.match(menu, /href: '\/activity'[^\n]+\n\s+\{ href: '\/posts', label: 'Your posts'/, 'right after Activity');
  const all = await (await import('../next.config.mjs')).default.redirects(); const from = all.filter((r) => r.source === '/activity'); assert.deepEqual(from.map((r) => [r.has[0].key, r.has[0].value, r.destination, r.permanent]), [['view', 'posts', '/posts', false], ['view', 'lessons', '/posts', false]], 'Activity itself stays');
  assert.doesNotMatch(read('components/views/activity/Activity.jsx'), /YourPosts|LessonsInUse/); assert.match(read('components/views/project/PostReel.jsx'), /href="\/posts"/);
});

test('the picture of a post: fetched once from the address Zernio gave, without the key, and only real pictures', async () => {
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 1]); z.covers = { a: { type: 'image/jpeg', data: jpg }, b: { type: 'text/html', data: '<script>' } }; const pic = { textAAAA2: `${z.base}/cover/a`, faceAAAA1: `${z.base}/cover/b`, faceAAAA2: 'http://169.254.169.254/x' };
  z.rows = z.rows.map((r) => (pic[r.platformPostId] ? { ...r, post: { ...r.post, thumbnailUrl: pic[r.platformPostId] } } : r)); zernio.forget(); const d = await api('GET', '/api/lessons/posts?days=180'); const by = Object.fromEntries(d.rows.map((r) => [r.key, r]));
  assert.match(by.textAAAA2.cover, /^\/api\/post-covers\/[0-9a-f]{16}$/); assert.equal(by.textAAAA3.cover, null); assert.ok(!JSON.stringify(d).includes('/cover/'), 'the address stays here');
  assert.equal((await ask('GET', by.textAAAA2.cover)).status, 200); assert.equal((await ask('GET', by.textAAAA2.cover)).status, 200); const got = z.calls.filter((c) => c.path === '/cover/a'); assert.equal(got.length, 1); assert.equal(got[0].auth, null);
  for (const p of [by.faceAAAA1.cover, by.faceAAAA2.cover, '/api/post-covers/0000000000000000', '/api/post-covers/..%2F..%2Fx']) assert.equal((await ask('GET', p)).status, 404, p);
  assert.ok([401, 403].includes((await ask('GET', by.textAAAA2.cover, undefined, {})).status), 'only a connected browser');
});

test('"Your posts" for the last 7 days and for the user\'s own dates, and nothing older than a year', async () => {
  const day = (n) => { const d = new Date(); const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; }; const local = (at) => { const x = new Date(at); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const week = await api('GET', '/api/lessons/posts?days=7'); assert.equal(week.days, 7); assert.ok(week.rows.length && week.rows.every((r) => Date.now() - Date.parse(r.at) < 8 * DAY)); const all = await api('GET', '/api/lessons/posts?days=180');
  const d = await api('GET', `/api/lessons/posts?from=${day(12)}&to=${day(8)}`); assert.equal(d.days, null); assert.deepEqual([d.from, d.to], [day(12), day(8)]);
  assert.deepEqual(d.rows.map((r) => r.id), all.rows.filter((r) => local(r.at) >= day(12) && local(r.at) <= day(8)).map((r) => r.id), 'both days are in it'); assert.ok(d.rows.length >= 4); assert.equal(d.sums.views, d.rows.reduce((a, r) => a + r.numbers.views, 0), 'the tiles follow'); assert.equal(d.usual.skip, all.usual.skip, 'what is usual does not');
  const n = z.calls.length; await api('GET', `/api/lessons/posts?from=${day(12)}&to=${day(8)}`); assert.equal(z.calls.length, n, 'kept for an hour'); await api('GET', `/api/lessons/posts?from=${day(364)}&to=${day(0)}`);
  const c = z.calls.filter((x) => x.path.startsWith('/v2/metrics/posts')).at(-1); assert.ok(c); for (const q of [`from=${day(8)}&to=${day(12)}`, `from=${day(8)}`, 'from=2026-02-31&to=2026-03-01', 'from=x&to=y', `from=${day(400)}&to=${day(0)}`]) assert.equal((await ask('GET', `/api/lessons/posts?${q}`)).status, 400, q);
});

test('a LinkedIn post of a Studio reel shows the cover of its project, and one from elsewhere has none', async () => {
  write(`projects/${P1.done}/03-render/cover.jpg`, Buffer.from([0xff, 0xd8, 0xff])); const made = write('.studio/zernio-posts.json', { li1: { projectId: P1.done, title: 'Office jobs', at } });
  try {
    z.rows.push({ ...z.rows.at(-1), postId: 'li2', platformPostId: 'y', platformPostUrl: 'https://www.linkedin.com/feed/2' }); zernio.forget(); const li = (await api('GET', '/api/lessons/posts?days=180&channel=all')).rows.filter((r) => r.platform === 'linkedin');
    assert.match(li.find((r) => r.postId === 'li1').still, /\/image\?stage=render&path=cover\.jpg&w=480$/); assert.equal(li.find((r) => r.postId === 'li2').still, null);
    z.covers = { v: { type: 'video/mp4', data: 'x' } }; z.rows = z.rows.map((r) => (r.postId === 'li1' ? { ...r, post: { ...r.post, thumbnailUrl: `${z.base}/cover/v` } } : r)); zernio.forget(); const bad = (await api('GET', '/api/lessons/posts?days=180&channel=all')).rows.find((r) => r.postId === 'li1');
    assert.equal((await ask('GET', bad.cover)).status, 404); assert.ok(bad.still, 'the page has the cover to fall back on'); assert.match(fs.readFileSync(new URL('../components/views/posts/Card.jsx', import.meta.url), 'utf8'), /\[r\.cover, r\.still, /);
    const run = path.join(tmp, `projects/${P1.done}/run.json`); const was = fs.readFileSync(run, 'utf8'); const r = JSON.parse(was); r.stages.push({ id: 'thumbnails', agent: 'worker', folder: '04-thumbnails', needs: ['render'], status: 'done' }); r.pipeline.stages.push({ id: 'thumbnails', agent: 'worker', needs: ['render'], outputs: [{ name: 'cover', file: 'cover.jpg' }] });
    fs.writeFileSync(run, JSON.stringify(r)); write(`projects/${P1.done}/04-thumbnails/cover.jpg`, Buffer.from([0xff, 0xd8, 0xff, 2]));
    const l = Object.assign(Object.create(lessons.Lessons.prototype), { store: { needRun: () => ({ run: r }) }, runner: { runDir: () => path.join(tmp, 'projects', P1.done) } }); try { assert.match(l.picture({ project: P1.done }), /stage=thumbnails&path=cover\.jpg/, 'the designed cover, not the frame from the render step'); } finally { fs.writeFileSync(run, was); fs.rmSync(path.join(tmp, `projects/${P1.done}/04-thumbnails`), { recursive: true }); }
  } finally { fs.rmSync(made); fs.rmSync(path.join(tmp, `projects/${P1.done}/03-render/cover.jpg`)); }
});
