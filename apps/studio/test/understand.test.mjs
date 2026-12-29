// Plain words in the chat: what the Studio does with what a message means. The reading itself is played by the stand-in
// (fake-agent.mjs, reader.json); how well the real model reads is measured by test/understand-live.mjs. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-words-'))); const fake = path.join(tmp, 'fake'); fs.mkdirSync(fake);
for (const k of Object.keys(process.env)) if (/ELEVEN|HEYGEN|API_KEY/i.test(k)) delete process.env[k];
Object.assign(process.env, { SUITE_ROOT: tmp, FAKE_DIR: fake, CLAUDE_BIN: path.join(here, 'fake-agent.mjs'), CODEX_BIN: path.join(here, 'fake-agent.mjs'), STUDIO_RETRY_DELAYS_MS: '20,30,40', STUDIO_NET_PROBE: 'on', STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault'), PORT: '0' });
const write = (rel, t) => { const f = path.join(tmp, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof t === 'string' ? t : JSON.stringify(t)); return f; };
write('.claude/agents/worker.md', '---\nname: worker\ndescription: Does the work.\ntools: Read, Write, Bash\nmodel: sonnet\n---\n\nWork.\n'); const o = (...files) => files.map((file) => ({ name: file.replace(/\W+/g, '-'), file }));
write('pipelines/explainer-reel.yaml', { id: 'explainer-reel', name: 'Explainer reel', concurrency: 1, stages: [
  { id: 'research', outputs: o('research.md') }, { id: 'script', needs: ['research'], outputs: o('script.md') }, { id: 'storyboard', needs: ['script'], outputs: o('storyboard.json') },
  { id: 'voice', needs: ['storyboard'], gate: 'approval', outputs: o('vo.mp3') }, { id: 'edit', needs: ['voice'], outputs: o('index.html') }].map((s) => ({ agent: 'worker', needs: [], ...s })) });
const { handleApi } = await import('../server/api.js'); const { plainWords, parse } = await import('../server/lib/projects/understand.js');
const srv = http.createServer(async (q, r) => { if (!(await handleApi(q, r))) { r.writeHead(404); r.end(); } }).listen(0); await new Promise((r) => srv.on('listening', r)); const base = `http://127.0.0.1:${srv.address().port}`;
const api = async (m, p, b, status = 200) => { const r = await fetch(base + p, { method: m, headers: (await import('./browser.mjs')).headers(base), body: b === undefined ? undefined : JSON.stringify(b) }); const j = await r.json(); assert.equal(r.status, status, `${m} ${p}: ${JSON.stringify(j)}`); return j; };
const calls = (x) => { try { return fs.readFileSync(path.join(fake, 'calls.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((c) => !x || c.stage === x); } catch { return []; } };
const plan = (p) => { fs.writeFileSync(path.join(fake, 'plan.json'), JSON.stringify(p)); fs.rmSync(path.join(fake, 'calls.jsonl'), { force: true }); };
const means = (all) => fs.writeFileSync(path.join(fake, 'reader.json'), JSON.stringify(Object.fromEntries(Object.entries(all).map(([k, v]) => [k, typeof v === 'string' ? { actions: [], ask: v } : { actions: v, ask: '' }]))));
const until = async (what, fn, ms = 15000) => { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) assert.fail(`Timed out waiting for: ${what}`); await new Promise((r) => setTimeout(r, 20)); } };
const begin = async (text) => { const d = await api('POST', '/api/drafts', { text }); const r = await api('POST', `/api/drafts/${d.id}/start`, {}); const P = `/api/projects/${r.projectId}`; return { P, id: r.projectId, chat: () => api('GET', `${P}/chat`), say: (t, more, status) => api('POST', `${P}/say`, { text: t, ...more }, status), yes: (token, status) => api('POST', `${P}/say/yes`, { token }, status), run: () => api('GET', P), waits: (kind) => until(`waits: ${kind}`, async () => { const c = await api('GET', `${P}/chat`); return c.waits[0]?.kind === kind && !c.running.length ? c : null; }) }; };
const SCRIPT = '# Bees\n\n| Time | Voiceover | On-screen |\n|---|---|---|\n| 0:00 | Bees dance. | BEES |\n| 0:03 | They point the way. | WAY |\n';
const BOARD = JSON.stringify({ duration: 6, scenes: [{ id: 's1', start: 0, end: 3, on_screen: 'BEES' }, { id: 's2', start: 3, end: 6, on_screen: 'WAY' }] });
test.after(() => { srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); setTimeout(() => process.exit(process.exitCode || 0), 200).unref?.(); });

test('pause and go on need no AI, in English and Hinglish; longer wishes are read', () => {
  for (const t of ['stop', 'Pause', 'please stop it', 'ruko', 'ruk jao', 'band karo', 'band kar do', 'stop karo', 'rok do pls', 'wait']) assert.equal(plainWords(t), 'pause', t);
  for (const t of ['continue', 'Resume.', 'chalu karo', 'chalu kardo', 'aage badho', 'aage badhao', 'continue karo', 'go on please']) assert.equal(plainWords(t), 'continue', t);
  for (const t of ['stop the music', 'pause after the script', 'don’t stop', 'mat ruko', 'yes', 'ok', 'continue with a shorter script', 'band karo music']) assert.equal(plainWords(t), null, t);
  assert.equal(parse('no idea'), null); assert.equal(parse('{"actions":[{"do":"delete everything"}]}'), null); assert.equal(parse('{"actions":[],"ask":""}'), null);
  assert.deepEqual(parse('{"actions":[{"do":"approve","step":"script"},{"do":"continue"}]}').actions.map((x) => x.do), ['approve']);
  const two = (l) => parse(JSON.stringify({ actions: l.map((x) => ({ do: 'change', ...x })) })).actions;
  assert.deepEqual(two([{ step: 'storyboard', scene: 3, note: 'New photo.' }, { step: 'script', note: 'Short.' }, { step: 'storyboard', scene: 4, note: 'Blue.' }]).map((x) => [x.step, x.scene, x.note]), [['storyboard', null, 'Scene 3: New photo. Scene 4: Blue.'], ['script', null, 'Short.']]);
  assert.deepEqual(parse('Sure: {"actions":[{"do":"change","step":"music","scene":"2","note":"x"}],"ask":null}'), { actions: [{ do: 'change', step: null, scene: 2, note: 'x' }], ask: '' });
});

test('approvals: never on the model’s word; a change to what waits goes at once; an unclear message is asked about', async () => {
  means({ 'storyboard mast hai, aage badho': [{ do: 'approve', step: 'storyboard' }], 'video approve karo': [{ do: 'approve', step: 'video' }], 'acha nahi laga': 'Kya change karna hai?', 'dusra scene blue karo': [{ do: 'change', step: 'storyboard', scene: 2, note: 'Blue background' }], 'spend it': [{ do: 'allow' }], thanks: [{ do: 'nothing' }], 'post it on insta': [{ do: 'cannot', note: 'Post the reel' }], 'audio thoda loud': [{ do: 'change', step: 'audio', note: 'Louder' }] });
  plan({ script: [{ text: SCRIPT }], storyboard: [{ text: BOARD }] }); const p = await begin('Bees'); let c = await p.waits('approval'); const n = calls().length;
  const r = await p.say('storyboard mast hai, aage badho'); assert.equal(r.went, 'approve'); assert.equal(r.stageId, c.waits[0].stageId); assert.equal(r.seal, c.waits[0].seal); assert.equal((await p.chat()).waits[0].kind, 'approval', 'it still waits');
  assert.match((await p.say('video approve karo')).says[0], /Only the storyboard waits/); assert.match((await p.say('continue')).says[0], /press Approve for the storyboard/); assert.match((await p.say('spend it')).says[0], /Nothing asks/); assert.match((await p.say('post it on insta')).says[0], /can not do that/); assert.equal((await p.say('thanks')).says[0], 'Okay. Nothing changed.');
  const q = await p.say('acha nahi laga'); assert.equal(q.went, 'asked'); c = await p.chat(); assert.equal(c.thread.at(-1).text, 'Kya change karna hai?'); assert.equal(c.thread.at(-2).text, 'acha nahi laga'); assert.equal(calls().length, n, 'nothing ran');
  // Not started yet: kept for later, free.
  assert.match((await p.say('audio thoda loud')).says[0], /Noted for the audio/); assert.equal(calls().length, n);
  assert.match((await p.say('dusra scene blue karo')).says[0], /Changing the storyboard now/); await until('drawn again', () => calls('storyboard').length === 2); assert.match(calls('storyboard')[1].prompt, /dusra scene blue karo/); await p.waits('approval');
  c = await p.chat(); assert.equal(c.thread.filter((m) => m.text === 'dusra scene blue karo').length, 1, 'said once in the chat'); assert.equal((await p.say('words nobody knows')).went, 'rules');
});

test('finished work, running work and credits: one clear yes first, and an old yes is worth nothing', async () => {
  means({ 'script chota karo': [{ do: 'change', step: 'script', note: 'Make the script shorter' }], 'ruko aur script chota karo': [{ do: 'pause' }, { do: 'change', step: 'script', note: 'Make the script shorter' }], 'nayi awaaz': [{ do: 'change', step: 'audio', note: 'Record a new voice' }], 'purana wala': [{ do: 'undo', step: 'script' }], 'phir se': [{ do: 'retry', step: null }], 'show script': [{ do: 'show', step: 'script' }], 'ek aur reel ants par': [{ do: 'new_reel', note: 'Ants' }], 'nahi chota': [{ do: 'change', step: 'script', note: 'Shorter' }] });
  plan({ script: [{ text: SCRIPT }, { text: SCRIPT.replace('dance', 'sing') }], edit: ['fail', 'ok'], storyboard: [{ text: BOARD }] }); const p = await begin('Bees two'); const w = await p.waits('approval'); await api('POST', `${p.P}/steps/storyboard/approve`, { stageId: w.waits[0].stageId, seal: w.waits[0].seal, confirm: true }); await p.waits('stopped'); const n = calls().length;
  // What failed goes on without a yes, because it is free. The voice before it is not made again.
  assert.match((await p.say('phir se')).says[0], /Trying the .* again/); await until('done', async () => (await p.run()).status === 'delivered' || !(await p.chat()).waits.length && calls('edit').length === 2 && !(await p.chat()).running.length); assert.equal(calls('voice').length, 1);
  let r = await p.say('script chota karo'); assert.equal(r.went, 'confirm'); assert.equal(r.did, false); assert.match(r.items[0].what, /Change the script/); assert.equal(r.spends, true, 'the voice after it costs credits'); assert.equal(calls().length, n + 1, 'nothing ran yet'); assert.ok(!(await p.chat()).thread.some((m) => m.text === 'script chota karo'));
  const v = await p.say('nayi awaaz'); assert.equal(v.spends, true); assert.match(v.items[0].note, /credits/); await p.yes('nonsense', 409);
  await p.yes(r.token); await until('script again', () => calls('script').length === 2); assert.match(calls('script')[1].prompt, /script chota karo/); await p.yes(r.token, 409); assert.match((await p.yes(v.token, 409)).error, /moved on/); const thread = (await p.chat()).thread; assert.equal(thread.filter((m) => m.text === 'script chota karo').length, 1);
  await until('all done again', async () => { const c = await p.chat(); return calls('storyboard').length === 2 && !c.running.length && !c.waits.length; }); assert.equal(calls('voice').length, 1, 'no second voice by itself');
  assert.equal((await p.say('show script')).open, 'script'); assert.match((await p.say('purana wala')).says[0], /back at version 1/); r = await p.say('ek aur reel ants par'); assert.match(r.says[0], /draft for a new reel. Nothing has started/); assert.equal((await api('GET', '/api/drafts')).filter?.((d) => d.text === 'Ants').length ?? 1, 1);
});

test('pause and go on by words; pause comes first when a message wants more; a question changes nothing', async () => {
  means({ 'ruko aur script chota karo': [{ do: 'change', step: 'script', note: 'Make the script shorter' }, { do: 'pause' }], 'kya chal raha hai bhai': [{ do: 'question' }] });
  plan({ script: [{ sleep: 1500, text: SCRIPT }, { sleep: 600, text: SCRIPT }] }); const p = await begin('Bees three'); await until('script runs', () => calls('script').length === 1); await until('its session is known', async () => (await p.chat()).running.length);
  const n = calls().length; const q = await p.say('kya chal raha hai bhai'); assert.equal(q.went, 'chat'); await until('answered', async () => (await p.chat()).thread.at(-1).from === 'studio'); assert.equal(calls().length, n);
  assert.match((await p.say('ruko')).says[0], /^Paused/); let c = await p.waits('continue'); assert.equal(c.waits[0].title, 'The project is paused'); assert.match((await p.say('stop')).says[0], /paused already/);
  assert.match((await p.say('chalu karo')).says[0], /Going on from the script/); await until('it goes on', () => calls('script').length === 2); assert.ok(calls('script')[1].args.includes('--resume')); assert.match((await p.say('continue')).says[0], /working already/);
  const r = await p.say('ruko aur script chota karo'); assert.equal(r.went, 'confirm'); assert.equal(r.did, true); assert.match(r.says[0], /^Paused/); c = await p.waits('continue'); await p.yes(r.token); await until('changed', () => calls('script').length === 3); assert.match(calls('script')[2].prompt, /shorter/);
});
