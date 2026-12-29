// Codex on the user's ChatGPT plan: sign-in states, one session per step, at most two at once, Claude when it can not, what the
// cost line says, and the fifth writer in the blind comparison. Run: npm test. A fake codex only: no request leaves this Mac.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-codex-')));
const fake = path.join(tmp, 'fake'); fs.mkdirSync(fake);
const bin = path.join(here, 'fake-agent.mjs'); fs.chmodSync(bin, 0o755);
Object.assign(process.env, { SUITE_ROOT: tmp, FAKE_DIR: fake, CLAUDE_BIN: bin, CODEX_BIN: bin, STUDIO_RETRY_DELAYS_MS: '20,30,40',
  STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault'), PORT: '0' });
fs.mkdirSync(path.join(tmp, '.claude/agents'), { recursive: true });
fs.writeFileSync(path.join(tmp, '.claude/agents/worker.md'), '---\nname: worker\ndescription: Does the work.\ntools: Read, Write\n---\n\nWork carefully.\n');

const { Runner } = await import('../server/lib/runner.js');
const providers = await import('../server/lib/providers.js');
const account = await import('../server/lib/account.js');
const compare = await import('../server/lib/compare.js');
const { capFor } = await import('../server/lib/sessions.js');
const { costText } = await import('../lib/cost.js');

const flag = (f, on = true) => (on ? fs.writeFileSync(path.join(fake, f), '') : fs.rmSync(path.join(fake, f), { force: true }));
const plan = (p) => { fs.writeFileSync(path.join(fake, 'plan.json'), JSON.stringify(p)); fs.rmSync(path.join(fake, 'calls.jsonl'), { force: true }); };
const calls = (stage) => fs.readFileSync(path.join(fake, 'calls.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((c) => c.stage === stage);
const until = async (what, fn, ms = 15000) => { const t = Date.now(); for (;;) { const v = fn(); if (v) return v; if (Date.now() - t > ms) assert.fail(`Timed out waiting for: ${what}`); await new Promise((r) => setTimeout(r, 15)); } };
const st = (run, id) => run.stages.find((s) => s.id === id);
const gpt = { provider: 'openai', id: 'gpt-6.3-astra' };
const step = (id, over = {}) => ({ id, agent: 'worker', outputs: [{ name: 'main', file: `${id}.md` }], ...over });
const go = async (stages) => {
  const runner = new Runner(); runner.gate = providers.known;
  await providers.status('claude', { fresh: true }); await providers.status('openai', { fresh: true });
  const run = runner.start({ goal: 'x', pipelineOverride: { id: 'p', name: 'P', input: { label: 'Goal' }, concurrency: 4, stages } });
  await until(`run done (${run.status})`, () => ['done', 'failed'].includes(run.status)); assert.equal(run.status, 'done');
  return { runner, run };
};
const openai = () => providers.status('openai', { fresh: true });

test('a step on Codex: its own short session, none of the personal settings, $0 paid and no invented price', async () => {
  plan({});
  const { run } = await go([step('script', { model: gpt }), step('film', { needs: ['script'], inputs: ['script.main'] })]);
  const { args } = calls('script')[0];
  for (const a of ['--ignore-user-config', '--no-subagents', 'daemon_auto_start', 'gpt-6.3-astra', 'default_permissions="studio"']) assert.ok(args.includes(a), a);
  assert.equal(args[args.indexOf('--web-search') + 1], 'disabled', 'this agent may not search the web');
  assert.equal(calls('film')[0].args[0], '-p', 'the next step is still Claude');
  assert.equal(run.paidUsd, 0); assert.equal(st(run, 'script').valueUnknown, 1);
  assert.equal(costText(st(run, 'script'), 'Max 5x'), 'API value not reported · Paid: $0 (ChatGPT plan)');
  assert.equal(costText(run, 'Max 5x'), 'API value $0.010 or more · Paid: $0 (ChatGPT and Max 5x plans)');
  assert.equal(capFor('openai'), 2, 'two Codex sessions at most');
});

test('signed out: Claude does the step without trying Codex', async () => {
  flag('codex-out'); plan({});
  const { run } = await go([step('script', { model: gpt })]);
  assert.equal(calls('script').length, 1); assert.equal(calls('script')[0].args[0], '-p'); assert.equal(st(run, 'script').status, 'done');
  flag('codex-out', false);
});

test('expired sign-in: Claude takes over, the page says so, and signing in again clears it', async () => {
  flag('codex-expired'); plan({});
  assert.equal((await openai()).signedIn, true, 'the CLI itself does not notice');
  const { run } = await go([step('script', { model: gpt })]);
  assert.equal(st(run, 'script').status, 'done'); assert.equal(calls('script').at(-1).args[0], '-p');
  let s = await openai(); assert.equal(s.signedIn, false); assert.equal(s.expired, true);
  assert.equal(compare.WRITERS.length, (await compare.writersNow()).length, 'no Codex writer while signed out');
  assert.match((await providers.get('openai').test()).error, /expired/);

  const { id } = await providers.get('openai').signIn();
  assert.match((await until('the link', () => { const j = account.job(id); return j.links.length && j; })).links[0], /^https:\/\/auth\.openai\.com/);
  await until('sign-in ends', () => account.job(id).done);
  s = await openai(); assert.equal(s.signedIn, true); assert.equal(s.expired, undefined); assert.equal(s.method, 'ChatGPT account');
  assert.equal((await providers.get('openai').test()).ok, true);
  assert.equal((await compare.writersNow()).length, 5);
});

test('sign out', async () => {
  await providers.get('openai').signOut(); assert.equal((await openai()).signedIn, false);
  assert.ok(!fs.existsSync(path.join(tmp, '.studio', 'vault', 'key.openai')), 'the Studio keeps nothing of the ChatGPT sign-in');
  flag('codex-out', false);
});

test('scenes: the sign-in is refused part-way, so Claude does the step', async () => {
  flag('codex-expired');
  fs.mkdirSync(path.join(tmp, 'tools'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'tools/list.mjs'), `import fs from 'node:fs'; import path from 'node:path'; const d = process.env.STAGE_DIR;
fs.writeFileSync(path.join(d, 'scenes.json'), '{"scenes":[{"id":"s1"},{"id":"s2"},{"id":"s3"}]}'); fs.writeFileSync(path.join(d, 'handoff.json'), '{"status":"ok","summary":"Listed"}');`);
  plan({});
  const { run } = await go([step('list', { tool: 'tools/list.mjs', outputs: [{ name: 'main', file: 'scenes.json' }] }),
    step('build', { needs: ['list'], inputs: ['list.main'], forEach: { from: 'list.main', path: 'scenes' }, outputs: [{ name: 'main', file: 'items.json' }], model: gpt })]);
  assert.equal(st(run, 'build').items.length, 3); assert.ok(st(run, 'build').items.every((i) => i.status === 'done'));
  assert.equal(calls('build#s1').at(-1).args[0], '-p');
  flag('codex-expired', false); await providers.get('openai').signOut(); flag('codex-out', false);
});

test('blind comparison: Codex writes too for $0, and a copy of the old script is thrown out', async () => {
  plan({});
  const { run } = await go([step('script')]);
  const stand = path.join(fake, 'codex.mjs');
  const writer = (extra) => { fs.writeFileSync(stand, `#!/usr/bin/env node
import fs from 'node:fs'; let p = ''; for await (const c of process.stdin) p += c;
const dir = /\\S*\\/draft-\\w+/.exec(p)[0];
fs.writeFileSync(dir + '/script.md', '# new'); fs.writeFileSync(dir + '/handoff.json', '{"status":"ok"}');
console.log(JSON.stringify({ type: 'item.completed', item: { type: 'command_execution', command: 'cat ${extra}', exit_code: 0 } }));
console.log(JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 10, output_tokens: 5 } }));`); fs.chmodSync(stand, 0o755); };
  const p = providers.get('openai'); const { launch } = p; p.launch = (o) => ({ ...launch.call(p, o), cmd: stand });
  const prices = globalThis.fetch; globalThis.fetch = async () => new Response('{"data":[]}', { headers: { 'content-type': 'application/json' } });
  try {
    writer('brief.md');
    const good = await compare.start(run.id, { writers: [compare.CODEX_WRITER] });
    assert.equal(good.finished, 1); assert.equal(good.spentUsd, 0);
    assert.ok(!/gpt|codex|openai/i.test(JSON.stringify(compare.view(good.id))), 'no names before the pick');
    writer(`${st(run, 'script').folder}/script.md`);
    assert.equal((await compare.start(run.id, { writers: [compare.CODEX_WRITER] })).finished, 0);
  } finally { p.launch = launch; globalThis.fetch = prices; }
});
