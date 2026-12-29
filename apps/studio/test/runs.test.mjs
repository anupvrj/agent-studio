// Run and chat tests: every run ends in a video link, questions wait for the user, dropped connections retry by themselves,
// chats lose no messages, gates say what they approve. Run: npm test
// Uses a temp workspace and a fake Claude Code (fake-agent.mjs). No paid calls, nothing outside the temp folder changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-runs-')));
const fake = path.join(tmp, 'fake'); fs.mkdirSync(fake);
fs.chmodSync(path.join(here, 'fake-agent.mjs'), 0o755);
Object.assign(process.env, {
  SUITE_ROOT: tmp, FAKE_DIR: fake, CLAUDE_BIN: path.join(here, 'fake-agent.mjs'), STUDIO_RETRY_DELAYS_MS: '20,30,40',
  STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault'), PORT: '0',
});

const write = (rel, text) => { const f = path.join(tmp, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof text === 'string' ? text : JSON.stringify(text)); return f; };
write('.claude/agents/worker.md', '---\nname: worker\ndescription: Does the work.\ntools: Read, Write, Bash\n---\n\nWork.\n');
write('tools/render-ok.mjs', `import fs from 'node:fs'; fs.writeFileSync(process.env.STAGE_DIR + '/reel-final.mp4', 'video'); fs.writeFileSync(process.env.STAGE_DIR + '/handoff.json', JSON.stringify({ status: 'ok', video: 'reel-final.mp4', summary: 'Rendered' }));`);
write('tools/cannot.mjs', `console.error('no project'); process.exit(2);`);
write('tools/nothing.mjs', `import fs from 'node:fs'; fs.writeFileSync(process.env.STAGE_DIR + '/handoff.json', '{"status":"ok"}');`);

const { RETRY_DELAYS } = await import('../server/lib/stages.js');
const { Runner } = await import('../server/lib/runner.js');
const { Chats, withOptions } = await import('../server/lib/chats.js');
const { getAgent, saveAgent, permissionsFor } = await import('../server/lib/agents.js');
const stages = await import('../server/lib/stages.js');
const settings = await import('../server/lib/settings.js');

const out = (file, name = 'main') => [{ name, file }];
/** The shape of the reel pipelines, small. */
const reel = (over = {}) => ({
  id: 'mini-reel', name: 'Mini reel', input: { label: 'Goal' }, concurrency: 3,
  stages: [
    { id: 'script', agent: 'worker', outputs: out('script.md') },
    { id: 'voice', agent: 'worker', needs: ['script'], gate: 'approval', outputs: out('vo.mp3') },
    { id: 'sound', agent: 'worker', needs: ['voice'], outputs: out('cues.json') },
    { id: 'mix', agent: 'worker', needs: ['voice', 'sound'], outputs: out('mix.wav') },
    { id: 'edit', agent: 'worker', needs: ['mix'], gate: 'approval', outputs: out('index.html') },
    { id: 'validate', agent: 'worker', needs: ['edit'], outputs: out('validation.json') },
    { id: 'thumbnails', agent: 'worker', needs: ['edit'], outputs: out('cover.jpg') },
    { id: 'render', agent: 'worker', needs: ['validate', 'edit'], tool: 'tools/render-ok.mjs' },
    { id: 'publish', agent: 'worker', needs: ['render', 'thumbnails'], gate: 'approval', outputs: out('caption.md') },
  ].map((s) => ({ ...s, ...(over[s.id] || {}) })),
});
const plan = (p) => { fs.writeFileSync(path.join(fake, 'plan.json'), JSON.stringify(p)); fs.rmSync(path.join(fake, 'calls.jsonl'), { force: true }); };
const calls = (stage) => (fs.existsSync(path.join(fake, 'calls.jsonl')) ? fs.readFileSync(path.join(fake, 'calls.jsonl'), 'utf8').split('\n').slice(0, -1).map((l) => JSON.parse(l)) : []).filter((c) => !stage || c.stage === stage);
const until = async (what, fn, ms = 15000) => { const t = Date.now(); for (;;) { const v = fn(); if (v) return v; if (Date.now() - t > ms) assert.fail(`Timed out waiting for: ${what}`); await new Promise((r) => setTimeout(r, 15)); } };
const st = (run, id) => run.stages.find((s) => s.id === id);
const waits = (run, id) => until(`${id} waits for approval`, () => st(run, id).status === 'waiting_approval');
/** Run up to (not including) the publish gate, approving the two gates before it. */
const throughEdit = async (runner, run) => { await waits(run, 'voice'); runner.approve(run.id, 'voice'); await waits(run, 'edit'); runner.approve(run.id, 'edit'); };
const start = (runner, opts = {}, over) => runner.start({ goal: 'A reel', pipelineOverride: reel(over), ...opts });

test('a question waits for the answer: other branches go on, the video is made, the answer finishes the run', async () => {
  plan({ thumbnails: [{ ask: ['Which cover title: 1) First one, 2) Second one?'] }, 'ok'] });
  const runner = new Runner(); const run = start(runner);
  await throughEdit(runner, run);
  await until('render done', () => st(run, 'render').status === 'done');
  await until('needs you', () => run.status === 'needs_you');
  assert.equal(st(run, 'thumbnails').status, 'needs_input');
  assert.equal(st(run, 'publish').status, 'pending', 'the step after the question waits, it is not blocked');
  assert.equal(run.video.file, 'reel-final.mp4');
  assert.throws(() => runner.answer(run.id, 'thumbnails', '  '), /Write an answer/);
  assert.throws(() => runner.answer(run.id, 'script', 'x'), /not waiting for an answer/);

  runner.answer(run.id, 'thumbnails', 'Second one');
  await waits(run, 'publish');
  assert.match(calls('thumbnails')[1].prompt, /Second one/, 'the step gets the answer');
  assert.equal(st(run, 'thumbnails').questions, undefined);
  const dir = path.join(runner.runDir(run.id), st(run, 'thumbnails').folder);
  const old = fs.readdirSync(path.join(dir, 'previous'));
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'previous', old[0], 'handoff.json'))).status, 'needs_input', 'the old handoff is moved aside, not lost');
  runner.approve(run.id, 'publish');
  await until('run done', () => run.status === 'done');
  assert.equal(calls('render').length, 0, 'the render needs no AI session');
});

test('a failed check or cover never costs the video', async () => {
  plan({ validate: ['fail'], thumbnails: ['fail'] });
  const runner = new Runner(); const run = start(runner);
  await throughEdit(runner, run);
  await until('run failed', () => run.status === 'failed');
  assert.equal(st(run, 'validate').status, 'failed');
  assert.equal(st(run, 'render').status, 'done');
  assert.ok(run.video, 'the run has a video although two steps failed');
  assert.equal(st(run, 'publish').status, 'blocked');
});

test('render: the tool falls back to the agent, and a render without a video is a failure', async () => {
  plan({ render: [{ video: 'x-final.mp4' }] });
  let runner = new Runner(); let run = start(runner, {}, { render: { tool: 'tools/cannot.mjs' } });
  await throughEdit(runner, run); await waits(run, 'publish');
  assert.equal(run.video.file, 'x-final.mp4');
  assert.match(calls('render')[0].prompt, /The video must exist/);

  plan({});
  runner = new Runner(); run = start(runner, {}, { render: { tool: 'tools/nothing.mjs' } });
  await throughEdit(runner, run); await until('run failed', () => run.status === 'failed');
  assert.match(st(run, 'render').error, /No video file was made/);
  assert.equal(run.video, undefined);
});

test('runs that had the render switched off get it back on retry', async () => {
  plan({ thumbnails: ['fail', 'ok'] });
  const runner = new Runner(); const run = start(runner);
  await throughEdit(runner, run); await until('run failed', () => run.status === 'failed');
  // What run 7ebb looks like on disk: render skipped because of the old "I render it myself" answer.
  run.renderBy = 'me'; delete run.video;
  Object.assign(st(run, 'render'), { status: 'done', skipped: true, summary: 'Skipped' });
  Object.assign(st(run, 'thumbnails'), { needsInput: true, questions: ['Which title?'] });
  runner.answer(run.id, 'thumbnails', 'The first');
  await waits(run, 'publish');
  assert.equal(st(run, 'render').skipped, undefined);
  assert.ok(run.video);
});

test('a dropped connection retries by itself in the same session, then gives up with a clear message', async () => {
  plan({ script: ['network', 'network', 'ok'] });
  let runner = new Runner(); let run = start(runner);
  await waits(run, 'voice');
  assert.equal(calls('script').length, 3);
  assert.ok(calls('script')[1].args.includes('session-script-1'), 'it resumes the same session');
  assert.match(calls('script')[1].prompt, /Your connection dropped/);
  assert.ok(Math.abs(run.costUsd - 0.03) < 1e-9, 'the usage of every try is counted');

  plan({ script: ['network'] });
  runner = new Runner(); run = start(runner);
  await until('run on hold', () => run.status === 'cancelled');
  assert.equal(calls('script').length, 4, 'one try and three retries');
  assert.ok(st(run, 'script').offline); assert.equal(st(run, 'script').status, 'cancelled', 'on hold, not failed'); assert.equal(st(run, 'script').error, undefined);
  plan({ script: ['ok'] }); runner.resume(run.id); await waits(run, 'voice');
  assert.ok(calls('script')[0].args.includes('--resume'), 'it goes on in its own session'); assert.equal(st(run, 'script').offline, undefined);

  plan({ script: ['fail'] });
  runner = new Runner(); run = start(runner);
  await until('run failed', () => run.status === 'failed');
  assert.equal(calls('script').length, 1, 'a real failure is not retried');

  assert.ok(stages.isNetworkError('getaddrinfo ENOTFOUND api.anthropic.com'));
  assert.ok(stages.isNetworkError('API Error: 529 overloaded'));
  assert.ok(!stages.isNetworkError('You hit your limit, connection closed'));
  assert.ok(!stages.isNetworkError('Missing outputs: script.md'));
});

test('stopping a run while it waits to retry really stops it', async () => {
  plan({ script: ['network', 'ok'] }); const short = RETRY_DELAYS[0]; RETRY_DELAYS[0] = 1000; // long enough to see it wait, also on a slow computer
  const runner = new Runner(); const run = start(runner);
  await until('waiting to retry', () => st(run, 'script').retryAt); RETRY_DELAYS[0] = short;
  runner.stop(run.id);
  await new Promise((r) => setTimeout(r, 1200));
  assert.equal(run.status, 'cancelled'); assert.equal(calls('script').length, 1);
});

test('notes added while a step was stopped reach it when it carries on', async () => {
  plan({ script: [{ sleep: 3000 }, 'ok'] });
  const runner = new Runner(); const run = start(runner);
  await until('session started', () => st(run, 'script').sessionId);
  runner.stop(run.id);
  await until('stopped', () => !runner.procs.size);
  st(run, 'script').notes = ['Make the hook about salary'];
  runner.resume(run.id);
  await waits(run, 'voice');
  const second = calls('script')[1];
  assert.ok(second.args.includes('--resume'));
  assert.match(second.prompt, /Make the hook about salary/);
});

test('parallel items retry a dropped connection too, and their questions wait', async () => {
  const over = { sound: { forEach: { from: 'script.main', path: 'scenes' }, inputs: ['script.main'], needs: ['script', 'voice'], outputs: [] } };
  const p = reel(over); p.stages[0].outputs = out('scenes.json');
  plan({ 'sound#a': ['network', 'ok'], 'sound#b': [{ ask: ['Which song?'] }, 'ok'] });
  const runner = new Runner(); const run = runner.start({ goal: 'x', pipelineOverride: p });
  await waits(run, 'voice');
  write(path.join('projects', run.id, st(run, 'script').folder, 'scenes.json'), { scenes: [{ id: 'a' }, { id: 'b' }] });
  runner.approve(run.id, 'voice');
  await until('items ask', () => st(run, 'sound').status === 'needs_input');
  assert.equal(calls('sound#a').length, 2);
  assert.ok(calls('sound#a')[1].args.includes('--resume'));
  assert.deepEqual(st(run, 'sound').questions, ['Which song?']);
  runner.answer(run.id, 'sound', 'The calm one');
  await waits(run, 'edit');
});

test('gates say what they approve, and changes go to the step that made it', async () => {
  plan({});
  const runner = new Runner(); const run = start(runner);
  await waits(run, 'voice');
  assert.equal(st(run, 'voice').gateInfo.what, 'the script');
  assert.match(st(run, 'voice').gateInfo.spend, /ElevenLabs/);
  runner.approve(run.id, 'voice', 'Speak slower');
  await waits(run, 'edit');
  assert.match(calls('voice')[0].prompt, /Speak slower/);
  const g = st(run, 'edit').gateInfo;
  assert.equal(g.what, 'the full audio'); assert.deepEqual(g.from, ['mix']);
  assert.deepEqual(g.targets.map((t) => t.id), ['mix', 'sound', 'voice']);
  assert.throws(() => runner.requestChanges(run.id, 'edit', 'x', 'script'), /can go to/);
  runner.requestChanges(run.id, 'edit', 'Softer music', 'sound');
  await until('sound ran again', () => calls('sound').length === 2 && st(run, 'edit').status === 'waiting_approval');
  assert.match(calls('sound')[1].prompt, /Softer music/);
  assert.equal(calls('voice').length, 1, 'the paid voice is not made again');
  assert.equal(calls('edit').length, 0, 'the video build waits for the approval');
});

test('the audio gate approves itself in autonomous runs; the script gate does not', async () => {
  plan({});
  const runner = new Runner(); const run = start(runner, { trigger: 'chat-auto', autoApprove: true });
  await waits(run, 'voice'); runner.approve(run.id, 'voice');
  await until('run done', () => run.status === 'done');
  assert.ok(run.video);
});

test('permissions: common read commands are allowed, secrets are not readable, asset folders are read-only', () => {
  saveAgent({ name: 'limited', description: 'x', tools: ['Read', 'Bash'], bashAllow: ['node *', 'ffmpeg *'] });
  saveAgent({ name: 'no-scripts', description: 'x', tools: ['Read', 'Bash'], bashAllow: ['ffprobe *'] });
  const a = permissionsFor(getAgent('limited')); const b = permissionsFor(getAgent('no-scripts'));
  for (const t of ['Bash(node *)', 'Bash(ls *)', 'Bash(grep *)', 'Bash(sed *)']) assert.ok(a.allowed.includes(t), t);
  assert.ok(!a.allowed.includes('Bash') && !a.allowed.some((t) => /rm |curl |sudo/.test(t)));
  assert.ok(b.allowed.includes('Bash(cat *)') && !b.allowed.some((t) => /find|sed|awk|xargs/.test(t)));
  assert.ok(a.denied.some((t) => /\.ssh/.test(t)) && a.denied.some((t) => /vault/.test(t)));
  assert.deepEqual(a.addDirs, []);
  const songs = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'songs-'))); settings.set({ folders: { music: songs } });
  const c = permissionsFor(getAgent('limited')); assert.deepEqual(c.addDirs, [songs]); assert.ok(c.denied.includes(`Edit(/${songs}/**)`)); settings.set({ folders: { music: '' } });
  assert.ok(permissionsFor(getAgent('worker')).allowed.includes('Bash'), 'an agent with a free shell keeps it');
});

// ---------- chats ----------
const say = (o) => ({ text: JSON.stringify(o), costUsd: 0 });
/** A chat attached to a run, with a stand-in for the small Claude that reads messages. */
async function chatWithRun(runner, claude, over) {
  const chats = new Chats(runner, claude);
  const c = chats.create({}); const run = start(runner, { chatId: c.id }, over);
  Object.assign(c, { state: 'running', runId: run.id }); chats.save(c); await chats.onRun(run);
  return { chats, id: c.id, run, disk: () => JSON.parse(fs.readFileSync(chats.file(c.id), 'utf8')) };
}
const cards = (c, type) => c.messages.filter((m) => m.card?.type === type);

test('chat: a second message sent while the first is being answered is answered too, and nothing is overwritten', async () => {
  plan({ script: [{ sleep: 200 }] });
  const prompts = []; const runner = new Runner();
  const { chats, id, run, disk } = await chatWithRun(runner, async (p) => { prompts.push(p); await new Promise((r) => setTimeout(r, 400)); return say({ action: 'reply', reply: `answer ${prompts.length}` }); });
  chats.send(id, { text: 'First question' });
  await new Promise((r) => setTimeout(r, 50));
  chats.send(id, { text: 'Second question' });
  await until('both answered', () => !chats.busy.size && prompts.length === 2);
  const texts = disk().messages.map((m) => m.text);
  for (const t of ['First question', 'Second question', 'answer 1', 'answer 2']) assert.ok(texts.includes(t), t);
  assert.match(prompts[1], /Second question/);
  assert.equal(cards(disk(), 'approval').length, 1, 'the approval card posted by the run meanwhile is still there');
  assert.ok(disk().messages.every((m) => !m.open));
  assert.equal(st(run, 'voice').status, 'waiting_approval');
});

test('chat: an error is shown, Try again answers the same message, a deleted chat stays deleted', async () => {
  plan({}); let n = 0;
  const chats = new Chats(new Runner(), async () => { n += 1; if (n === 1) throw new Error('boom'); return say({ reply: 'What length?', questions: [{ id: 'l', text: 'Length?', options: ['60 s'] }] }); });
  const c = chats.create({}); chats.send(c.id, { text: 'A reel about resumes' });
  await until('error', () => !chats.busy.size);
  assert.match(c.messages.at(-1).text, /boom/);
  chats.retryReply(c.id); await until('answered', () => !chats.busy.size);
  assert.equal(c.messages.at(-1).text, 'What length?');
  assert.ok(!JSON.stringify(c).includes('Who renders'), 'the chat no longer offers to skip the render');
  chats.send(c.id, { text: '60' }); chats.remove(c.id);
  await until('idle', () => !chats.busy.size);
  assert.ok(!fs.existsSync(chats.file(c.id)));
});

test('chat: question card with buttons, one click answers it, the video card appears before the run is over', async () => {
  const long = { ask: ["Which cover title: 1) ChatGPT's maker has an AI you can't use, 2) India is locked out?"] };
  plan({ thumbnails: [long, long, 'ok'] });
  let asked = 0; const runner = new Runner();
  const { chats, id, run, disk } = await chatWithRun(runner, async () => { asked += 1; return say({ action: 'reply', reply: 'hm' }); });
  await waits(run, 'voice');
  const gate = cards(disk(), 'approval')[0];
  assert.match(gate.text, /the script/); assert.deepEqual(gate.card.shows.map((x) => x.stage), ['script']);
  chats.decide(id, { stageId: 'voice', ok: true });
  assert.ok(disk().messages.some((m) => m.text === 'Approved the script.'));
  await waits(run, 'edit');
  assert.deepEqual(cards(disk(), 'approval')[1].card.shows.map((x) => x.stage), ['mix']);
  chats.decide(id, { stageId: 'edit', ok: true });
  await until('waiting for the title', () => run.status === 'needs_you');
  const video = cards(disk(), 'result');
  assert.equal(video.length, 1, 'the video is offered while the cover still waits');
  assert.equal(video[0].card.files[0].file, 'reel-final.mp4');
  const q = cards(disk(), 'questions')[0].card.questions[0];
  assert.equal(q.text, 'Which cover title?');
  assert.deepEqual(q.options, ["ChatGPT's maker has an AI you can't use", 'India is locked out']);

  chats.send(id, { text: `Which cover title: ${q.options[1]}` });
  await waits(run, 'publish');
  assert.equal(asked, 0, 'a click needs no Claude call');
  assert.match(calls('thumbnails')[1].prompt, /5 at most/, 'a long answer is worded again, once'); assert.match(calls('thumbnails')[2].prompt, /India is locked out/);
  assert.ok(cards(disk(), 'questions')[0].card.resolved);
  chats.decide(id, { stageId: 'publish', ok: true });
  await until('done', () => run.status === 'done');
  await until('done card', () => cards(disk(), 'result').length === 2);
  assert.equal(cards(disk(), 'result')[1].card.files[0].file, 'reel-final.mp4');
});

test('chat: a typed answer, a typed yes and "send me the video" do what they say', async () => {
  plan({ thumbnails: [{ ask: ['Which title?'] }, 'ok'] });
  const replies = []; const runner = new Runner();
  const { chats, id, run, disk } = await chatWithRun(runner, async () => say(replies.shift()));
  const send = async (text) => { chats.send(id, { text }); await until('answered', () => !chats.busy.size); };
  await waits(run, 'voice'); await send('yes');
  assert.ok(disk().messages.some((m) => /^Approved \*\*the script\*\*/.test(m.text)));
  await waits(run, 'edit'); await send('ok');
  await until('needs you', () => run.status === 'needs_you');
  replies.push({ action: 'show_files', query: 'video', reply: 'Here it is.' });
  await send('send me the video link');
  assert.equal(disk().messages.at(-1).card.files[0].file, 'reel-final.mp4');
  replies.push({ action: 'redo', stage: 'thumbnails', note: 'use the salary one', reply: 'On it.' });
  await send('the salary one');
  await waits(run, 'publish');
  assert.match(calls('thumbnails')[1].prompt, /You asked the user: "Which title\?"[\s\S]*the salary one/);
});

test('question buttons are read from the text', () => {
  assert.deepEqual(withOptions({ text: 'Pick: 1) A, 2) B or 3) C?' }).options, ['A', 'B', 'C']);
  assert.equal(withOptions({ text: "1. You asked for X, is that OK?" }).options, undefined);
  assert.deepEqual(withOptions({ text: 'Should I go on?' }).options, ['Yes', 'No']);
});

test('api: answer, ask for changes and download the video', async () => {
  const { handleApi } = await import('../server/api.js');
  const srv = await new Promise((resolve) => { const s = http.createServer(async (q, r) => { if (!(await handleApi(q, r))) { r.writeHead(404); r.end(); } }).listen(0, '127.0.0.1', () => resolve(s)); });
  const url = `http://127.0.0.1:${srv.address().port}`;
  const post = async (p, body) => { const r = await fetch(url + p, { method: 'POST', headers: { ...(await import('./browser.mjs')).headers(url), 'content-type': 'application/json' }, body: JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
  const get = async (p) => (await fetch(url + p, { headers: (await import('./browser.mjs')).headers(url) })).json();
  try {
    plan({ thumbnails: [{ ask: ['Which title?'] }, 'ok'] });
    write('pipelines/mini-reel.yaml', reel()); // JSON is valid YAML
    const { body: run } = await post('/api/runs', { pipelineId: 'mini-reel', goal: 'A reel' });
    const reach = async (id, status) => { for (let i = 0; i < 600; i += 1) { const r = await get(`/api/runs/${run.id}`); if (st(r, id)?.status === status) return r; await new Promise((x) => setTimeout(x, 20)); } return assert.fail(`${id} never became ${status}`); };
    await reach('voice', 'waiting_approval');
    assert.equal((await post(`/api/runs/${run.id}/approve`, { stageId: 'voice', ok: false, note: 'Shorter' })).status, 200);
    await reach('voice', 'waiting_approval');
    assert.match(calls('script').at(-1).prompt, /Shorter/);
    await post(`/api/runs/${run.id}/approve`, { stageId: 'voice', ok: true });
    await reach('edit', 'waiting_approval'); await post(`/api/runs/${run.id}/approve`, { stageId: 'edit', ok: true });
    await reach('thumbnails', 'needs_input'); const r = await reach('render', 'done');
    const file = await fetch(`${url}/api/raw?run=${run.id}&stage=render&path=${r.video.file}&download=1`, { headers: (await import('./browser.mjs')).headers(url) });
    assert.equal(file.status, 200);
    assert.match(file.headers.get('content-disposition'), /attachment; filename="reel-final.mp4"/);
    assert.equal((await post(`/api/runs/${run.id}/answer`, { stageId: 'thumbnails', text: 'The first' })).status, 200);
    await reach('publish', 'waiting_approval');
  } finally { srv.close(); }
});

test.after(() => setTimeout(() => process.exit(process.exitCode || 0), 200).unref?.());
