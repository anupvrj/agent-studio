// The one conversation of a project: files in it, where a message goes, what waits, what was made. Through the real API,
// in a temp workspace, with a fake Claude Code. No paid calls. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-chat-'))); const fake = path.join(tmp, 'fake'); fs.mkdirSync(fake);
for (const k of Object.keys(process.env)) if (/ELEVEN|HEYGEN|API_KEY/i.test(k)) delete process.env[k];
Object.assign(process.env, { SUITE_ROOT: tmp, FAKE_DIR: fake, CLAUDE_BIN: path.join(here, 'fake-agent.mjs'), CODEX_BIN: path.join(here, 'fake-agent.mjs'), STUDIO_RETRY_DELAYS_MS: '20,30,40', STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault'), PORT: '0' });
const write = (rel, t) => { const f = path.join(tmp, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof t === 'string' ? t : JSON.stringify(t)); return f; };
write('.claude/agents/worker.md', '---\nname: worker\ndescription: Does the work.\ntools: Read, Write, Bash\nmodel: sonnet\n---\n\nWork.\n');
const o = (...files) => files.map((file) => ({ name: file.replace(/\W+/g, '-'), file }));
write('pipelines/explainer-reel.yaml', { id: 'explainer-reel', name: 'Explainer reel', concurrency: 1, stages: [
  { id: 'research', outputs: o('research.md') }, { id: 'script', needs: ['research'], outputs: o('script.md') }, { id: 'storyboard', needs: ['script'], gate: 'approval', outputs: o('storyboard.json') },
  { id: 'retime', needs: ['storyboard'], outputs: o('storyboard.json') }, { id: 'edit', needs: ['retime'], outputs: o('index.html') }, { id: 'validate', needs: ['edit'], outputs: o('report.md') }].map((s) => ({ agent: 'worker', needs: [], ...s })) });

const { handleApi } = await import('../server/api.js'); const given = await import('../server/lib/given.js'); const asks = await import('../server/lib/questions.js'); const check = await import('../server/lib/layout-check.js'); const { limits } = await import('../server/lib/sandbox.js'); const { isWork } = await import('../server/lib/projects/plain.js');
const srv = http.createServer(async (q, r) => { if (!(await handleApi(q, r))) { r.writeHead(404); r.end(); } }).listen(0); await new Promise((r) => srv.on('listening', r)); const base = `http://127.0.0.1:${srv.address().port}`;
const api = async (m, p, b, status = 200) => { const r = await fetch(base + p, { method: m, headers: (await import('./browser.mjs')).headers(base), body: b === undefined ? undefined : typeof b === 'string' ? b : JSON.stringify(b) }); const j = await r.json(); assert.equal(r.status, status, `${m} ${p}: ${JSON.stringify(j).slice(0, 400)}`); return j; };
const get = (p) => api('GET', p); const calls = () => { try { return fs.readFileSync(path.join(fake, 'calls.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } };
const plan = (p) => { fs.writeFileSync(path.join(fake, 'plan.json'), JSON.stringify(p)); fs.rmSync(path.join(fake, 'calls.jsonl'), { force: true }); };
const until = async (what, fn, ms = 15000) => { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) assert.fail(`Timed out waiting for: ${what}`); await new Promise((r) => setTimeout(r, 25)); } };
const begin = async (text) => { const d = await api('POST', '/api/drafts', { text }); const r = await api('POST', `/api/drafts/${d.id}/start`, {}); return { ...r, P: `/api/projects/${r.projectId}`, chat: () => get(`/api/projects/${r.projectId}/chat`), dir: path.join(tmp, 'projects', r.runId) }; };
const SCRIPT = '# Bees\n\n| Time | Voiceover | On-screen |\n|---|---|---|\n| 0:00 | Bees dance. | BEES |\n| 0:03 | They point the way. | WAY |\n';
test.after(() => { srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); setTimeout(() => process.exit(process.exitCode || 0), 200).unref?.(); });

test('a question carries its words and answers, the answer is said back short, and an approval counts only for what was looked at', async () => {
  plan({ research: [{ ask: ['Who is it for: 1) Beginners, 2) Experts?'] }, 'ok'], script: [{ text: SCRIPT }, { sleep: 700, text: `${SCRIPT}| 0:06 | New line. | NEW |\n` }] }); const p = await begin('A video about bees');
  let c = await until('it asks', async () => { const x = await p.chat(); return x.waits[0] ? x : null; }); assert.equal(c.waits.length, 1); assert.equal(c.waits[0].kind, 'question'); assert.equal(c.waits[0].step, 'brief'); assert.equal(c.now, 'brief'); const q = c.waits[0].question.questions[0]; assert.equal(q.text, 'Who is it for?'); assert.deepEqual(q.options, ['Beginners', 'Experts']);
  await api('POST', `${p.P}/answer`, { stageId: 'research', text: 'Who is it for: Experts' }); c = await until('the script waits', async () => { const x = await p.chat(); return x.waits[0]?.kind === 'approval' ? x : null; });
  assert.ok(c.thread.some((m) => m.text === 'You chose: Experts')); const w = c.waits[0]; assert.equal(w.step, 'script'); assert.equal(w.title, 'Is this script right?'); assert.equal(w.preview.lines[0], 'Bees dance.'); assert.ok(w.seal);
  assert.deepEqual(c.results.map((r) => r.key), ['research', 'script']); assert.equal(c.results[1].fact.includes('Version'), false);
  // An answer to something that is not open any more says so and starts nothing.
  const n = calls().length; await api('POST', `${p.P}/steps/brief/message`, { text: 'Both', answerFor: 'research' }, 409); assert.equal(calls().length, n);
  // While the script is being changed there is nothing to approve; the old look at it does not count for the new one.
  assert.equal((await api('POST', `${p.P}/steps/script/message`, { text: 'Add a line', answerFor: w.stageId, on: 'script', target: 'script' })).went, 'changes'); await until('it is changed', () => calls().length === n + 1); c = await p.chat(); assert.deepEqual(c.waits, []); assert.equal(c.running[0].step, 'script'); assert.equal(c.now, 'script');
  c = await until('waits again', async () => { const x = await p.chat(); return x.waits[0] ? x : null; }); assert.equal(c.waits[0].preview.lines.length, 3); assert.notEqual(c.waits[0].seal, w.seal); assert.match((await api('POST', `${p.P}/steps/script/approve`, { stageId: w.stageId, seal: w.seal }, 409)).error, /Look at it again/);
  await api('POST', `${p.P}/steps/script/approve`, { stageId: w.stageId, seal: c.waits[0].seal }); c = await until('it ends', async () => { const x = await p.chat(); return !x.running.length && x.stages.every((s) => s.status === 'done') ? x : null; });
  const keys = c.results.map((r) => r.key); assert.equal(new Set(keys).size, keys.length); assert.ok(!c.results.some((r) => /timing|check|validate/i.test(r.name)), JSON.stringify(c.results)); assert.equal(c.results.find((r) => r.key === 'script').approved, true); assert.equal(c.canSave, false);
  // A finished step is run again by a message that names it.
  const k = calls().length; assert.equal((await api('POST', `${p.P}/steps/script/message`, { text: 'Shorter' })).went, 'step'); await until('the script again', () => calls().length === k + 1); assert.equal(calls().at(-1).stage, 'script'); assert.match(calls().at(-1).prompt, /Shorter/); await api('DELETE', `${p.P}?stop=1`);
});

test('a picture in the chat reaches the step it is about, and one without words is asked about first', async () => {
  plan({ research: ['ok', { sleep: 200 }], script: [{ text: SCRIPT }] }); const p = await begin('Ants'); await until('the script waits', async () => (await p.chat()).waits[0]); const { chatId } = await get(p.P);
  const up = await api('POST', `/api/chats/${chatId}/upload?name=ant.png`, 'png'); const n = calls().length;
  assert.equal((await api('POST', `${p.P}/steps/script/message`, { text: '', attachments: [up] })).went, 'asked'); let c = await p.chat(); assert.equal(c.thread.at(-1).text, 'What should I change with this image?'); assert.equal(c.thread.at(-2).attachments[0].kind, 'image'); assert.equal(calls().length, n);
  // The words name another step: the picture still goes along.
  await api('POST', `${p.P}/steps/brief/message`, { text: 'Look at this ant' }); await until('research again', () => calls().length === n + 1); const said = calls().at(-1); assert.equal(said.stage, 'research'); const file = /open them with your Read tool\): ([^\s"]+)/.exec(said.prompt)[1]; assert.ok(file.startsWith(path.join(p.dir, 'from-you') + path.sep)); assert.equal(fs.readFileSync(file, 'utf8'), 'png');
  assert.ok(limits({ name: 'worker' }, { project: p.runId }).noWrite.some((x) => x.endsWith('/from-you')), 'agents never change it');
  await until('it waits again', async () => (await p.chat()).waits[0]); c = await p.chat(); assert.ok(!JSON.stringify(c.thread).includes(tmp), 'no folder of this computer in the chat');
  for (const [a, status] of [[{ ...up, path: 'pipelines/explainer-reel.yaml' }, 400], [{ ...up, path: '../../etc/hosts' }, 400], [{ name: 'gone.png', path: `${up.path}x` }, 400]]) await api('POST', `${p.P}/steps/script/message`, { text: 'Use it', attachments: [a] }, status); await api('DELETE', `${p.P}?stop=1`);
});

test('files: only real ones of this chat, of a kind and size agents can use', () => {
  const chat = path.join(tmp, 'c1'); const run = path.join(tmp, 'r1'); fs.mkdirSync(chat); fs.mkdirSync(run); fs.writeFileSync(path.join(chat, 'a.png'), 'a'); fs.writeFileSync(path.join(chat, 'a.exe'), 'a'); fs.symlinkSync('/etc/hosts', path.join(chat, 'l.txt')); const big = path.join(chat, 'b.png'); fs.writeFileSync(big, ''); fs.truncateSync(big, 51 * 1024 ** 2); const at = (n) => ({ name: n, path: path.join(chat, n) });
  assert.equal(given.check(chat, at('a.png')).kind, 'image'); assert.throws(() => given.check(chat, at('a.exe')), /can not use/); assert.throws(() => given.check(chat, at('l.txt')), /not a file of this project/); assert.throws(() => given.check(chat, at('b.png')), /too large.*50 MB/);
  assert.deepEqual(given.share(run, chat, [at('a.png')]), [path.join(run, 'from-you', 'a.png')]); assert.deepEqual(given.listed(run), [path.join(run, 'from-you', 'a.png')]);
});

test('the internet drops: the step tries again by itself, and stopping keeps what is done', async () => {
  plan({ research: ['ok'], script: ['network', { sleep: 1500, text: SCRIPT }] }); const p = await begin('Wasps'); await until('it tried again', () => calls().filter((x) => x.stage === 'script').length === 2);
  let c = await p.chat(); assert.ok(!c.waits.some((w) => w.kind === 'stopped'), JSON.stringify(c.waits)); await api('POST', `${p.P}/stop`, {}); c = await until('it is stopped', async () => { const x = await p.chat(); return x.waits[0] && !x.running.length ? x : null; });
  assert.equal(c.waits[0].kind, 'continue'); assert.equal(c.waits[0].stepName, 'Script'); assert.match(c.waits[0].text, /^Kept: brief\./); await api('POST', `${p.P}/continue`, {}); await until('it goes on', async () => (await p.chat()).waits[0]?.kind === 'approval'); await api('DELETE', `${p.P}?stop=1`);
});

test('questions are short and plain: a long or technical one goes back to the agent once', async () => {
  assert.deepEqual(asks.problems([{ text: 'Which ending do you like?', options: ['A joke', 'A question'] }]), []); assert.equal(asks.problems([{ text: 'The README says the sandbox blocked it, should I hand off?', options: ['Yes', 'No'] }]).length, 1);
  assert.equal(asks.problems([{ text: 'Which one?', options: ['a', 'b', 'c', 'd'] }]).length, 1); assert.equal(asks.label('Finish the video: it keeps every scene as it is now'), 'Finish the video');
  plan({ research: [{ ask: ['The sandbox blocks index.html and the README, should I hand off with check errors or not?'] }, { ask: ['Keep the first scene?'] }] }); const p = await begin('Flies'); const c = await until('the plain one', async () => { const x = await p.chat(); return x.waits[0]?.kind === 'question' ? x : null; });
  assert.equal(calls().length, 2); assert.match(calls()[1].prompt, /mean nothing to the user/); assert.equal(c.waits[0].question.questions[0].text, 'Keep the first scene?'); assert.deepEqual(c.waits[0].question.questions[0].options, ['Yes', 'No']); await api('DELETE', `${p.P}?stop=1`);
});

test('the video check: sound errors that only come from the fence do not count, covered text does', () => {
  const d = path.join(tmp, 'hf'); const put = (findings) => { const f = path.join(d, '.hyperframes', 'artifacts', 'checks', 'a.json'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify({ runtime: { findings } })); return check.read(d); };
  fs.mkdirSync(d); assert.equal(check.toFix(check.read(d)), null); fs.writeFileSync(path.join(d, 'index.html'), ''); fs.writeFileSync(path.join(d, 'hyperframes.json'), '{}'); assert.match(check.toFix(check.read(d)), /was not run/);
  const cors = { code: 'console_error', severity: 'error', message: "Access to 'http://hyperframes-1.localhost/vo.wav' from origin 'null' has been blocked by CORS policy" }; assert.equal(check.toFix(put([cors])), null);
  const c = put([cors, { code: 'text_occluded', severity: 'error', time: 4.2, text: 'Hello', selector: '#a' }]); assert.match(check.toFix(c), /1 real error:/); assert.equal(check.said(c), 'Text is covered by something else at 4 s.');
});

test('files the tools make for themselves are never shown', () => { for (const f of ['.hyperframes/x.json', 'node_modules/a/b.js', '.DS_Store']) assert.equal(isWork(f), false, f); assert.equal(isWork('script.md'), true); });
