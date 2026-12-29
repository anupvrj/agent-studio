// The internet drops, the plan is full, the Studio is closed, the computer sleeps: the work waits, goes on from the last
// finished part, and never pays for the same thing twice by itself. And the folder with the finished reels.
// The internet is a small server of this test, so the real one is never touched. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-away-'))); const fake = path.join(tmp, 'fake'); fs.mkdirSync(fake); const reelsRoot = path.join(tmp, 'Movies', 'Agent Studio');
for (const k of Object.keys(process.env)) if (/ELEVEN|HEYGEN|API_KEY|PROXY/i.test(k)) delete process.env[k];
// "The internet": a port of this test. up() opens it, down() closes it.
let door = null; const port = await new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port: p } = s.address(); s.close(() => r(p)); }); });
const up = () => new Promise((r) => { if (door) return r(); door = net.createServer((c) => { c.on('error', () => {}); c.end(); }).listen(port, '127.0.0.1', r); return undefined; }); const down = () => new Promise((r) => { if (!door) return r(); door.close(() => r()); door = null; return undefined; });
Object.assign(process.env, { SUITE_ROOT: tmp, FAKE_DIR: fake, CLAUDE_BIN: path.join(here, 'fake-agent.mjs'), CODEX_BIN: path.join(here, 'fake-agent.mjs'), STUDIO_RETRY_DELAYS_MS: '20,30,40', STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault'), PORT: '0',
  STUDIO_NET_PROBE: `127.0.0.1:${port}`, STUDIO_NET_CHECK_MS: '50', STUDIO_NET_ROUND_MS: '30', STUDIO_LIMIT_MS: '300', STUDIO_ASLEEP_MS: '600', STUDIO_REELS_DIR: reelsRoot, STUDIO_OPEN_BIN: path.join(tmp, 'open') });
const write = (rel, t) => { const f = path.join(tmp, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof t === 'string' ? t : JSON.stringify(t)); return f; };
write('open', `#!/bin/sh\necho "$@" >> "${tmp}/opened.txt"\n`); fs.chmodSync(path.join(tmp, 'open'), 0o755);
write('.claude/agents/worker.md', '---\nname: worker\ndescription: Does the work.\ntools: Read, Write, Bash\nmodel: sonnet\n---\n\nWork.\n');
const o = (...files) => files.map((file) => ({ name: file.replace(/\W+/g, '-'), file })); const pipe = (id, stages) => write(`pipelines/${id}.yaml`, { id, name: id, concurrency: 2, stages: stages.map((s) => ({ agent: 'worker', needs: [], ...s })) });
pipe('explainer-reel', [{ id: 'research', outputs: o('research.md') }, { id: 'script', needs: ['research'], outputs: o('script.md') }]);
const { Runner } = await import('../server/lib/runner.js'); let runner; const { load } = Runner.prototype; Runner.prototype.load = function first() { runner ||= this; return load.call(this); }; // the one the server uses
const { handleApi } = await import('../server/api.js'); const away = await import('../server/lib/away.js'); const reels = await import('../server/lib/projects/reels.js');
const srv = http.createServer(async (q, r) => { if (!(await handleApi(q, r))) { r.writeHead(404); r.end(); } }).listen(0); await new Promise((r) => srv.on('listening', r)); const base = `http://127.0.0.1:${srv.address().port}`;
const api = async (m, p, b, status = 200) => { const r = await fetch(base + p, { method: m, headers: (await import('./browser.mjs')).headers(base), body: b === undefined ? undefined : JSON.stringify(b) }); const j = await r.json(); assert.equal(r.status, status, `${m} ${p}: ${JSON.stringify(j)}`); return j; };
const calls = (x) => { try { return fs.readFileSync(path.join(fake, 'calls.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((c) => !x || c.stage === x); } catch { return []; } };
const plan = (p) => { fs.writeFileSync(path.join(fake, 'plan.json'), JSON.stringify(p)); fs.rmSync(path.join(fake, 'calls.jsonl'), { force: true }); };
const until = async (what, fn, ms = 15000) => { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) assert.fail(`Timed out waiting for: ${what}`); await new Promise((r) => setTimeout(r, 15)); } }; const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const go = (stages, title = 'Bees') => { const run = runner.start({ goal: title, title, pipelineOverride: { id: 'mine', name: 'Mine', input: { label: 'Goal' }, concurrency: 2, stages: stages.map((s) => ({ agent: 'worker', needs: [], ...s })) } }); return { run, P: `/api/projects/${run.id}`, st: (id) => run.stages.find((s) => s.id === id), card: async () => (await api('GET', `/api/projects/${run.id}/chat`)).waits[0] }; };
const TWO = [{ id: 'research', outputs: o('research.md') }, { id: 'script', needs: ['research'], outputs: o('script.md') }];
test.after(async () => { await down(); srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); setTimeout(() => process.exit(process.exitCode || 0), 200).unref?.(); });

test('the words of a full plan, and when it has room again', () => {
  for (const t of ["You've hit your limit · resets 3pm", 'Claude AI usage limit reached|1767000000', "You've hit your weekly limit · resets Jan 5, 10am", "You've reached your usage limit. Try again in 2 hours 5 minutes."]) assert.ok(away.isLimit(t), t);
  for (const t of ['Credit balance is too low', 'Monthly spending limit reached', 'Missing outputs', 'API Error: 529 overloaded']) assert.ok(!away.isLimit(t), t);
  const now = new Date(2026, 11, 29, 14, 0).getTime(); const at = (t) => new Date(away.limitEnds(t, now));
  assert.equal(at('resets 3pm').getTime(), new Date(2026, 11, 29, 15, 1).getTime()); assert.equal(at('resets 9:30am').getTime(), new Date(2026, 11, 30, 9, 31).getTime()); assert.equal(at('resets Jan 5, 10am').getTime(), new Date(2027, 0, 5, 10, 1).getTime());
  assert.equal(at('try again in 2 hours 5 minutes').getTime(), now + 126 * 60000); assert.equal(at('usage limit reached|1799000000').getTime(), 1799000000000 + 60000); assert.equal(at('hit your limit').getTime(), now + 300);
});

test('no internet: it waits at once, says so, and goes on by itself in the same session when it is back', async () => {
  await down(); plan({ script: ['network', 'ok'] }); const p = go(TWO); await until('on hold', () => p.st('script').away?.off && p.run.status === 'cancelled');
  assert.equal(calls('script').length, 1, 'no useless tries'); const c = await p.card(); assert.equal(c.kind, 'continue'); assert.equal(c.title, 'Waiting for internet'); assert.equal(c.auto, true); assert.match(c.text, /^Kept: /);
  await nap(250); assert.equal(calls('script').length, 1, 'it waits'); await up(); await until('done', () => p.run.status === 'done');
  assert.equal(calls('research').length, 1, 'finished work is not repeated'); assert.ok(calls('script')[1].args.includes('--resume')); assert.match(calls('script')[1].prompt, /Your connection dropped/); for (const k of ['away', 'awayRounds', 'offline']) assert.equal(p.st('script')[k], undefined);
});

test('paused while it waits for the internet: it stays paused until Continue', async () => {
  await down(); plan({ script: ['network', 'ok'] }); const p = go(TWO); await until('on hold', () => p.st('script').away?.off && p.run.status === 'cancelled');
  await api('POST', `${p.P}/stop`, {}); await up(); await nap(250); assert.equal(calls('script').length, 1); assert.equal((await p.card()).title, 'The project is paused');
  await api('POST', `${p.P}/continue`, {}); await until('done', () => p.run.status === 'done'); assert.ok(calls('script')[1].args.includes('--resume'));
});

test('a connection that keeps failing is tried a limited number of times, then Continue is offered', async () => {
  await up(); plan({ script: ['network'] }); const p = go(TWO); await until('it gave up', () => p.st('script').away?.gaveUp, 30000); const n = calls('script').length; assert.equal(n, 4 * (away.ROUNDS + 1)); await nap(250); assert.equal(calls('script').length, n);
  const c = await p.card(); assert.equal(c.auto, false); assert.equal(c.title, 'The internet dropped'); plan({ script: ['ok'] }); await api('POST', `${p.P}/continue`, {}); await until('done', () => p.run.status === 'done');
});

test('the plan is full: it waits for the reset, then goes on where it was', async () => {
  await up(); plan({ script: [{ limit: "You've hit your limit" }, 'ok'] }); const p = go(TWO); await until('on hold', () => p.st('script').away?.kind === 'limit' && p.run.status === 'cancelled'); const c = await p.card(); assert.equal(c.title, 'Waiting for your Claude limit to reset'); assert.ok(c.next);
  assert.equal(p.st('script').error, undefined, 'not failed'); await until('done', () => p.run.status === 'done'); assert.equal(calls('script').length, 2); assert.ok(calls('script')[1].args.includes('--resume')); assert.match(calls('script')[1].prompt, /no room left/);
});

test('a step that uses credits never repeats by itself: it asks first', async () => {
  await up(); for (const cut of ['network', { limit: "You've hit your limit" }]) {
    plan({ voice: [cut, 'ok'] }); const p = go([{ id: 'voice', outputs: o('vo.mp3') }]); await until('on hold', () => p.st('voice').away?.gaveUp && p.run.status === 'cancelled'); await nap(450); assert.equal(calls('voice').length, 1);
    const c = await p.card(); assert.match(c.spends, /can use credits again/); assert.match((await api('POST', `${p.P}/continue`, {}, 409)).error, /credits again/); assert.equal(calls('voice').length, 1);
    await api('POST', `${p.P}/continue`, { confirm: true }); await until('done', () => p.run.status === 'done'); assert.equal(calls('voice').length, 2);
  }
});

test('scenes made one by one: the finished ones stay, only the rest goes on', async () => {
  await down(); plan({ list: [{ text: '[{"id":"s1"},{"id":"s2"}]' }], 'scenes#s2': ['network', 'network', 'network', 'network', 'ok'] });
  const p = go([{ id: 'list', outputs: o('list.json') }, { id: 'scenes', needs: ['list'], inputs: ['list.list-json'], forEach: { from: 'list.list-json' }, maxParallel: 2, outputs: o('items.json') }]);
  await until('on hold', () => p.st('scenes').away?.off && p.run.status === 'cancelled'); assert.equal(calls('scenes#s1').length, 1); await up(); await until('done', () => p.run.status === 'done'); assert.equal(calls('scenes#s1').length, 1, 'scene 1 is not made again'); assert.ok(calls('scenes#s2').length >= 2);
});

test('try again goes on in the same session first; a second time it starts anew', async () => {
  await up(); plan({ script: ['fail', 'fail', 'ok'] }); const p = go(TWO); await until('failed', () => p.run.status === 'failed'); await api('POST', `${p.P}/retry`, { stage: 'script' }); await until('failed again', () => calls('script').length === 2 && p.run.status === 'failed');
  assert.ok(calls('script')[1].args.includes('--resume')); assert.match(calls('script')[1].prompt, /did not finish/); await api('POST', `${p.P}/retry`, { stage: 'script' }); await until('done', () => p.run.status === 'done'); assert.ok(!calls('script')[2].args.includes('--resume')); assert.equal(calls('research').length, 1);
});

test('the Studio was closed while it worked: free steps go on, paid ones and endless restarts wait for Continue', async () => {
  await up(); const dir = (id) => path.join(tmp, 'projects', id, 'run.json'); const cut = (run, x) => { const j = JSON.parse(fs.readFileSync(dir(run.id), 'utf8')); j.status = 'running'; Object.assign(j.stages.find((s) => s.id === x.id), { status: 'running', sessionId: 'old-1' }, x); fs.writeFileSync(dir(run.id), JSON.stringify(j)); };
  plan({}); const a = go(TWO); await until('done', () => a.run.status === 'done'); const b = go([{ id: 'voice', outputs: o('vo.mp3') }]); await until('done', () => b.run.status === 'done'); const c = go(TWO); await until('done', () => c.run.status === 'done');
  cut(a.run, { id: 'script' }); cut(b.run, { id: 'voice' }); cut(c.run, { id: 'script', restarts: [1, 2, 3].map(() => new Date().toISOString()) }); plan({});
  const again = new Runner(); const s = (run) => again.get(run.id).stages.at(-1); assert.equal(s(b.run).away.paid, true); assert.equal(s(c.run).away.gaveUp, true); await until('the free one is done', () => again.get(a.run.id).status === 'done', 8000);
  assert.ok(calls('script')[0].args.includes('old-1')); assert.equal(calls('script').length, 1); assert.equal(calls('voice').length, 0);
});

/** A Studio of its own, as a real process that can be killed or frozen. */
const PROC = `import { Runner } from ${JSON.stringify(path.join(here, '../server/lib/runner.js'))}; const r = new Runner(); const id = process.argv[2]; if (id === 'new') { const run = r.start({ goal: 'x', title: 'x', pipelineOverride: JSON.parse(process.argv[3]) }); console.log(run.id); } setInterval(() => {}, 1000);`;
const studio = (...args) => { const f = write('proc.mjs', PROC); const c = spawn(process.execPath, [f, ...args], { env: process.env, stdio: ['ignore', 'pipe', 'inherit'] }); c.out = ''; c.stdout.on('data', (d) => { c.out += d; }); return c; };
const disk = (id) => { try { return JSON.parse(fs.readFileSync(path.join(tmp, 'projects', id, 'run.json'), 'utf8')); } catch { return {}; } };

test('a real crash: killed in the middle, the next start goes on from the last finished part', async () => {
  await up(); plan({ script: [{ sleep: 1500 }, 'ok'] }); const def = JSON.stringify({ id: 'mine', name: 'Mine', input: { label: 'Goal' }, concurrency: 1, stages: TWO.map((s) => ({ agent: 'worker', needs: [], ...s })) });
  const one = studio('new', def); const id = await until('it started', () => /\S+/.exec(one.out)?.[0]); await until('the script runs', () => calls('script').length === 1 && disk(id).stages?.at(-1).sessionId); one.kill('SIGKILL'); await nap(100);
  const two = studio('go'); try { await until('done', () => disk(id).status === 'done', 12000); } finally { two.kill('SIGKILL'); } assert.equal(calls('research').length, 1); assert.ok(calls('script')[1].args.includes('--resume'));
});

test('the computer sleeps: a long gap does not end a step, and the work goes on after it', async () => {
  await up(); plan({ script: [{ sleep: 2600 }] }); const def = JSON.stringify({ id: 'mine', name: 'Mine', input: { label: 'Goal' }, concurrency: 1, stages: [{ id: 'script', agent: 'worker', needs: [], maxMinutes: 0.05, outputs: o('script.md') }] });
  const one = studio('new', def); try {
    const id = await until('it started', () => /\S+/.exec(one.out)?.[0]); await until('the script runs', () => calls('script').length === 1); one.kill('SIGSTOP'); await nap(3600); one.kill('SIGCONT'); // frozen for longer than the step may take
    await until('done', () => disk(id).status === 'done', 8000); const log = fs.readFileSync(path.join(tmp, 'projects', id, 'logs', 'run.jsonl'), 'utf8'); assert.match(log, /was asleep/); assert.ok(!/time limit|took longer/i.test(log), log);
  } finally { one.kill('SIGKILL'); }
});

test('time asleep does not count for a time limit', async () => {
  let n = 0; const t = away.awakeTimeout(() => { n += 1; }, 120, 20); const real = Date.now; await nap(40); Date.now = () => real() + 3600000; await nap(40); assert.equal(n, 0); await nap(150); Date.now = real; assert.equal(n, 1); clearInterval(t);
});

test('the finished reel is copied to a folder people can find, and nothing there is ever replaced', async () => {
  await up(); const R = [{ id: 'script', outputs: o('script.md') }, { id: 'render', needs: ['script'], outputs: o('handoff.json') }, { id: 'publish', needs: ['render'], outputs: o('caption.md') }]; const ls = (d) => fs.readdirSync(path.join(reelsRoot, d)).sort();
  plan({ render: [{ video: 'reel-final.mp4' }] }); const p = go(R, 'Why bees dance: 3/4 facts?'); await until('done', () => p.run.status === 'done'); const F = 'Why bees dance 3 4 facts'; await until('copied', () => fs.existsSync(path.join(reelsRoot, F, `${F}.mp4`)) && ls(F).length === 2); assert.deepEqual(ls(F), [`${F} caption.txt`, `${F}.mp4`]);
  const src = path.join(tmp, 'projects', p.run.id, p.st('render').folder, 'reel-final.mp4'); assert.ok(fs.existsSync(src), 'the project keeps its own'); assert.equal((await api('POST', `${p.P}/reel-folder`, {})).video, `${F}.mp4`); assert.deepEqual(ls(F).length, 2, 'the same file is not copied twice'); assert.match(fs.readFileSync(path.join(tmp, 'opened.txt'), 'utf8'), /Agent Studio\/Why bees/);
  // A new version gets a number, a file of the user is left alone, a new title stays in the same folder.
  fs.writeFileSync(path.join(reelsRoot, F, `${F}.mp4`), 'mine'); fs.writeFileSync(src, 'second cut'); await api('PATCH', p.P, { title: 'Bees again' }); assert.equal((await api('POST', `${p.P}/reel-folder`, {})).video, `${F} 2.mp4`); assert.equal(fs.readFileSync(path.join(reelsRoot, F, `${F}.mp4`), 'utf8'), 'mine'); assert.equal(fs.readFileSync(path.join(reelsRoot, F, `${F} 2.mp4`), 'utf8'), 'second cut');
  // Another project with the same title gets its own folder. A folder that can not be used does not stop the project.
  const q = go(R, 'Why bees dance: 3/4 facts?'); await until('done', () => q.run.status === 'done'); await until('its own folder', () => fs.existsSync(path.join(reelsRoot, `${F} 2`, `${F} 2.mp4`)));
  const was = process.env.STUDIO_REELS_DIR; process.env.STUDIO_REELS_DIR = write('a-file', 'x'); const z = go(R, 'Ants'); await until('done', () => z.run.status === 'done'); await until('said in the log', () => /could not be copied/.test(fs.readFileSync(path.join(tmp, 'projects', z.run.id, 'logs', 'run.jsonl'), 'utf8'))); process.env.STUDIO_REELS_DIR = was;
  const n = go(TWO, 'No video'); await until('done', () => n.run.status === 'done'); await api('POST', `${n.P}/reel-folder`, {}, 409); assert.equal(reels.fileName('../..'), 'Reel'); assert.equal(reels.fileName('a/b:c'), 'a b c');
});

test('the folder in Settings: only one that can be used, and the default comes back', async () => {
  const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'reels-'))); const d = path.join(own, 'My reels'); assert.equal((await api('PUT', '/api/settings', { reelsDir: d })).reelsDir, d); for (const x of ['reels', '/', '~', path.join(tmp, 'projects'), path.join(tmp, 'a-file', 'x')]) await api('PUT', '/api/settings', { reelsDir: x }, 400);
  assert.equal((await api('PUT', '/api/settings', { reelsDir: null })).reelsDir, null); fs.rmSync(own, { recursive: true });
});
