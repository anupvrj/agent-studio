// OpenRouter tests: the key check, a text step through a stand-in OpenRouter, the fallback to Claude, and the blind
// comparison. Run: npm test. No real OpenRouter call: a small server on this Mac answers, and Claude is fake-agent.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-openrouter-')));
const fake = path.join(tmp, 'fake'); fs.mkdirSync(fake);
const bin = path.join(here, 'fake-agent.mjs'); fs.chmodSync(bin, 0o755);
const KEY = 'sk-or-test-1234567890';
const write = (rel, text) => { const f = path.join(tmp, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof text === 'string' ? text : JSON.stringify(text)); return f; };

// ---------- the stand-in OpenRouter ----------
const seen = []; let next = [];
const file = (n, t) => `<<<FILE ${n}>>>\n${t}\n<<<END FILE>>>`;
const beats = (w) => JSON.stringify([{ id: 'b01', vo_text: `${w} hook`, on_screen_text: `${w} text`, visual_idea: 'x' }]);
const good = (w = 'web') => [file('script.md', `# ${w} script`), file('beats.json', beats(w)), file('handoff.json', '{"status":"ok","summary":"Script written","questions":[]}')].join('\n\n');
const server = http.createServer(async (q, r) => {
  let body = ''; for await (const c of q) body += c;
  const ok = q.headers.authorization === `Bearer ${KEY}`;
  seen.push({ url: q.url, method: q.method, ok, body: body ? JSON.parse(body) : null });
  const json = (code, o) => { r.writeHead(code, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(o)); };
  if (q.url === '/models') return json(200, { data: [['openai/gpt-6.3-astra', 8, 40], ['moonshotai/kimi-k3.1-pro', 0.3, 8], ['deepseek/deepseek-v4.1-flash-1214', 0.02, 0.1]].map(([id, i, o]) => ({ id, pricing: { prompt: String(i / 1e6), completion: String(o / 1e6) } })) });
  if (!ok) return json(401, { error: { code: 401, message: 'Invalid credentials' } });
  if (q.url === '/key') return json(200, { data: { limit_remaining: 10, is_free_tier: false } });
  const plan = next.shift() || {};
  if (plan.status) return json(plan.status, { error: { code: plan.status, message: plan.message || 'no' } });
  r.writeHead(200, { 'Content-Type': 'text/event-stream' });
  r.write(': OPENROUTER PROCESSING\n\n');
  const text = plan.text ?? good(plan.word); const half = Math.floor(text.length / 2);
  const send = (o) => r.write(`data: ${JSON.stringify(o)}\n\n`);
  send({ model: 'the/model', choices: [{ delta: { content: text.slice(0, half) } }] });
  if (plan.drop) return setTimeout(() => r.destroy(), 100);
  send({ choices: [{ delta: { content: text.slice(half) } }] });
  send({ choices: [{ delta: {}, finish_reason: plan.end || 'stop' }], usage: { prompt_tokens: 1000, completion_tokens: 200, cost: 0.0123, prompt_tokens_details: { cached_tokens: 100 }, completion_tokens_details: { reasoning_tokens: 50 } } });
  r.end('data: [DONE]\n\n');
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
test.after(() => server.close());

Object.assign(process.env, { SUITE_ROOT: tmp, FAKE_DIR: fake, CLAUDE_BIN: bin, STUDIO_RETRY_DELAYS_MS: '20,30,40', OPENROUTER_URL: `http://127.0.0.1:${server.address().port}`,
  STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault'), PORT: '0' });
write('.claude/agents/writer.md', '---\nname: writer\ndescription: Writes.\ntools: Read, Write, Skill\nskills:\n  - hooks\n---\n\nWrite like the user talks.\n');
write('.claude/skills/hooks/SKILL.md', '---\nname: hooks\ndescription: Hooks.\n---\n\nHOOK-RULE: start with the number.\n');

const { Runner } = await import('../server/lib/runner.js');
const providers = await import('../server/lib/providers.js');
const vault = await import('../server/lib/vault.js');
const ledger = await import('../server/lib/ledger.js');
const { costText } = await import('../lib/cost.js');
const compare = await import('../server/lib/compare.js');
const { normalizePipeline, validatePipeline } = await import('../server/lib/pipelines.js');

const plan = (p) => { fs.writeFileSync(path.join(fake, 'plan.json'), JSON.stringify(p)); fs.rmSync(path.join(fake, 'calls.jsonl'), { force: true }); };
const calls = () => (fs.existsSync(path.join(fake, 'calls.jsonl')) ? fs.readFileSync(path.join(fake, 'calls.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
const done = async (run) => { const t = Date.now(); while (run.status === 'running') { if (Date.now() - t > 15000) assert.fail(`stuck: ${run.stages.map((s) => `${s.id}=${s.status}`)}`); await new Promise((r) => setTimeout(r, 15)); } };
const outs = [{ name: 'script', file: 'script.md' }, { name: 'beats', file: 'beats.json' }];
const reel = (over = {}) => ({ id: 'reel', name: 'Reel', input: { label: 'Goal' }, stages: [
  { id: 'research', agent: 'writer', outputs: [{ name: 'facts', file: 'facts.md' }] },
  { id: 'script', agent: 'writer', needs: ['research'], inputs: ['research.facts'], outputs: outs, model: { provider: 'openrouter', id: 'openai/gpt-6.3-astra' }, ...over },
] });
const go = async (runner, over) => { const run = runner.start({ goal: 'A reel', pipelineOverride: reel(over) }); await done(run); return run; };
const st = (run, id = 'script') => run.stages.find((s) => s.id === id);
const read = (runner, run, f) => fs.readFileSync(path.join(runner.runDir(run.id), st(run).folder, f), 'utf8');
/** Is the key anywhere in the workspace, outside the vault? */
const leaks = (dir = tmp) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => { const f = path.join(dir, e.name); return e.isDirectory() ? (e.name === 'vault' ? [] : leaks(f)) : fs.readFileSync(f).includes(KEY) ? [f] : []; });

test('without a key, Claude does the step and nothing goes to OpenRouter', async () => {
  plan({ research: [{ text: 'FACT-1' }] }); seen.length = 0;
  const runner = new Runner(); runner.gate = (p) => p !== 'openrouter';
  const run = await go(runner);
  assert.equal(run.status, 'done'); assert.equal(st(run).provider, 'claude');
  assert.equal(seen.length, 0);
});

test('the key is checked with a free call before it is saved, and a bad one is not saved', async () => {
  const p = providers.get('openrouter'); seen.length = 0;
  await assert.rejects(p.signIn({ apiKey: 'sk-or-wrong' }), /refused the key/);
  assert.equal((await p.status()).signedIn, false);
  const r = await p.signIn({ apiKey: ` ${KEY} ` });
  assert.match(r.detail, /\$10\.00/); assert.ok(!JSON.stringify(r).includes(KEY));
  assert.equal((await p.status()).signedIn, true); assert.equal(vault.secret('openrouter'), KEY);
  assert.deepEqual([...new Set(seen.map((s) => `${s.method} ${s.url}`))], ['GET /key']);
});

test('a text step: the model gets skills and inputs as text, its files land in the step, the price is recorded', async () => {
  plan({ research: [{ text: 'FACT-1 is true' }] }); seen.length = 0;
  next = [{ text: `Sure!\n${file('../../evil.md', 'x')}\n${file('notes.md', 'x')}\n${good()}` }];
  const runner = new Runner(); const run = await go(runner);
  assert.equal(run.status, 'done', st(run).error); assert.equal(calls().length, 1, 'Claude only did the research');
  const { body } = seen.at(-1); const sent = JSON.stringify(body.messages);
  assert.equal(body.model, 'openai/gpt-6.3-astra');
  for (const t of ['Write like the user talks', 'HOOK-RULE', 'FACT-1 is true', 'script.md']) assert.ok(sent.includes(t), t);
  assert.equal(read(runner, run, 'script.md'), '# web script\n'); assert.equal(JSON.parse(read(runner, run, 'beats.json')).length, 1);
  assert.ok(!fs.existsSync(path.join(runner.runDir(run.id), st(run).folder, 'notes.md')), 'only the listed files are written');
  assert.ok(!fs.existsSync(path.join(tmp, 'projects', 'evil.md')));
  const l = ledger.entries(runner.runDir(run.id)).find((x) => x.stage === 'script');
  assert.equal(l.provider, 'openrouter'); assert.equal(l.costUsd, 0.0123); assert.equal(l.usage.cacheRead, 100);
  assert.equal(st(run).paidUsd, 0.0123); assert.equal(st(run, 'research').paidUsd, 0); assert.equal(run.paidUsd, 0.0123);
  assert.equal(run.costUsd.toFixed(4), '0.0223', 'the API value counts both');
  assert.equal(costText(run, 'Max'), 'API value $0.022 · Paid: $0.012');
  assert.equal(costText(st(run, 'research'), 'Max'), 'API value $0.010 · Paid: $0 (Max plan)');
  assert.deepEqual(leaks(), [], 'the key is in no file, log or command');
});

for (const [what, answer] of Object.entries({
  'no credit': { status: 402 }, 'a refused key that is echoed back': { status: 401, message: `bad key ${KEY}` }, 'a broken file': { text: good().replace('[{', '[') },
  'a missing file': { text: file('script.md', 'x') }, 'an answer cut off': { end: 'length' }, 'a lost connection': { drop: true },
})) {
  test(`when the request fails (${what}), Claude does the step, and OpenRouter is asked once`, async () => {
    plan({}); seen.length = 0; next = [answer];
    const runner = new Runner(); const run = await go(runner);
    assert.equal(run.status, 'done', st(run).error); assert.equal(st(run).provider, 'claude');
    assert.equal(seen.length, 1); assert.deepEqual(leaks(), []);
    // A bad answer is still paid for; a refused request is not; after a lost connection nobody knows.
    assert.equal(run.paidUsd, answer.status || answer.drop ? 0 : 0.0123); assert.equal(run.paidUnknown, answer.drop ? 1 : 0);
    if (answer.drop) assert.match(costText(run, 'Max'), /price not reported/);
    next = [{}]; runner.retry(run.id, 'script'); await done(run);
    assert.equal(st(run).provider, 'openrouter', 'asked again: the first choice gets another try');
  });
}

test('a pipeline keeps the full model name, and OpenRouter is refused where it can not work', () => {
  const p = normalizePipeline(reel());
  assert.equal(p.stages[1].model.id, 'openai/gpt-6.3-astra');
  assert.deepEqual(validatePipeline(p), []);
  assert.match(validatePipeline(normalizePipeline(reel({ outputs: [{ name: 'v', file: 'a.mp4' }] }))).join(), /only writes text files/);
});

test('blind comparison: price first, a limit, shuffled letters, names only after the pick', async () => {
  plan({ research: [{ text: 'FACT-1' }] }); next = [{ word: 'old' }];
  const runner = new Runner(); const run = await go(runner);
  // The fake Claude can't tell it is in a comparison, so a second stand-in plays the plan's writer.
  const claude = write('fake/claude.mjs', `#!/usr/bin/env node
import fs from 'node:fs'; let p = ''; for await (const c of process.stdin) p += c;
const dir = /\\S*\\/draft-\\w+/.exec(p)[0];
fs.writeFileSync(dir + '/script.md', '# plan script'); fs.writeFileSync(dir + '/beats.json', ${JSON.stringify(beats('plan'))}); fs.writeFileSync(dir + '/handoff.json', '{"status":"ok"}');
console.log(JSON.stringify({ type: 'result', is_error: false, result: 'done', total_cost_usd: 0.5, usage: {} }));`);
  fs.chmodSync(claude, 0o755);
  seen.length = 0;
  const est = await compare.estimate(run.id);
  assert.equal(est.writers.length, 4); assert.ok(est.likely > 0 && est.likely < est.most && est.most < 2);
  await assert.rejects(compare.start(run.id, { limitUsd: 0.01 }), /Nothing was sent/);
  assert.deepEqual([...new Set(seen.map((s) => s.url))], ['/models'], 'an estimate asks for prices only');

  const { claudeBin } = await import('../server/lib/providers.js').then((m) => ({ claudeBin: m.PROVIDERS.claude }));
  const cli = Object.getOwnPropertyDescriptor(claudeBin, 'launch').value;
  claudeBin.launch = (o) => ({ ...cli.call(claudeBin, o), cmd: claude });
  next = [{ word: 'w1' }, { word: 'w2' }, { status: 402 }];
  const r = await compare.start(run.id);
  claudeBin.launch = cli;
  assert.equal(r.finished, 3); assert.equal(r.of, 4); assert.ok(Math.abs(r.spentUsd - 0.0246) < 1e-9);
  for (const s of seen.filter((x) => x.body)) assert.ok(!JSON.stringify(s.body).includes('old script'), 'nobody sees the script that exists');

  const NAMES = /claude|gpt|kimi|deepseek|openrouter|openai|moonshot/i;
  const v = compare.view(r.id);
  assert.deepEqual(v.scripts.map((s) => s.label), ['A', 'B', 'C', 'D']); assert.equal(v.writers, undefined);
  assert.ok(!NAMES.test(JSON.stringify(v)));
  assert.ok(!NAMES.test(fs.readFileSync(path.join(r.dir, 'compare.md'), 'utf8')));
  assert.ok(!NAMES.test(fs.readFileSync(path.join(r.dir, 'compare.json'), 'utf8')));
  const bad = v.scripts.find((s) => !s.ok).label; const fine = v.scripts.find((s) => s.ok).label;
  assert.throws(() => compare.pick(r.id, bad), /finished scripts/);
  const after = compare.pick(r.id, fine);
  assert.equal(after.pick, fine); assert.equal(new Set(Object.values(after.writers).map((w) => w.name)).size, 4);
  assert.throws(() => compare.pick(r.id, fine), /already picked/);
  assert.throws(() => compare.view('../../etc'), /lowercase/);
  assert.deepEqual(leaks(), []);
});

test('paid money: a plan never shows as paid, an API key does, and older records count as plan work', async () => {
  const dir = path.join(tmp, 'ledger-test');
  const e = { stage: 'a', kind: 'session', costUsd: 2, usage: { input: 1, output: 1 } };
  ledger.add(dir, { ...e, provider: 'claude' }); // written before `billing` existed
  ledger.add(dir, { ...e, provider: 'claude', billing: 'plan' });
  assert.equal(ledger.report(dir).total.paidUsd, 0); assert.equal(ledger.report(dir).total.costUsd, 4);
  ledger.add(dir, { ...e, stage: 'b', provider: 'claude', billing: 'api' });
  ledger.add(dir, { ...e, stage: 'c', provider: 'openai', billing: 'api', costUsd: null });
  const r = ledger.report(dir);
  assert.equal(r.total.paidUsd, 2); assert.equal(r.stages.a.paidUsd, 0); assert.equal(r.stages.c.paidUnknown, 1);
  assert.equal(costText(r.total, 'Max'), 'API value $6.00 or more · Paid: $2.00 or more');
  assert.equal(costText({ costUsd: 18.611 }, 'Max'), 'API value $18.61 · Paid: $0 (Max plan)', 'a run from before paid money was recorded');
  assert.equal(costText({ costUsd: 1 }), 'API value $1.00 · Paid: $0 (your plan)');
  await providers.status('claude', { fresh: true });
  assert.equal(providers.billing('claude'), 'plan'); assert.equal(providers.planName(), 'Max'); assert.equal(providers.billing('openrouter'), 'api');
});
