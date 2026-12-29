// Engine tests: versions with undo and redo, only changed work runs again, sessions carry on or branch, Claude and Codex
// through one adapter, and the cost record. Run: npm test
// Uses a temp workspace and fake CLIs (fake-agent.mjs). No paid calls, nothing outside the temp folder changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-engine-')));
const fake = path.join(tmp, 'fake'); fs.mkdirSync(fake);
const bin = path.join(here, 'fake-agent.mjs'); fs.chmodSync(bin, 0o755);
Object.assign(process.env, {
  SUITE_ROOT: tmp, FAKE_DIR: fake, CLAUDE_BIN: bin, CODEX_BIN: bin, STUDIO_RETRY_DELAYS_MS: '20,30,40', STUDIO_SESSION_CAPS: '{"openai":1}',
  STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault'), PORT: '0',
});
const write = (rel, text) => { const f = path.join(tmp, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof text === 'string' ? text : JSON.stringify(text)); return f; };
write('.claude/agents/worker.md', '---\nname: worker\ndescription: Does the work.\ntools: Read, Write\n---\n\nWork carefully.\n');
write('tools/list.mjs', `import fs from 'node:fs'; import path from 'node:path';
const src = path.join(process.env.SUITE_ROOT, 'scenes.json'); fs.copyFileSync(src, path.join(process.env.STAGE_DIR, 'scenes.json'));
fs.writeFileSync(path.join(process.env.STAGE_DIR, 'handoff.json'), '{"status":"ok","summary":"Listed"}');`);

const { Runner } = await import('../server/lib/runner.js');
const versions = await import('../server/lib/versions.js');
const ledger = await import('../server/lib/ledger.js');
const { readClaude, readCodex } = await import('../server/lib/events.js');

const out = (file) => [{ name: 'main', file }];
const plan = (p) => { fs.writeFileSync(path.join(fake, 'plan.json'), JSON.stringify(p)); fs.rmSync(path.join(fake, 'calls.jsonl'), { force: true }); };
const calls = (stage) => (fs.existsSync(path.join(fake, 'calls.jsonl')) ? fs.readFileSync(path.join(fake, 'calls.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []).filter((c) => !stage || c.stage === stage);
const until = async (what, fn, ms = 15000) => { const t = Date.now(); for (;;) { const v = fn(); if (v) return v; if (Date.now() - t > ms) assert.fail(`Timed out waiting for: ${what}`); await new Promise((r) => setTimeout(r, 15)); } };
const st = (run, id) => run.stages.find((s) => s.id === id);
const file = (runner, run, id, f) => path.join(runner.runDir(run.id), st(run, id).folder, f);
const text = (...a) => fs.readFileSync(file(...a), 'utf8');
const done = (run) => until(`run done (is ${run.status}: ${run.stages.map((s) => `${s.id}=${s.status}`)})`, () => run.status === 'done');
/** script -> (art, voice) -> film. art and voice do not depend on each other. */
const film = (over = {}) => ({ id: 'mini-film', name: 'Mini film', input: { label: 'Goal' }, concurrency: 3, stages: [
  { id: 'script', agent: 'worker', outputs: out('script.md') },
  { id: 'art', agent: 'worker', needs: ['script'], inputs: ['script.main'], outputs: out('art.md') },
  { id: 'voice', agent: 'worker', needs: ['script'], inputs: ['script.main'], outputs: out('vo.txt') },
  { id: 'film', agent: 'worker', needs: ['art', 'voice'], inputs: ['art.main', 'voice.main'], outputs: out('film.md') },
].map((s) => ({ ...s, ...(over[s.id] || {}) })) });
const go = (runner, over, opts = {}) => runner.start({ goal: 'A film', pipelineOverride: film(over), ...opts });
const scenes = (list) => write('scenes.json', { scenes: list });
const sceneFilm = (over = {}, extra = []) => ({ id: 'scene-film', name: 'Scene film', input: { label: 'Goal' }, concurrency: 2, stages: [
  { id: 'list', agent: 'worker', tool: 'tools/list.mjs', outputs: out('scenes.json') },
  { id: 'build', agent: 'worker', needs: ['list'], inputs: ['list.main'], forEach: { from: 'list.main', path: 'scenes' }, maxParallel: 3, outputs: out('items.json'), ...over },
  { id: 'join', agent: 'worker', needs: ['build'], inputs: ['build.main'], outputs: out('join.md') }, ...extra,
] });
const three = [{ id: 's1', t: 'one' }, { id: 's2', t: 'two' }, { id: 's3', t: 'three' }];

test('redo: the step runs again, the ones after it only when what they use changed', async () => {
  plan({ script: [{ text: 'A' }, { text: 'A' }, { text: 'B' }] });
  const runner = new Runner(); const run = go(runner); await done(run);
  assert.equal(calls().length, 4);

  runner.retry(run.id, 'script'); await done(run); // the same script comes out again
  assert.equal(calls('script').length, 2, 'the step the user asked for runs');
  assert.equal(calls('art').length + calls('voice').length + calls('film').length, 3, 'nothing after it runs: the script is the same');

  runner.retry(run.id, 'script'); await done(run); // another script
  assert.equal(calls('art').length, 2); assert.equal(calls('voice').length, 2);
  assert.equal(calls('film').length, 1, 'art and voice came out the same, so the film stands');
  assert.equal(st(run, 'film').reused, true);
  assert.match(st(run, 'film').summary, /film done/);
});

test('redo: a branch that does not use the changed step is left alone', async () => {
  plan({ voice: [{ text: 'v1' }, { text: 'v2' }] });
  const runner = new Runner(); const run = go(runner); await done(run);
  runner.retry(run.id, 'voice', 'Slower'); await done(run);
  assert.equal(calls('art').length, 1); assert.equal(calls('voice').length, 2); assert.equal(calls('film').length, 2);
  assert.match(calls('voice')[1].prompt, /Slower/);
});

test('undo, redo, restore: files and facts come back, later steps are marked, nothing runs until Update', async () => {
  plan({ voice: [{ text: 'v1' }, { text: 'v2' }], film: [{ text: 'f1' }, { text: 'f2' }] });
  const runner = new Runner(); const run = go(runner); await done(run);
  runner.retry(run.id, 'voice', 'Slower'); await done(run);
  const n = calls().length;
  assert.equal(text(runner, run, 'voice', 'vo.txt'), 'v2');

  runner.undo(run.id, 'voice');
  assert.equal(text(runner, run, 'voice', 'vo.txt'), 'v1');
  assert.equal(st(run, 'voice').notes, undefined, 'the note belonged to version 2');
  assert.deepEqual(st(run, 'film').stale.why, ['voice.main']);
  assert.equal(st(run, 'art').stale, undefined);
  assert.equal(run.status, 'done'); assert.equal(calls().length, n, 'nothing ran');

  runner.redo(run.id, 'voice');
  assert.equal(text(runner, run, 'voice', 'vo.txt'), 'v2');
  assert.equal(st(run, 'film').stale, undefined, 'back to matching versions: not outdated any more');
  assert.throws(() => runner.redo(run.id, 'voice'), /nothing to redo/);

  runner.restore(run.id, 'voice', 1);
  runner.update(run.id); await done(run);
  assert.equal(text(runner, run, 'film', 'film.md'), 'f1', 'the film made from version 1 was kept, so it is used again');
  assert.equal(calls().length, n, 'and that cost nothing');
  assert.throws(() => runner.update(run.id), /up to date/);
  assert.throws(() => runner.restore(run.id, 'voice', 9), /no version 9/);
  const o = runner.versions(run.id, 'voice');
  assert.equal(o.current, 1); assert.equal(o.versions.length, 2); assert.equal(o.canUndo, true);
});

test('the user’s own edits are kept as a version before anything overwrites them', async () => {
  plan({ film: [{ text: 'f1' }, { text: 'f2' }] });
  const runner = new Runner(); const run = go(runner); await done(run);
  fs.writeFileSync(file(runner, run, 'film', 'film.md'), 'my own cut');
  runner.retry(run.id, 'film'); await done(run);
  assert.equal(text(runner, run, 'film', 'film.md'), 'f2');
  assert.deepEqual(runner.versions(run.id, 'film').versions.map((v) => v.by), ['agent', 'you', 'agent']);
  runner.undo(run.id, 'film');
  assert.equal(text(runner, run, 'film', 'film.md'), 'my own cut');
});

test('an edit the user makes by hand shows the steps after it as out of date, and Update runs only those', async () => {
  plan({});
  const runner = new Runner(); const run = go(runner); await done(run);
  fs.writeFileSync(file(runner, run, 'voice', 'vo.txt'), 'my own take');
  runner.check(run.id);
  assert.deepEqual(run.stages.filter((s) => s.stale).map((s) => s.id), ['film']);
  runner.update(run.id); await done(run);
  assert.equal(calls('voice').length, 1); assert.equal(calls('film').length, 2);
  assert.equal(text(runner, run, 'voice', 'vo.txt'), 'my own take');
});

test('a failed redo: undo brings the last good version back', async () => {
  plan({ film: [{ text: 'good' }, 'fail'] });
  const runner = new Runner(); const run = go(runner); await done(run);
  runner.retry(run.id, 'film'); await until('failed', () => run.status === 'failed');
  runner.undo(run.id, 'film');
  assert.equal(st(run, 'film').status, 'done'); assert.equal(run.status, 'done');
  assert.equal(text(runner, run, 'film', 'film.md'), 'good');
});

test('files a later step downloads do not make earlier work outdated; its own shared files come back with undo', async () => {
  plan({ script: [{ text: '{"photo":"assets/a.txt"}' }], art: [{ asset: 'photo 1', text: 'uses [it](assets/a.txt)' }, { asset: 'photo 2', text: 'uses [it](assets/a.txt) again' }] });
  const runner = new Runner(); const run = go(runner, { script: { outputs: out('script.json') } }); await done(run);
  assert.deepEqual(run.stages.filter((s) => s.stale).map((s) => s.id), []);
  runner.retry(run.id, 'art'); await done(run);
  const photo = path.join(runner.runDir(run.id), 'assets', 'a.txt');
  assert.equal(fs.readFileSync(photo, 'utf8'), 'photo 2');
  assert.equal(calls('voice').length, 1);
  runner.undo(run.id, 'art');
  assert.equal(fs.readFileSync(photo, 'utf8'), 'photo 1');
});

test('approval: unchanged work is not asked about again; changed work is', async () => {
  plan({ script: [{ text: 'A' }, { text: 'A' }, { text: 'B' }] });
  const runner = new Runner(); const run = go(runner, { voice: { gate: 'approval' } });
  const wait = () => until('gate', () => st(run, 'voice').status === 'waiting_approval');
  await wait(); runner.approve(run.id, 'voice'); await done(run);
  assert.deepEqual(st(run, 'voice').approvedFor, { script: 1 });
  runner.retry(run.id, 'script'); await done(run);
  assert.equal(calls('voice').length, 1);
  runner.retry(run.id, 'script'); await wait();
  assert.equal(calls('voice').length, 1, 'waits for the user before it runs with the new script');
  runner.approve(run.id, 'voice'); await done(run);
});

test('approval: if the approved work is swapped before it is used, the gate asks again', async () => {
  plan({ script: [{ text: 'A' }, { text: 'B' }], art: [{ sleep: 600 }] });
  const runner = new Runner(); const run = runner.start({ goal: 'x', pipelineOverride: { ...film({ voice: { gate: 'approval' } }), concurrency: 1 } });
  await until('gate', () => st(run, 'voice').status === 'waiting_approval');
  await until('art runs', () => st(run, 'art').status === 'running');
  runner.approve(run.id, 'voice'); // the only place is taken by art, so voice waits its turn
  assert.equal(st(run, 'voice').status, 'pending');
  st(run, 'script').vers.current = 99; // as if another version had been put in place meanwhile
  await until('asks again', () => st(run, 'voice').status === 'waiting_approval');
  runner.stop(run.id); await until('ended', () => !runner.procs.size);
});

test('scenes: a changed scene runs alone, the others keep their versions', async () => {
  scenes(three); plan({});
  const runner = new Runner(); const run = runner.start({ goal: 'x', pipelineOverride: sceneFilm() }); await done(run);
  assert.equal(calls().filter((c) => /^build#/.test(c.stage)).length, 3);

  scenes([three[0], { id: 's2', t: 'TWO' }, three[2]]);
  runner.retry(run.id, 'list'); await done(run);
  assert.deepEqual(['s1', 's2', 's3'].map((k) => calls(`build#${k}`).length), [1, 2, 1]);
  assert.equal(calls('join').length, 2);

  scenes([{ id: 's0', t: 'zero' }, three[0], three[2]]); // one added in front, one gone
  runner.retry(run.id, 'list'); await done(run);
  assert.deepEqual(['s0', 's1', 's2', 's3'].map((k) => calls(`build#${k}`).length), [1, 1, 2, 1]);
  assert.equal(text(runner, run, 'build', 'items/02/scene.html'), 's1 by attempt 1', 'each scene keeps its own work when the order changes');
  assert.equal(text(runner, run, 'build', 'items/03/scene.html'), 's3 by attempt 1');
});

test('scenes: redo, undo and answer reach one scene only', async () => {
  scenes(three); plan({ 'build#s3': [{ ask: ['Red or blue?'] }, 'ok'] });
  const runner = new Runner(); const run = runner.start({ goal: 'x', pipelineOverride: sceneFilm() });
  await until('asks', () => run.status === 'needs_you');
  runner.answer(run.id, 'build', 'Blue'); await done(run);
  assert.deepEqual(['s1', 's2', 's3'].map((k) => calls(`build#${k}`).length), [1, 1, 2]);
  assert.match(calls('build#s3')[1].prompt, /Blue/);

  runner.retry(run.id, 'build', 'Bigger title', { item: 's2' }); await done(run);
  assert.deepEqual(['s1', 's2', 's3'].map((k) => calls(`build#${k}`).length), [1, 2, 2]);
  assert.match(calls('build#s2')[1].prompt, /Bigger title/);
  assert.equal(text(runner, run, 'build', 'items/02/scene.html'), 's2 by attempt 2');
  runner.undo(run.id, 'build', 's2');
  assert.equal(text(runner, run, 'build', 'items/02/scene.html'), 's2 by attempt 1');
  assert.ok(st(run, 'join').stale);
  runner.redo(run.id, 'build', 's2');
  assert.equal(text(runner, run, 'build', 'items/02/scene.html'), 's2 by attempt 2');
  assert.throws(() => runner.retry(run.id, 'build', 'x', { item: 's9' }), /not part of that step/);
});

test('scenes: one at a time still does every scene', async () => {
  scenes(three); plan({});
  const runner = new Runner(); const run = runner.start({ goal: 'x', pipelineOverride: sceneFilm({ maxParallel: 1 }) }); await done(run);
  assert.deepEqual(st(run, 'build').items.map((i) => [i.key, i.status]), [['s1', 'done'], ['s2', 'done'], ['s3', 'done']]);
});

test('scenes: one that fails is redone alone', async () => {
  scenes(three); plan({ 'build#s2': ['fail', 'ok'] });
  const runner = new Runner(); const run = runner.start({ goal: 'x', pipelineOverride: sceneFilm() });
  await until('failed', () => run.status === 'failed');
  runner.retry(run.id); await done(run);
  assert.deepEqual(['s1', 's2', 's3'].map((k) => calls(`build#${k}`).length), [1, 2, 1]);
});

test('stop and continue: finished scenes stay, the stopped one carries on in its session', async () => {
  scenes(three); plan({ 'build#s2': [{ sleep: 20000 }, 'ok'] });
  const runner = new Runner(); const run = runner.start({ goal: 'x', pipelineOverride: sceneFilm() });
  await until('others done, s2 busy', () => st(run, 'build').vers?.items?.s1 && st(run, 'build').vers?.items?.s3 && st(run, 'build').itemRun?.s2);
  runner.stop(run.id); await until('ended', () => !runner.procs.size);
  assert.equal(run.status, 'cancelled');
  runner.resume(run.id); await done(run);
  assert.deepEqual(['s1', 's2', 's3'].map((k) => calls(`build#${k}`).length), [1, 2, 1]);
  const a = calls('build#s2')[1].args;
  assert.equal(a[a.indexOf('--resume') + 1], 'session-build#s2-1');
});

test('Studio restart: the run is picked up in the same session', async () => {
  plan({ art: [{ sleep: 20000 }, 'ok'] });
  const one = new Runner(); const run1 = go(one);
  await until('art has a session', () => st(run1, 'art').sessionId && st(run1, 'voice').status === 'done');
  one.tick = () => {}; one.save = () => {}; // the first Studio is gone; its session is still running
  const two = new Runner(); const run2 = two.get(run1.id); await done(run2);
  const a = calls('art')[1].args;
  assert.equal(a[a.indexOf('--resume') + 1], 'session-art-1'); assert.ok(!a.includes('--fork-session'));
  assert.equal(calls('voice').length, 1);
});

test('resume: when the provider lost the session, the step starts over by itself', async () => {
  plan({ art: ['network', 'lost', 'ok'] });
  const runner = new Runner(); const run = go(runner); await done(run);
  assert.equal(calls('art').length, 3);
  assert.ok(!calls('art')[2].args.includes('--resume'));
});

test('branch: another direction from an earlier version copies its session, and leaves that version alone', async () => {
  plan({ art: [{ text: 'a1' }, { text: 'a2' }, { text: 'a3' }] });
  const runner = new Runner(); const run = go(runner); await done(run);
  runner.retry(run.id, 'art', 'Darker'); await done(run);
  assert.throws(() => runner.branch(run.id, 'art', 1, ' '), /other direction/);
  runner.branch(run.id, 'art', 1, 'Brighter'); await done(run);
  const c = calls('art')[2];
  assert.equal(c.args[c.args.indexOf('--resume') + 1], 'session-art-1'); assert.ok(c.args.includes('--fork-session'));
  assert.match(c.prompt, /version 1/); assert.match(c.prompt, /Brighter/); assert.doesNotMatch(c.prompt, /Darker/);
  assert.equal(text(runner, run, 'art', 'art.md'), 'a3');
  runner.restore(run.id, 'art', 1); assert.equal(text(runner, run, 'art', 'art.md'), 'a1');
});

test('interrupt: the change is applied, work it does not touch goes on', async () => {
  plan({ art: [{ sleep: 20000 }, 'ok'], voice: [{ sleep: 500 }] });
  const runner = new Runner(); const run = go(runner);
  await until('both run', () => st(run, 'art').sessionId && st(run, 'voice').sessionId);
  await runner.interrupt(run.id, 'art');
  assert.equal(st(run, 'voice').status, 'running');
  runner.retry(run.id, 'art', 'Blue sky'); await done(run);
  assert.equal(calls('art').length, 2); assert.equal(calls('voice').length, 1);
  assert.match(calls('art')[1].prompt, /Blue sky/);
});

test('Codex: a step and scenes run on it, resume and branch work, tokens are counted without inventing a price', async () => {
  scenes(three); plan({ 'build#s1': ['network', 'ok'], join: [{ text: 'j1' }, { text: 'j2' }] });
  const runner = new Runner();
  const run = runner.start({ goal: 'x', pipelineOverride: sceneFilm({ model: { provider: 'codex', id: 'gpt-test' } }, []) }); await done(run);
  const first = calls('build#s1')[0];
  assert.deepEqual(first.args.slice(0, 2), ['exec', '--json']); assert.ok(first.args.includes('gpt-test')); assert.equal(first.args.at(-1), '-');
  assert.match(first.prompt, /# Your agent instructions[\s\S]*Work carefully/);
  assert.deepEqual(calls('build#s1')[1].args.slice(-3), ['resume', 'session-build#s1-1', '-']);
  const cost = runner.costs(run.id);
  assert.equal(cost.providers.openai.sessions, 4); assert.equal(cost.providers.openai.unpriced, 4);
  assert.equal(cost.providers.openai.input, 1800, 'three finished sessions, 600 tokens each that were not cached');
  assert.equal(cost.providers.openai.cacheRead, 1200);
  assert.equal(calls('join')[0].args[0], '-p', 'the next step still runs on Claude');
  runner.branch(run.id, 'build', 1, 'Another idea', 's2'); await done(run);
  assert.deepEqual(calls('build#s2')[1].args.slice(-3), ['fork', 'session-build#s2-1', '-']);
});

test('fallback model: takes over when the first provider is signed out', async () => {
  plan({});
  const runner = new Runner(); runner.gate = (id) => id !== 'openai';
  const run = go(runner, { art: { model: { provider: 'openai', id: 'gpt-test' }, fallback: { provider: 'claude', id: 'sonnet' } } }); await done(run);
  const a = calls('art')[0].args; assert.equal(a[a.indexOf('--model') + 1], 'sonnet');
  plan({}); // no fallback named: the agent's own Claude model does it
  const other = go(runner, { art: { model: { provider: 'openai', id: 'gpt-test' } } }); await done(other);
  assert.equal(calls('art')[0].args[0], '-p'); assert.equal(st(other, 'art').provider || 'claude', 'claude');
});

test('cost record: every session counts, redone and stopped ones too, kept work is shown as saved', async () => {
  plan({ script: [{ text: 'A' }, { text: 'A' }] });
  const runner = new Runner(); const run = go(runner); await done(run);
  runner.retry(run.id, 'script'); await done(run);
  const c = runner.costs(run.id);
  assert.equal(c.total.sessions, 5); assert.equal(c.total.costUsd.toFixed(2), '0.05'); assert.equal(run.costUsd.toFixed(2), '0.05');
  assert.equal(st(run, 'film').costPrev, 0, 'kept work is not a rerun'); assert.equal(st(run, 'film').costUsd, 0.01);
  assert.equal(c.total.reused, 3); assert.equal(c.total.savedUsd.toFixed(2), '0.03');
  assert.equal(c.stages.script.sessions, 2); assert.equal(c.total.input, 50);
});

test('usage has one shape for every provider; a stopped Claude session is priced from its messages', () => {
  const a = {}; readClaude({ type: 'assistant', message: { id: 'm1', usage: { input_tokens: 100, output_tokens: 10, cache_read_input_tokens: 1000 }, content: [] } }, a);
  readClaude({ type: 'assistant', message: { id: 'm1', usage: { input_tokens: 100, output_tokens: 20, cache_read_input_tokens: 1000 }, content: [] } }, a);
  assert.deepEqual([a.usage.turns, a.usage.input, a.usage.output, a.usage.cacheRead], [1, 100, 20, 1000]);
  assert.ok(ledger.estimate('sonnet', a.usage) > 0); assert.equal(ledger.estimate('unknown-model', a.usage), null);
  const b = {}; readCodex({ type: 'turn.completed', usage: { input_tokens: 100, cached_input_tokens: 90, output_tokens: 5 } }, b);
  assert.deepEqual([b.usage.input, b.usage.cacheRead, b.usage.output], [10, 90, 5]);
  readCodex({ type: 'turn.failed', error: { message: 'usage limit' } }, b); assert.equal(b.error, 'usage limit');
});

test('version store: contents are stored once, a damaged store never half-restores, paths stay inside', async () => {
  plan({});
  const runner = new Runner(); const run = go(runner); await done(run);
  const dir = runner.runDir(run.id); const m = versions.read(dir, 'art', 1);
  const blob = versions.storedFile(dir, m, 'art.md');
  assert.equal(fs.readFileSync(blob, 'utf8'), text(runner, run, 'art', 'art.md'));
  assert.throws(() => versions.storedFile(dir, m, '../../run.json'), /no such file/);
  fs.writeFileSync(file(runner, run, 'art', 'art.md'), 'edited'); fs.renameSync(blob, `${blob}.gone`);
  assert.throws(() => versions.checkout(dir, path.dirname(file(runner, run, 'art', 'art.md')), m), /missing/);
  assert.equal(text(runner, run, 'art', 'art.md'), 'edited');
});

test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('a restart ends only its own leftover agents, never those of another Studio or of one still running', async () => {
  const { spawn } = await import('node:child_process'); const { killStale } = await import('../server/lib/runner.js');
  // Harmless stand-ins: they only wait. Their name and "--agent" make them look like an agent.
  const wait = path.join(tmp, 'fake-agent-wait.mjs'); fs.writeFileSync(wait, 'console.log("up"); setInterval(() => {}, 1000);');
  const other = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-other-')); const kids = [];
  const agent = async (cwd) => { const k = spawn(process.execPath, [wait, '--agent', 'worker'], { cwd, stdio: ['ignore', 'pipe', 'ignore'] }); kids.push(k); await new Promise((r) => k.stdout.once('data', r)); return k; };
  const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
  try {
    const theirs = await agent(other); const ours = await agent(tmp);
    // A Studio that is still running looks after this one, in the same folder.
    const studio = path.join(tmp, 'server.js'); fs.writeFileSync(studio, `const k = require('child_process').spawn(process.execPath, [${JSON.stringify(wait)}, '--agent', 'worker'], { stdio: ['ignore', 'pipe', 'ignore'] }); k.stdout.once('data', () => console.log(k.pid)); process.on('SIGTERM', () => { k.kill(); process.exit(); });`);
    const live = spawn(process.execPath, [studio], { cwd: tmp, stdio: ['ignore', 'pipe', 'ignore'] }); kids.push(live);
    const cared = Number(await new Promise((r) => live.stdout.once('data', r)));

    // A project copied from another Studio, with its process numbers still in it.
    const stage = (id, pid) => ({ id, agent: 'worker', folder: id, needs: [], status: 'running', pid, costUsd: 0 });
    write('projects/copied/run.json', { id: 'copied', goal: 'x', status: 'running', pipeline: { id: 'x', stages: [] }, stages: [stage('a', theirs.pid), stage('b', cared), stage('c', ours.pid)] });
    const runner = new Runner(); runner.toResume = []; // only the clean-up at the start is looked at
    await until('our own leftover ends', () => ours.signalCode === 'SIGTERM');
    await new Promise((r) => setTimeout(r, 300));
    assert.ok(alive(theirs.pid), 'an agent of another folder goes on'); assert.ok(alive(cared), 'an agent of a running Studio goes on');
    for (const bad of [undefined, null, 0, 1, -1, '12', process.pid]) assert.equal(killStale(bad), false);
  } finally { for (const k of kids) k.kill(); fs.rmSync(path.join(tmp, 'projects', 'copied'), { recursive: true, force: true }); fs.rmSync(other, { recursive: true, force: true }); }
});

test('no reference video: that step is passed over quietly, and the next steps find its files', async () => {
  plan({}); const runner = new Runner(); const stages = [{ id: 'breakdown', agent: 'worker', outputs: [{ name: 'main', file: 'breakdown.md' }, { name: 'shots', file: 'shots.json' }] }, { id: 'style', agent: 'worker', needs: ['breakdown'], inputs: ['breakdown.main'], outputs: out('style.md') }];
  const flow = { id: 'ref', name: 'Ref', input: { label: 'Goal' }, stages };
  const run = runner.start({ goal: 'A film', pipelineOverride: flow, hasReference: false }); await done(run);
  assert.equal(calls('breakdown').length, 0, 'no agent runs for it'); assert.equal(st(run, 'breakdown').status, 'done'); assert.ok(!st(run, 'breakdown').error);
  assert.match(text(runner, run, 'breakdown', 'breakdown.md'), /No reference video was given/); assert.deepEqual(JSON.parse(text(runner, run, 'breakdown', 'shots.json')), { shots: [] });
  for (const given of [true, undefined]) { plan({}); const other = runner.start({ goal: 'A film', pipelineOverride: flow, hasReference: given }); await done(other); assert.equal(calls('breakdown').length, 1); }
});

test('an agent that says "done" instead of "ok" is done; "failed" and other words are not', async () => {
  const { saysOk } = await import('../server/lib/stages.js');
  for (const w of ['ok', 'OK', 'done', 'Completed', 'success']) assert.ok(saysOk(w), w);
  for (const w of ['failed', 'not done', 'needs_input', 'partly done', 'skipped', '', undefined]) assert.ok(!saysOk(w), String(w));
});
