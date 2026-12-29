// "Save and create drafts" and the model of one step in one project. Google is the stand-in from fake-google.mjs, Claude is a
// fake program. Nothing real is signed in, saved, sent or paid. Run: npm test
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { fakeGoogle, CLIENT } from './fake-google.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-deliver-'))); const fake = path.join(tmp, 'fake'); fs.mkdirSync(fake);
const g = await fakeGoogle();
for (const k of Object.keys(process.env)) if (/ELEVEN|HEYGEN|API_KEY/i.test(k)) delete process.env[k];
Object.assign(process.env, { SUITE_ROOT: tmp, FAKE_DIR: fake, CLAUDE_BIN: path.join(here, 'fake-agent.mjs'), CODEX_BIN: path.join(here, 'fake-agent.mjs'), STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault'), STUDIO_VAULT_NO_KEYCHAIN: '1', PORT: '0', STUDIO_GOOGLE_TEST: '1', STUDIO_GOOGLE_TEST_BASE: g.base });
const write = (rel, t) => { const f = path.join(tmp, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof t === 'string' ? t : JSON.stringify(t)); return f; };
write('.claude/agents/worker.md', '---\nname: worker\ndescription: Works.\ntools: Read, Write\nmodel: sonnet\n---\n\nWork.\n');
const stages = [
  { id: 'script', agent: 'worker', needs: [], outputs: [{ name: 'script', file: 'script.md' }, { name: 'beats', file: 'beats.json' }] },
  { id: 'render', agent: 'worker', needs: ['script'], inputs: ['script.script'], outputs: [{ name: 'final', file: 'final.mp4' }] },
];
write('pipelines/reel.yaml', { id: 'reel', name: 'Reel', stages });
const at = '2026-01-01T10:00:00.000Z'; const ID = '2026-01-01-1000-reel-aaaa'; const OTHER = '2026-01-02-1000-reel-bbbb';
for (const id of [ID, OTHER]) {
  write(`projects/${id}/01-script/script.md`, '# Bees\n\nBees fly.\n'); write(`projects/${id}/02-render/final.mp4`, 'VIDEO-BYTES');
  write(`projects/${id}/run.json`, { id, pipelineId: 'reel', title: 'Bees', goal: 'Bees', status: 'done', createdAt: at, updatedAt: at, finishedAt: at, pipeline: { id: 'reel', name: 'Reel', stages },
    stages: stages.map((s, i) => ({ id: s.id, agent: 'worker', folder: `0${i + 1}-${s.id}`, needs: s.needs, gate: 'none', status: 'done', startedAt: at, finishedAt: at, model: 'claude-sonnet-5-5', outputs: s.outputs.map((o) => o.file) })) });
}
// Only now: Studio code reads SUITE_ROOT when it is first loaded, so nothing of it may be imported at the top of this file.
const { headers } = await import('./browser.mjs'); const { handleApi } = await import('../server/api.js');
assert.equal((await import('../server/lib/util.js')).ROOT, tmp);
const srv = http.createServer(async (q, r) => { if (!(await handleApi(q, r))) { r.writeHead(404); r.end(); } }); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${srv.address().port}`;
const api = async (m, p, b, status = 200) => { const r = await fetch(base + p, { method: m, headers: headers(base, { 'content-type': 'application/json' }), body: b && JSON.stringify(b) }); const j = await r.json(); assert.equal(r.status, status, `${m} ${p}: ${JSON.stringify(j).slice(0, 300)}`); return j; };
const until = async (what, fn) => { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > 15000) assert.fail(`Timed out: ${what}`); await new Promise((ok) => setTimeout(ok, 25)); } };
const places = async (id = ID) => Object.fromEntries((await api('GET', `/api/projects/${id}/steps/deliver`)).content.places.map((p) => [p.id, p]));
const settled = () => until('saving ends', async () => { const p = await places(); return Object.values(p).every((x) => x.done?.status !== 'working') && p; });
const mail = { to: 'client@example.test', subject: 'The bees video', body: 'It is ready.' };
after(() => { srv.close(); srv.closeAllConnections(); g.close(); fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); setTimeout(() => process.exit(), 500).unref(); });

test('nothing connected: every place says so, and the button can not do anything', async () => {
  const p = await places(); assert.equal(p.download.canSend, true);
  for (const x of ['drive', 'gmail', 'youtube', 'instagram']) { assert.equal(p[x].canSend, false); assert.equal(p[x].connected, false); assert.ok(p[x].reason); assert.match(p[x].href, /^\/apps/); }
  for (const x of ['drive', 'gmail', 'youtube']) await api('POST', `/api/projects/${ID}/deliver`, { places: [x], email: mail }, 409);
  for (const x of [[], ['instagram'], ['slack'], 'drive', undefined]) await api('POST', `/api/projects/${ID}/deliver`, { places: x }, 400);
  assert.equal(g.uploads.length, 0);
});

test('saves to Drive, makes a Gmail draft with the link and a YouTube draft here; sends nothing', async () => {
  await api('POST', '/api/google/key', { content: JSON.stringify({ installed: { client_id: CLIENT.id, client_secret: CLIENT.secret, redirect_uris: ['http://localhost'] } }) });
  const signin = async (services) => { await api('PUT', '/api/google/services', { services }); const b = await api('POST', '/api/google/signin'); await g.approve(b.url); };
  await signin({ drive: 'read', gmail: 'read', youtube: 'prepare' }); let p = await places(); assert.equal(p.drive.connected, true); assert.equal(p.drive.canSend, false); assert.match(p.drive.reason, /Read/);
  await signin({ drive: 'save', gmail: 'draft', youtube: 'prepare' }); p = await places(); assert.ok(p.drive.canSend && p.gmail.canSend && p.youtube.canSend);
  for (const email of [undefined, { ...mail, to: '' }, { ...mail, body: ' ' }]) await api('POST', `/api/projects/${ID}/deliver`, { places: ['gmail'], email }, 400);
  const two = await Promise.allSettled([1, 2].map(() => api('POST', `/api/projects/${ID}/deliver`, { places: ['drive', 'gmail', 'youtube'], email: mail, title: 'Bees', caption: 'Bees <fly>' }))); assert.equal(two.filter((x) => x.status === 'fulfilled').length, 1, 'two presses save once');
  p = await settled(); for (const x of ['drive', 'gmail', 'youtube']) assert.equal(p[x].done.status, 'done', `${x}: ${p[x].done.error}`);
  assert.equal(g.uploads.length, 1); assert.equal(g.uploads[0].name, 'Bees.mp4'); assert.equal(g.uploads[0].data.toString(), 'VIDEO-BYTES'); assert.match(p.drive.done.link, /^https:\/\/drive\.google\.com\//); assert.equal(p.drive.done.current, true);
  const drafts = Object.values(g.drafts); assert.equal(drafts.length, 1); assert.ok(p.gmail.done.withLink); assert.equal(p.gmail.done.to, mail.to); const raw = Buffer.from(drafts[0].raw, 'base64url').toString(); assert.match(raw, /client@example\.test/);
  assert.equal(g.sent.length, 0); assert.ok(!g.calls.some((c) => /\/send|\/permissions|youtube.*upload/.test(c.path)), 'no mail, no sharing, no upload to YouTube');
  assert.ok(fs.existsSync(path.join(tmp, 'projects', ID, p.youtube.done.file))); assert.equal((await places(OTHER)).drive.done, null, 'another project is not touched');
  await api('POST', `/api/projects/${ID}/deliver`, { places: ['drive'] }, 409); // the same video again only when asked
  write(`projects/${ID}/02-render/final.mp4`, 'NEWER-VIDEO-BYTES'); assert.equal((await places()).drive.done.current, false);
});

test('Drive fails: the reason is shown and no email draft without its video is made', async () => {
  const n = Object.keys(g.drafts).length; g.apiOff = '/upload'; const store = path.join(tmp, 'projects', ID, '02-render', 'final.mp4'); fs.renameSync(store, `${store}.away`); await api('POST', `/api/projects/${ID}/deliver`, { places: ['drive', 'gmail'], email: mail }, 409); fs.renameSync(`${store}.away`, store);
  await api('POST', `/api/projects/${ID}/deliver`, { places: ['drive', 'gmail'], email: mail }); const p = await settled(); g.apiOff = null;
  assert.equal(p.drive.done.status, 'failed'); assert.ok(p.drive.done.error); assert.equal(p.gmail.done.status, 'failed'); assert.match(p.gmail.done.error, /Drive first/); assert.equal(Object.keys(g.drafts).length, n);
});

const model = (body, status, id = ID, step = 'script') => api('PUT', `/api/projects/${id}/steps/${step}/model`, body, status);
test('a model for one step of one project: only there, only from the next run, and Activity says what ran', async () => {
  const agentFile = () => fs.readFileSync(path.join(tmp, '.claude/agents/worker.md'), 'utf8'); const flowFile = () => fs.readFileSync(path.join(tmp, 'pipelines/reel.yaml'), 'utf8'); const agent = agentFile(); const flow = flowFile();
  const S = async (id = ID) => (await api('GET', `/api/projects/${id}/steps/script`)).model; const script = path.join(tmp, 'projects', ID, '01-script', 'script.md'); const text = fs.readFileSync(script, 'utf8'); const was = (await S()).next;
  for (const b of [{}, { modelRef: 'nope/x' }, { modelRef: 'claude-plan/claude-fable-5-2' }, { modelRef: 'claude-plan/claude-opus-5-5', stageId: 'render' }, { modelRef: 'claude-plan/claude-opus-5-5', stageId: 'other' }]) { const r = await fetch(`${base}/api/projects/${ID}/steps/script/model`, { method: 'PUT', headers: headers(base, { 'content-type': 'application/json' }), body: JSON.stringify(b) }); assert.ok([400, 404].includes(r.status), JSON.stringify(b)); }
  const r = await model({ modelRef: 'claude-plan/claude-opus-5-5' }); assert.equal(r.when, 'rerun'); assert.equal(r.forNew, null);
  assert.equal((await S()).next, 'claude-plan/claude-opus-5-5'); assert.equal((await S()).own, true); assert.equal((await S(OTHER)).next, was); assert.equal(agentFile(), agent); assert.equal(flowFile(), flow);
  const run = () => JSON.parse(fs.readFileSync(path.join(tmp, 'projects', ID, 'run.json'))); assert.equal(run().stages[0].status, 'done'); assert.equal(fs.readFileSync(script, 'utf8'), text, 'the approved step is untouched');
  fs.writeFileSync(path.join(fake, 'plan.json'), JSON.stringify({ script: [{ model: 'claude-opus-5-5' }] }));
  await api('POST', `/api/runs/${ID}/retry`, { stageId: 'script', note: 'Again' }); await until('it ran again', () => run().stages[0].status === 'done' && run().stages[0].asked);
  assert.equal(run().stages[0].asked, 'claude-plan/claude-opus-5-5'); const row = (await api('GET', `/api/activity?project=${ID}`)).rows.find((x) => x.asked === 'claude-plan/claude-opus-5-5'); assert.ok(row); assert.equal(row.backup?.used ?? row.backupUsed ?? false, false);
});

test('"use this for all new projects" is its own choice: it changes the workflow and no project there already', async () => {
  const r = await model({ modelRef: 'claude-plan/claude-haiku-5-5', forNew: true }); assert.equal(r.forNew, 'Reel');
  const w = await api('GET', '/api/pipelines/reel'); assert.equal((w.pipeline || w).stages.find((s) => s.id === 'script').modelRef, 'claude-plan/claude-haiku-5-5'); assert.equal((w.pipeline || w).stages.find((s) => s.id === 'render').modelRef, undefined);
  const other = async () => (await api('GET', `/api/projects/${OTHER}/steps/script`)).model.next; const was = await other(); assert.notEqual(was, 'claude-plan/claude-haiku-5-5');
  const run = () => JSON.parse(fs.readFileSync(path.join(tmp, 'projects', OTHER, 'run.json'))).stages[0]; await api('POST', `/api/runs/${OTHER}/retry`, { stageId: 'script', note: 'Again' }); await until('the other one ran', () => run().status === 'done' && run().asked);
  assert.equal(await other(), was, 'a project that was there already keeps its model, also when a step runs again'); assert.ok(!/haiku/.test(run().asked));
  await model({ modelRef: '' }); assert.equal((await api('GET', `/api/projects/${ID}/steps/script`)).model.own, false);
});

test('a crash is one plain line, not a stack trace; other messages stay whole', async () => {
  const { crashLine } = await import('../server/lib/util.js');
  assert.equal(crashLine("node:fs:573\n    throw e;\n\nError: ENOENT: no such file, open 'x.json'\n    at Object.openSync (node:fs:573:18)\n    at main (a.mjs:3:1) {\n  code: 'ENOENT'\n}"), "ENOENT: no such file, open 'x.json'");
  assert.equal(crashLine('Traceback (most recent call last):\n  File "a.py", line 1, in <module>\nValueError: bad length'), 'bad length');
  assert.match(crashLine('boom\n    at a (b.js:1:2)'), /stopped by itself/); for (const s of ['Not logged in', 'Error: look at line 3', '']) assert.equal(crashLine(s), s);
});
