// Projects, steps, actions, drafts, Home and Activity, through the real API on a random port.
// A temp workspace, small sounds and pictures made with ffmpeg, and a fake Claude Code. No paid calls. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-projects-'))); const fake = path.join(tmp, 'fake'); fs.mkdirSync(fake);
for (const k of Object.keys(process.env)) if (/ELEVEN|HEYGEN|API_KEY/i.test(k)) delete process.env[k];
Object.assign(process.env, { SUITE_ROOT: tmp, FAKE_DIR: fake, CLAUDE_BIN: path.join(here, 'fake-agent.mjs'), CODEX_BIN: path.join(here, 'fake-agent.mjs'), STUDIO_RETRY_DELAYS_MS: '20,30,40', STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault'), PORT: '0' });
const write = (rel, t) => { const f = path.join(tmp, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof t === 'string' ? t : JSON.stringify(t)); return f; };
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
write('.claude/agents/worker.md', '---\nname: worker\ndescription: Does the work.\ntools: Read, Write, Bash\nmodel: sonnet\n---\n\nWork.\n');

const o = (...files) => files.map((file) => ({ name: file.replace(/\W+/g, '-'), file }));
const STAGES = [
  { id: 'research', outputs: o('facts.json') },
  { id: 'writer', needs: ['research'], inputs: ['research.facts-json'], outputs: o('beats.json', 'script.md') },
  { id: 'voice', needs: ['writer'], inputs: ['writer.beats-json'], gate: 'approval', outputs: o('vo.wav', 'words.json') },
  { id: 'board', needs: ['writer'], inputs: ['writer.beats-json'], outputs: o('storyboard.json') },
  { id: 'effects', needs: ['voice', 'board'], inputs: ['voice.words-json', 'board.storyboard-json'], outputs: o('cues.json') },
  { id: 'blend', needs: ['voice', 'effects'], inputs: ['voice.vo-wav', 'effects.cues-json'], outputs: o('mix_preview.wav', 'loudness.json') },
  { id: 'build', needs: ['blend', 'board'], inputs: ['blend.mix-preview-wav', 'board.storyboard-json'], gate: 'approval', outputs: o('index.html') },
  { id: 'cover-art', needs: ['writer'], inputs: ['writer.script-md'], outputs: o('contact_sheet.png') },
  { id: 'post', needs: ['cover-art', 'build'], inputs: ['build.index-html'], gate: 'approval', outputs: o('caption.md') },
].map((s) => ({ agent: 'worker', needs: [], ...s }));
write('pipelines/explainer-reel.yaml', { id: 'explainer-reel', name: 'Explainer reel', concurrency: 3, stages: STAGES });
write('pipelines/hook-lab.yaml', { id: 'hook-lab', name: 'Hook lab', stages: [{ id: 'hooks', agent: 'worker', outputs: o('hooks.md') }] });

/** A finished project on disk, as an old Studio left it: no versions, no ledger. Stage names are not the usual ones. */
const beats = [['b01', 'One two three four.', 'ONE'], ['b02', 'Five six seven.', 'TWO'], ['b03', 'Eight nine ten.', 'THREE']];
function finished(id, more = {}) {
  const dir = `projects/${id}`; const folder = (s) => `${dir}/${String(STAGES.findIndex((x) => x.id === s) + 1).padStart(2, '0')}-${s}`; const at = (i) => new Date(Date.UTC(2026, 0, 1, 10, i * 5)).toISOString();
  write(`${folder('research')}/facts.json`, { facts: [{ id: 'F1', claim: 'It is true.', status: 'verified' }] });
  write(`${folder('writer')}/beats.json`, { beats: beats.map(([i, vo, screen], n) => ({ id: i, vo, on_screen: screen, start: n * 1.5, end: n * 1.5 + 1.2 })) });
  write(`${folder('writer')}/script.md`, `# Counting\n\n| Time | Voiceover | On-screen |\n|---|---|---|\n${beats.map(([, vo, s], n) => `| 0:0${n} | ${vo} | ${s} |`).join('\n')}\n`);
  const words = beats.flatMap(([i, vo], n) => vo.split(' ').map((w, k, l) => ({ w, start: n * 1.5 + (k * 1.2) / l.length, end: n * 1.5 + ((k + 1) * 1.2) / l.length, beat: i })));
  write(`${folder('voice')}/words.json`, words); const wav = (f, freq, db) => { const p = path.join(tmp, f); fs.mkdirSync(path.dirname(p), { recursive: true }); ff('-f', 'lavfi', '-i', `sine=f=${freq}:d=4.5:r=48000`, '-af', `volume=${db}dB`, '-ac', '2', p); };
  wav(`${folder('voice')}/vo.wav`, 300, 0); wav(`${folder('blend')}/stems/vo.wav`, 300, 0); wav(`${folder('blend')}/stems/music_ducked.wav`, 2000, 0); wav(`${folder('blend')}/stems/sfx.wav`, 5000, -10);
  ff(...['vo', 'music_ducked', 'sfx'].flatMap((n) => ['-i', path.join(tmp, folder('blend'), 'stems', `${n}.wav`)]), '-filter_complex', 'amix=3:normalize=0,loudnorm=I=-14:TP=-1.5', '-ar', '48000', path.join(tmp, folder('blend'), 'mix_preview.wav'));
  write(`${folder('blend')}/loudness.json`, { lufs: -14, true_peak: -1.5, lra: 1, duration_s: 4.5 });
  write(`${folder('board')}/storyboard.json`, { scenes: beats.map(([i, vo], n) => ({ id: `s0${n + 1}`, beat: i, title: `Scene ${n + 1}`, vo, start: n * 1.5, end: n * 1.5 + 1.5, still: `scenes/s0${n + 1}.png` })) });
  fs.mkdirSync(path.join(tmp, folder('board'), 'scenes')); for (let n = 1; n < 4; n += 1) ff('-f', 'lavfi', '-i', `color=${['red', 'green', 'blue'][n - 1]}:s=108x192:d=1`, '-frames:v', '1', path.join(tmp, folder('board'), 'scenes', `s0${n}.png`));
  write(`${folder('effects')}/cues.json`, [{ t: 0.1, sound: 'ding', file: 'x/ding.mp3', gain_db: -20, scene: 's01' }]);
  write(`${folder('build')}/index.html`, '<html></html>'); fs.mkdirSync(path.join(tmp, folder('build'), 'renders')); ff('-f', 'lavfi', '-i', 'color=red:s=108x192:d=4.5:r=10', '-pix_fmt', 'yuv420p', path.join(tmp, folder('build'), 'renders', 'final.mp4'));
  for (const n of ['A_smile', 'B_frown']) { fs.mkdirSync(path.join(tmp, folder('cover-art'), 'thumbnails'), { recursive: true }); ff('-f', 'lavfi', '-i', `color=${n === 'A_smile' ? 'white' : 'black'}:s=108x192:d=1`, '-frames:v', '1', path.join(tmp, folder('cover-art'), 'thumbnails', `instagram_${n}_v1.png`)); }
  write(`${folder('cover-art')}/contact_sheet.png`, 'x'); write(`${folder('post')}/caption.md`, '# Post\n\n## Caption\n\nCount with me.\n\n#one #two\n\n## Alt text\n\nNumbers.\n');
  const stages = STAGES.map((s, i) => ({ id: s.id, agent: 'worker', folder: path.basename(folder(s.id)), needs: s.needs, gate: s.gate || 'none', status: 'done', costUsd: 0.5, summary: `${s.id} ok`, model: 'claude-sonnet-5-5', startedAt: at(i), finishedAt: at(i + 1), ...(s.gate ? { approvedAt: at(i) } : {}) }));
  write(`${dir}/run.json`, { id, pipelineId: 'explainer-reel', title: 'Counting', goal: '# Counting\n\n- Target length: 60 s\n\n## Brief\n\nCount to ten.\n', status: 'done', createdAt: at(0), startedAt: at(0), finishedAt: at(10), updatedAt: at(10), costUsd: 4.5, pipeline: { id: 'explainer-reel', name: 'Explainer reel', concurrency: 3, rules: [], input: {}, stages: STAGES.map((s) => ({ gate: 'none', inputs: [], instructions: '', ...s })) }, stages, ...more });
  return id;
}
const OLD = finished('2026-01-01-1000-explainer-reel-aaaa'); const TWO = finished('2026-01-02-1000-explainer-reel-bbbb'); const THREE = finished('2026-01-03-1000-explainer-reel-cccc');
write('projects/2026-01-04-1000-hook-lab-dddd/run.json', { id: '2026-01-04-1000-hook-lab-dddd', pipelineId: 'hook-lab', goal: 'Hooks', status: 'done', createdAt: '2026-01-04T10:00:00Z', updatedAt: '2026-01-04T10:00:00Z', pipeline: { id: 'hook-lab', name: 'Hook lab', stages: [{ id: 'hooks', agent: 'worker', outputs: o('hooks.md') }] }, stages: [{ id: 'hooks', agent: 'worker', folder: '01-hooks', needs: [], status: 'done' }] });

// A project from before: a summary written as a list, a first message as its name, solved problems still in its chat, and one step that failed.
const SAID = 'Hey I want to design a new video on Chad GPT 6'; const TALK = '2026-01-05-1100-explainer-reel-ffff'; const ms = (n) => new Date(Date.UTC(2026, 0, 5, 10, n)).toISOString();
write('.studio/chats/chat-old1-aaaa.json', { id: 'chat-old1-aaaa', title: SAID, mode: 'ask', pipelineId: 'explainer-reel', state: 'run', runId: TALK, createdAt: ms(0), updatedAt: ms(0), notified: [], messages: [
  { id: 'm1', role: 'user', t: ms(0), text: SAID }, { id: 'm2', role: 'assistant', t: ms(1), text: 'Who is it for?', card: { type: 'questions', runId: TALK, resolved: true } }, { id: 'm3', role: 'assistant', t: ms(2), text: '**research** did not finish: code 143', card: { type: 'failed', runId: TALK, stageId: 'research' } },
  { id: 'm4', role: 'assistant', t: ms(3), text: 'Before I start voice, please check this.', card: { type: 'approval', runId: TALK, stageId: 'voice', resolved: true } }, { id: 'm5', role: 'assistant', t: ms(4), text: '**writer** needs your answer', card: { type: 'questions', runId: TALK, stageId: 'writer', resolved: true } }, { id: 'm6', role: 'assistant', t: ms(5), text: 'I changed line 2.' }, { id: 'm7', role: 'assistant', t: ms(6), text: 'I changed line 2.' }] });
{ const st = (id, status, more) => ({ id, agent: 'worker', folder: `01-${id}`, needs: [], gate: 'none', status, ...more }); const defs = ['research', 'writer', 'voice'].map((id) => ({ id, agent: 'worker', gate: 'none', needs: [], outputs: o({ research: 'sources.json', writer: 'script.md', voice: 'vo.wav' }[id]) }));
  write(`projects/${TALK}/01-research/sources.json`, [{ url: 'a' }, { url: 'b' }]);
  write(`projects/${TALK}/run.json`, { id: TALK, chatId: 'chat-old1-aaaa', pipelineId: 'explainer-reel', title: SAID, goal: SAID, status: 'failed', createdAt: ms(0), updatedAt: ms(9), pipeline: { id: 'explainer-reel', name: 'Explainer reel', stages: defs }, stages: [st('research', 'done', { summary: ['now at 6.3).', 'What over-indexes: tests in shots.json'] }), st('writer', 'done', { summary: 'ok', say: 'The script has eight lines.' }), st('voice', 'failed', { error: 'Agent reported: x. Missing outputs: vo.wav' })] }); }

const { handleApi } = await import('../server/api.js');
const srv = http.createServer(async (q, r) => { if (!(await handleApi(q, r))) { r.writeHead(404); r.end(); } }).listen(0); await new Promise((r) => srv.on('listening', r));
const base = `http://127.0.0.1:${srv.address().port}`;
const raw = async (m, p, b) => fetch(base + p, { method: m, headers: (await import('./browser.mjs')).headers(base), body: b === undefined ? undefined : typeof b === 'string' ? b : JSON.stringify(b) });
const api = async (m, p, b, status = 200) => { const r = await raw(m, p, b); const j = await r.json(); assert.equal(r.status, status, `${m} ${p}: ${JSON.stringify(j).slice(0, 400)}`); return j; };
const get = (p) => api('GET', p); const step = (id, s) => get(`/api/projects/${id}/steps/${s}`);
const plan = (p) => { fs.writeFileSync(path.join(fake, 'plan.json'), JSON.stringify(p)); fs.rmSync(path.join(fake, 'calls.jsonl'), { force: true }); }; plan({});
const calls = () => { try { return fs.readFileSync(path.join(fake, 'calls.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } };
const until = async (what, fn, ms = 15000) => { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) assert.fail(`Timed out waiting for: ${what}`); await new Promise((r) => setTimeout(r, 25)); } };
const files = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => { const f = path.join(e.parentPath, e.name); const s = fs.statSync(f); return `${path.relative(dir, f)} ${s.size} ${s.mtimeMs}`; }).sort();
const file = (id, stage, rel) => path.join(tmp, 'projects', id, `${String(STAGES.findIndex((x) => x.id === stage) + 1).padStart(2, '0')}-${stage}`, rel);

test('looking at a project changes nothing in it, and every step has its real content whatever the stages are called', async () => {
  const before = files(path.join(tmp, 'projects'));
  const l = await get('/api/projects'); const p = l.projects.find((x) => x.id === OLD);
  assert.equal(p.title, 'Counting'); assert.equal(p.status, 'delivered'); assert.deepEqual(Object.values(p.segments), Array(6).fill('done')); assert.ok(p.thumbnail.thumb);
  const brief = await step(OLD, 'brief'); assert.equal(brief.content.text, 'Count to ten.');
  const s = await step(OLD, 'script'); assert.deepEqual(s.content.lines.map((x) => [x.id, x.text, x.onScreen]), beats); assert.equal(s.content.timesFrom, 'voice'); assert.equal(s.main, 'writer');
  const b = await step(OLD, 'storyboard'); assert.equal(b.content.scenes.length, 3); assert.equal(b.content.scenes[1].image.path, 'scenes/s02.png'); assert.equal(b.content.canRedraw.stageId, 'board');
  const img = await raw('GET', b.content.scenes[1].image.thumb); assert.equal(img.headers.get('content-type'), 'image/jpeg');
  const a = await step(OLD, 'audio'); assert.ok(Math.abs(a.content.duration - 4.5) < 0.1); assert.ok(a.content.tracks.every((t) => t.peaks.length > 100)); assert.equal(a.content.effects[0].name, 'ding'); assert.equal(a.content.loudness.ok, true); assert.equal(a.content.lines[0].takes.length, 1);
  const v = await step(OLD, 'video'); assert.equal(v.content.file.name, 'final.mp4'); assert.ok(Math.abs(v.content.duration - 4.5) < 0.2); assert.match(v.content.checks.missing, /not/);
  const d = await step(OLD, 'deliver'); assert.deepEqual(d.content.covers.map((c) => c.name), ['A smile', 'B frown']); assert.equal(d.content.caption.text, 'Count with me.'); assert.deepEqual(d.content.caption.hashtags, ['#one', '#two']); assert.equal(d.content.places.find((x) => x.id === 'instagram').canSend, false);
  const none = await step('2026-01-04-1000-hook-lab-dddd', 'audio'); assert.match(none.content.missing, /no audio step/);
  await get(`/api/projects/${OLD}/steps/details`); await get('/api/home'); await get('/api/activity');
  assert.deepEqual(files(path.join(tmp, 'projects')), before);
  await api('GET', '/api/projects/nope', undefined, 404); await api('GET', '/api/projects/..%2F..%2Fx', undefined, 404); await api('GET', `/api/projects/${OLD}/steps/other`, undefined, 404);
  await api('GET', `/api/projects/${OLD}/image?stage=board&path=..%2F..%2F..%2Fpipelines%2Fhook-lab.yaml`, undefined, 400);
});

test('list: filters, search, length, paging, rename', async () => {
  assert.equal((await get('/api/projects?filter=waiting')).total, 0); assert.equal((await get('/api/projects?filter=delivered')).total, 4);
  assert.equal((await get('/api/projects?search=count')).total, 3); assert.equal((await get('/api/projects?length=short')).total, 3);
  const two = await get('/api/projects?limit=1&page=2'); assert.equal(two.projects.length, 1); assert.equal(two.pages, 5);
  assert.equal((await api('PATCH', `/api/projects/${TWO}`, { title: 'Second' })).title, 'Second'); assert.equal((await get('/api/projects?search=second')).total, 1);
  await api('PATCH', `/api/projects/${TWO}`, { title: ' ' }, 400);
});

test('a line changed by hand is a new version; impact says before what goes out of date; undo brings it all back; nothing runs', async () => {
  const P = `/api/projects/${OLD}`; const im = await get(`${P}/impact?action=line`); assert.ok(im.again.some((x) => x.stageId === 'voice') && im.spendsCredits && im.first === null); assert.equal(im.blocked, null);
  const old = fs.readFileSync(file(OLD, 'writer', 'beats.json'), 'utf8');
  const r = await api('PUT', `${P}/lines/b02`, { text: 'Five, six and seven.' }); assert.deepEqual(r.stale.map((x) => x.stageId).sort(), im.again.map((x) => x.stageId).sort()); assert.deepEqual(r.changed, ['beats.json', 'script.md']);
  let s = await step(OLD, 'script'); assert.deepEqual(s.content.lines.map((x) => x.changed), [false, true, false]); assert.equal(s.versions.list[0].by, 'you'); assert.equal(s.versions.canUndo, true); assert.equal((await get(P)).next.kind, 'update');
  const c = await get(`${P}/compare?stage=writer&a=1`); assert.deepEqual(c.lines.filter((x) => !x.same).map((x) => x.id), ['b02']); assert.equal(c.lines[1].b.text, 'Five, six and seven.'); assert.equal((await (await raw('GET', c.files.find((f) => f.path === 'beats.json').a.url)).text()), old);
  await api('POST', `${P}/steps/script/undo`, {}); s = await step(OLD, 'script'); assert.equal(s.content.lines[1].text, 'Five six seven.'); assert.equal(fs.readFileSync(file(OLD, 'writer', 'beats.json'), 'utf8'), old); assert.equal((await get(P)).stale.length, 0);
  await api('PUT', `${P}/lines/b02`, { text: ' ' }, 400); await api('PUT', `${P}/lines/zz`, { text: 'x' }, 404); await api('PUT', `${P}/lines/b02`, { text: 'Five six seven.' }, 400); assert.equal(calls().length, 0);
});

const level = (f, hz) => Number(/mean_volume: (-?[\d.]+)/.exec(execFileSync('sh', ['-c', `ffmpeg -hide_banner -i "$1" -af "bandpass=f=${hz}:w=100,volumedetect" -f null - 2>&1`, 'sh', f], { encoding: 'utf8' }))[1]);
test('volumes: a new mix from the untouched tracks, the effects list follows, one undo takes back both', async () => {
  const P = `/api/projects/${OLD}`; const mix = file(OLD, 'blend', 'mix_preview.wav'); const gap = () => level(mix, 300) - level(mix, 2000); const was = gap();
  const r = await api('POST', `${P}/volume`, { music: -12, effects: -4 }); assert.equal(r.loudness.ok, true); assert.ok(Math.abs(gap() - was - 12) < 1.5, `music is 12 dB lower (${gap() - was})`);
  assert.equal(JSON.parse(fs.readFileSync(file(OLD, 'effects', 'cues.json')))[0].gain_db, -24);
  let a = await step(OLD, 'audio'); assert.equal(a.content.tracks[1].volumeDb, -12); assert.equal(a.stale.length, 0, 'the mix itself is not out of date');
  await api('POST', `${P}/volume`, { music: 0 }); assert.ok(Math.abs(gap() - was) < 1.5, 'back to the first level, not 12 dB on top');
  await api('POST', `${P}/steps/audio/undo`, {}); const u = await api('POST', `${P}/steps/audio/undo`, {}); assert.deepEqual(u.also, ['effects']); assert.equal(JSON.parse(fs.readFileSync(file(OLD, 'effects', 'cues.json')))[0].gain_db, -20);
  a = await step(OLD, 'audio'); assert.equal(a.content.tracks[1].volumeDb, 0); assert.equal((await get(P)).stale.length, 0); await api('POST', `${P}/volume`, { music: 40 }, 400); assert.equal(calls().length, 0);
});

test('takes: a line from an earlier recording goes back in, the words after it move, nothing is recorded', async () => {
  const P = `/api/projects/${THREE}`; const w = file(THREE, 'voice', 'words.json'); const words = JSON.parse(fs.readFileSync(w)); await api('PUT', `${P}/lines/b03`, { text: 'Eight nine ten!' }); await api('POST', `${P}/steps/script/undo`, {});
  // A second recording, by hand: line b02 is 0.5 s longer and has another pitch.
  ff('-f', 'lavfi', '-i', 'sine=f=300:d=1.4:r=48000', '-f', 'lavfi', '-i', 'sine=f=900:d=1.88:r=48000', '-f', 'lavfi', '-i', 'sine=f=300:d=1.72:r=48000', '-filter_complex', '[0][1][2]concat=n=3:v=0:a=1', '-ac', '2', file(THREE, 'voice', 'vo.wav'));
  fs.writeFileSync(w, JSON.stringify(words.map((x) => (x.beat === 'b02' ? { ...x, start: 1.5 + (x.start - 1.5) * (1.7 / 1.2), end: 1.5 + (x.end - 1.5) * (1.7 / 1.2) } : x.beat === 'b03' ? { ...x, start: x.start + 0.5, end: x.end + 0.5 } : x))));
  await api('PUT', `${P}/lines/b03`, { text: 'Eight nine ten!!' }); await api('POST', `${P}/steps/script/undo`, {}); // saves the edit on disk as a version
  let a = await step(THREE, 'audio'); const line = a.content.lines[1]; assert.equal(line.takes.length, 2); assert.equal(line.takes.find((t) => t.current).seconds, 1.7); const first = line.takes.find((t) => !t.current); assert.equal((await raw('GET', first.url)).headers.get('content-type'), 'audio/mpeg');
  const r = await api('POST', `${P}/lines/b02/take`, { version: first.version }); assert.ok(Math.abs(r.shift + 0.5) < 0.06, `${r.shift}`);
  a = await step(THREE, 'audio'); assert.equal(a.content.lines[1].takes.find((t) => t.current).seconds, 1.2); assert.ok(Math.abs(a.content.lines[2].start - 3) < 0.06); assert.ok(level(file(THREE, 'voice', 'vo.wav'), 900) < -40, 'the long take is gone');
  assert.match((await api('POST', `${P}/lines/b02/record`, {}, 409)).spends, /credits/); assert.equal(calls().length, 0);
});

test('cover and caption: new versions, the choice is shown, other text of the file stays', async () => {
  const P = `/api/projects/${OLD}`; await api('POST', `${P}/cover`, { cover: 'instagram_B_frown_v1.png' }); let d = await step(OLD, 'deliver'); assert.deepEqual(d.content.covers.map((c) => c.chosen), [false, true]); assert.ok(d.content.cover.url);
  await api('PUT', `${P}/caption`, { text: 'Count again.', hashtags: 'three #four' }); d = await step(OLD, 'deliver'); assert.equal(d.content.caption.text, 'Count again.'); assert.deepEqual(d.content.caption.hashtags, ['#three', '#four']); assert.match(fs.readFileSync(file(OLD, 'post', 'caption.md'), 'utf8'), /## Alt text\n\nNumbers\./);
  await api('POST', `${P}/cover`, { cover: '../x' }, 404); await api('PUT', `${P}/caption`, { text: '' }, 400);
});

test('a locked scene is not redrawn; a redraw goes to the step that drew it, with only that scene in the note', async () => {
  const P = `/api/projects/${TWO}`; plan({ board: ['ok'] }); await api('POST', `${P}/scenes/s01/lock`); assert.equal((await step(TWO, 'storyboard')).content.scenes[0].locked, true); await api('POST', `${P}/scenes/s01/redraw`, {}, 409); assert.equal(calls().length, 0);
  const im = await get(`${P}/impact?action=redraw&scene=s02`); assert.equal(im.first.stageId, 'board'); assert.ok(!im.again.some((x) => x.stageId === 'voice'));
  await api('POST', `${P}/scenes/s02/redraw`, { note: 'More light' }); const c = await until('the board runs', () => calls().find((x) => x.stage === 'board')); assert.match(c.prompt, /Redraw only scene s02/); assert.match(c.prompt, /More light/); assert.match(c.prompt, /locked by the user[^\n]*s01/);
  await until('it settles', async () => { const p = await get(P); return !p.progress.now.length && p.run.status !== 'running' ? p : p.status === 'waiting' && !p.progress.now.length; }); assert.ok(!calls().some((x) => ['voice', 'writer'].includes(x.stage)), 'only what depends on it runs');
});

test('a comment with a time finds its scene; fix goes to the step that builds the video, then it says fixed', async () => {
  const P = `/api/projects/${THREE}`; plan({ build: [{ sleep: 300 }] }); const r = await api('POST', `${P}/comments`, { t: 2, x: 0.25, y: 2, text: 'Too dark' }); assert.equal(r.comment.scene, 's02'); assert.equal(r.comment.y, 1); assert.equal(r.comment.status, 'open'); assert.equal(calls().length, 0);
  const f = await api('POST', `${P}/comments/fix`, {}); assert.equal(f.sent[0].stageId, 'build'); const call = await until('the build runs', () => calls().find((x) => x.stage === 'build')); assert.match(call.prompt, /Scene s02, at 2 s, 25% from the left[^\n]*Too dark/);
  assert.equal((await step(THREE, 'video')).content.comments[0].status, 'fixing'); await until('fixed', async () => (await step(THREE, 'video')).content.comments[0].status === 'fixed'); await api('DELETE', `${P}/comments/${r.comment.id}`); assert.equal((await step(THREE, 'video')).content.comments.length, 0);
});

test('draft: nothing runs before start; the plan can be changed; start makes a chat and a run; a gate that spends asks twice', async () => {
  plan({ research: [{ sleep: 250 }] }); let d = await api('POST', '/api/drafts', { text: 'A 45 second video about bees https://example.com/bees.', references: [{ kind: 'gmail', id: 'abc12345', name: 'Bee mail' }, { kind: 'evil', id: 'x' }] });
  assert.equal(d.lengthSec, 45); assert.deepEqual(d.links, [{ url: 'https://example.com/bees', kind: 'web' }]); assert.equal(d.references.length, 1); await api('PUT', `/api/drafts/${d.id}`, { shape: '16:9' }, 400);
  d = await api('POST', `/api/drafts/${d.id}/files?name=notes.md`, 'Bees dance.'); assert.equal(d.files[0].name, 'notes.md'); assert.ok(!('path' in d.files[0])); assert.equal(await (await raw('GET', d.files[0].url)).text(), 'Bees dance.');
  let p = await get(`/api/drafts/${d.id}/plan`); const row = (id) => p.rows.find((x) => x.stageId === id); assert.equal(p.workflow.id, 'explainer-reel'); assert.equal(row('writer').checkpoint, true); assert.equal(row('writer').modelRef, 'claude-plan/sonnet'); assert.equal(row('research').minutes, 5); assert.equal(row('research').checkpoint, false); assert.equal(p.canStart, true);
  await api('PUT', `/api/drafts/${d.id}/plan`, { steps: { writer: { checkpoint: false } } }, 409); await api('PUT', `/api/drafts/${d.id}/plan`, { steps: { research: { modelRef: 'claude-plan/claude-fable-5' } } }, 400);
  p = await api('PUT', `/api/drafts/${d.id}/plan`, { steps: { research: { modelRef: 'claude-plan/opus', checkpoint: true } } }); assert.equal(row('research').modelRef, 'claude-plan/opus'); assert.equal(row('research').checkpoint, true); assert.equal(p.edited, true);
  assert.equal(calls().length, 0); assert.equal((await get('/api/projects')).total, 5); assert.equal((await get('/api/home')).drafts.length, 1);
  const r = await api('POST', `/api/drafts/${d.id}/start`, {}); await api('GET', `/api/drafts/${d.id}`, undefined, 404); const P = `/api/projects/${r.projectId}`; assert.equal(r.href, `/projects/${r.projectId}`);
  const h = await until('it works', async () => { const x = await get('/api/home'); return x.working.length && x.working[0].now.length ? x : null; }); assert.equal(h.working[0].projectId, r.projectId); assert.equal((await get(P)).chatId, r.chatId);
  await until('the added checkpoint', async () => (await get(P)).next.kind === 'approve'); assert.match(calls()[0].args.join(' '), /opus/); const brief = await step(r.projectId, 'brief'); assert.equal(brief.state, 'turn'); assert.equal(brief.content.attachments[0].name, 'notes.md'); assert.equal(await (await raw('GET', brief.content.attachments[0].url)).text(), 'Bees dance.'); assert.match(calls()[0].prompt + fs.readFileSync(path.join(tmp, 'projects', r.runId, '00-brief', 'brief.md'), 'utf8'), /Bee mail/);
  assert.ok(!/my-plan/.test(fs.readdirSync(path.join(tmp, 'pipelines')).join())); assert.equal((await get('/api/projects?workflow=explainer-reel')).total, 5);
  await api('POST', `${P}/steps/brief/approve`, {}); await until('the script waits', async () => { const s = await step(r.projectId, 'script'); return s.approval?.stageId === 'voice' ? s : null; });
  // This gate is called "voice", so the engine knows it spends credits.
  const no = await api('POST', `${P}/steps/script/approve`, {}, 409); assert.equal(no.needsConfirm, true); const w = (await get('/api/home')).waiting[0]; assert.equal(w.stageId, 'voice'); assert.equal(w.action, 'Review'); assert.equal(w.href, `/projects/${r.projectId}?step=script`);
  await api('POST', `${P}/steps/script/changes`, {}, 400); const m = await api('POST', `${P}/steps/script/message`, { text: 'Make it funny' }); assert.equal(m.went, 'changes'); await until('the writer again', () => calls().filter((x) => x.stage === 'writer').length === 2); assert.match(calls().filter((x) => x.stage === 'writer')[1].prompt, /Make it funny/);
  await until('waits again', async () => (await step(r.projectId, 'script')).approval); assert.ok((await step(r.projectId, 'script')).thread.some((x) => x.from === 'you' && x.text === 'Make it funny'));
  await api('POST', `${P}/steps/script/approve`, { confirm: true }); await until('the next gate', async () => (await get(P)).next.kind === 'approve' && (await get(P)).next.stageId === 'build');
  await api('DELETE', P); await api('GET', P, undefined, 404); assert.ok(fs.readdirSync(path.join(tmp, '.studio', 'trash')).some((n) => n.includes(r.runId)));
});

test('a question is answered from its step; stop and continue; a project at work is not deleted by accident', async () => {
  plan({ research: [{ ask: ['Which one: 1) Bees, 2) Ants?'] }, { sleep: 1500 }, 'ok'] }); const d = await api('POST', '/api/drafts', { text: 'Insects' }); const { projectId } = await api('POST', `/api/drafts/${d.id}/start`, {}); const P = `/api/projects/${projectId}`;
  const s = await until('it asks', async () => { const x = await step(projectId, 'brief'); return x.question ? x : null; }); assert.deepEqual(s.question.questions[0].options, ['Bees', 'Ants']); assert.equal((await get('/api/home')).waiting[0].action, 'Choose');
  await api('POST', `${P}/answer`, { text: 'Ants' }); await until('it works', async () => (await get(P)).progress.now.length); assert.equal((await api('DELETE', P, undefined, 409)).needsStop, true); await until('called', () => calls().length === 2); assert.match(calls()[1].prompt, /Ants/);
  await api('POST', `${P}/stop`); assert.equal((await get(P)).status, 'stopped'); await until('closed', async () => !(await get(P)).progress.now.length); await new Promise((r) => setTimeout(r, 200)); await api('POST', `${P}/continue`); await until('goes on', () => calls().length >= 3); await api('DELETE', `${P}?stop=1`);
});

test('comments on two scenes that have their own agent run just those two scenes again, once', async () => {
  write('pipelines/scene-lab.yaml', { id: 'scene-lab', name: 'Scene lab', stages: [{ id: 'board', agent: 'worker', outputs: o('storyboard.json') }, { id: 'scenes', agent: 'worker', needs: ['board'], inputs: ['board.storyboard-json'], outputs: o('items.json'), forEach: { from: 'board.storyboard-json', path: 'scenes' } }] });
  plan({ board: [{ text: JSON.stringify({ scenes: [1, 2, 3].map((n) => ({ id: `s${n}`, title: `Scene ${n}`, start: n - 1, end: n })) }) }] });
  const d = await api('POST', '/api/drafts', { text: 'Three scenes', workflow: 'scene-lab' }); const { projectId } = await api('POST', `/api/drafts/${d.id}/start`, {}); const P = `/api/projects/${projectId}`; await until('it ends', async () => (await get(P)).status === 'delivered'); const n = calls().length;
  for (const s of ['s1', 's3']) await api('POST', `${P}/comments`, { scene: s, text: `Fix ${s}` }); const f = await api('POST', `${P}/comments/fix`, {}); assert.deepEqual(f.sent[0].items.sort(), ['s1', 's3']);
  await until('both ran', () => calls().length === n + 2); await until('it ends again', async () => (await get(P)).status === 'delivered'); assert.deepEqual(calls().slice(n).map((c) => c.stage).sort(), ['scenes#s1', 'scenes#s3']); assert.ok((await step(projectId, 'video')).content.comments.every((c) => c.status === 'fixed'));
});

test('activity: rows from the ledger and from older runs, filters, totals, a CSV that runs no formulas', async () => {
  const id = finished('2026-01-05-1000-explainer-reel-eeee'); const run = JSON.parse(fs.readFileSync(path.join(tmp, 'projects', id, 'run.json'))); fs.rmSync(path.join(tmp, 'projects', id), { recursive: true });
  const a = await get(`/api/activity?project=${THREE}&limit=5`); assert.equal(a.rows.length, 5); assert.ok(a.total >= 9); assert.equal(a.rows.at(-1).cost.text, 'In your plan'); assert.ok(run);
  fs.appendFileSync(path.join(tmp, 'projects', TWO, 'ledger.jsonl'), `${JSON.stringify({ at: '2026-02-01T10:01:00.000Z', stage: 'writer', kind: 'session', provider: 'openrouter', model: '=evil', status: 'ok', ms: 60000, costUsd: 0.2, billing: 'api', connection: 'openrouter-key', asked: 'claude-plan/sonnet', backupUsed: true, backupWhy: 'limit, reached' })}\n`);
  const b = await get('/api/activity?backup=1'); assert.equal(b.total, 1); assert.equal(b.rows[0].cost.text, '$0.20'); assert.equal(b.totals.paidUsd, 0.2); assert.equal(b.rows[0].at, '2026-02-01T10:00:00.000Z'); assert.equal((await get('/api/activity?cost=paid&from=2026-02-02')).total, 0);
  const csv = await (await raw('GET', '/api/activity.csv?backup=1')).text(); assert.match(csv, /'=evil/); assert.match(csv, /"limit, reached"/); assert.equal(csv.trim().split('\r\n').length, 2);
});

test.after(() => { srv.close(); setTimeout(() => process.exit(process.exitCode || 0), 200).unref?.(); });

test('new projects start with the choices from Settings: length, mode and where the work stops', async () => {
  for (const newProjects of [{ seconds: 5 }, { shape: '16:9' }, { mode: 'x' }, { checkpoints: ['x'] }, { other: 1 }, null]) await api('PUT', '/api/settings', { newProjects }, 400);
  for (const notifications of [{ turn: 'yes' }, { other: true }]) await api('PUT', '/api/settings', { notifications }, 400);
  let s = await get('/api/settings'); assert.deepEqual(s.newProjects, { seconds: 90, shape: '9:16', mode: 'ask', checkpoints: null }); assert.equal(s.notifications.turn, true);
  s = await api('PUT', '/api/settings', { newProjects: { seconds: 45, checkpoints: ['brief', 'storyboard'] }, notifications: { browser: true } }); assert.equal(s.newProjects.mode, 'ask'); assert.equal(s.notifications.failed, true);
  const d = await api('POST', '/api/drafts', { text: 'Bees' }); assert.equal(d.lengthSec, 45); const p = await get(`/api/drafts/${d.id}/plan`); const at = (id) => p.rows.find((x) => x.stageId === id).checkpoint;
  // The brief gets a stop, the video and the storyboard keep or lose theirs, and the step that spends always asks.
  assert.equal(at('research'), true); assert.equal(at('writer'), true); assert.ok(p.rows.filter((r) => r.step === 'video').every((r) => !r.checkpoint)); assert.ok(p.rows.some((r) => r.step === 'storyboard' && r.checkpoint));
  await api('PUT', '/api/settings', { newProjects: { checkpoints: null, seconds: 90 } }); await api('DELETE', `/api/drafts/${d.id}`);
});

test('the side bar asks for little, and a "/skill" on Home reaches the project', async () => {
  const st = await get('/api/status'); const c = (await get('/api/projects')).counts; assert.equal(st.waiting, c.waiting); assert.equal(st.working, c.working); assert.ok(JSON.stringify(st).length < 4000);
  const l = await get('/api/runs?short=1'); assert.equal(l.length, (await get('/api/runs')).length); assert.ok(!('stages' in l[0]) && Array.isArray(l[0].done));
  write('.claude/skills/calm-look/SKILL.md', '---\nname: calm-look\ndescription: Calm.\n---\nCalm.'); plan({ research: [{ sleep: 1500 }] });
  const d = await api('POST', '/api/drafts', { text: 'Bees /calm-look and /not-there' }); const r = await api('POST', `/api/drafts/${d.id}/start`, {}); assert.deepEqual((await get(`/api/chats/${r.chatId}`)).skills, ['calm-look']); await api('POST', `/api/runs/${r.runId}/stop`, {});
  const t = await api('POST', '/api/drafts', { text: 'Ants', lengthSec: 30, links: ['https://example.com/ants'] }); await api('POST', `/api/drafts/${t.id}/files?name=ants.md`, 'Ants walk.');
  const x = await api('POST', `/api/drafts/${t.id}/talk`, {}); const m = (await get(`/api/chats/${x.chatId}`)).messages[0]; assert.match(m.text, /^Ants\n\n.*example.com\/ants\nTarget length: 30 s$/s); assert.equal(m.attachments[0].name, 'ants.md'); await api('GET', `/api/drafts/${t.id}`, undefined, 404);
  await api('POST', `/api/drafts/${(await api('POST', '/api/drafts', {})).id}/talk`, {}, 400);
});

test('one board for all scenes is shown whole, the newest one; a scene with its own picture keeps it', async () => {
  const { Content } = await import('../server/lib/projects/content.js'); const { scenes } = await import('../server/lib/projects/texts.js');
  const id = 'one-board'; const dir = path.join(tmp, 'projects', id); const outputs = [{ file: 'storyboard.json' }];
  const put = (f, d) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), typeof d === 'string' ? d : JSON.stringify(d)); };
  const run = { id, status: 'done', pipeline: { stages: [{ id: 'look', agent: 'a', outputs: [{ file: 'look.md' }] }, { id: 'storyboard', agent: 'a', outputs }, { id: 'retime', agent: 'a', outputs }] }, stages: [['look', '01'], ['storyboard', '02'], ['retime', '03']].map(([x, folder]) => ({ id: x, folder, status: 'done' })) };
  const list = [{ id: 's01', main: 'velvet-rope hook (custom)', brief: 'Dark photo (assets/photos/a.jpg, graded).' }, { id: 's02', main: 'photo-big-stat' }];
  for (const f of ['02', '03']) { put(`${f}/storyboard.json`, { scenes: list }); put(`${f}/storyboard.png`, f); } put('01/all-scenes.png', 'x');
  const c = Object.assign(Object.create(Content.prototype), { store: { state: () => ({ locks: {}, comments: [] }) }, comments: () => [], redrawInfo: () => null });
  let r = await c.storyboard({ id }, run, dir); assert.equal(r.wholeBoard.stage, 'retime'); assert.equal(r.scenes[0].title, 'velvet-rope hook');
  fs.rmSync(path.join(dir, '03/storyboard.png')); fs.rmSync(path.join(dir, '02/storyboard.png')); r = await c.storyboard({ id }, run, dir); assert.equal(r.wholeBoard.name, 'All scenes');
  put('02/scenes/s01.png', 'p'); for (const f of ['02', '03']) put(`${f}/storyboard.json`, { scenes: [{ ...list[0], still: 'scenes/s01.png' }, list[1]] }); r = await c.storyboard({ id }, run, dir); assert.equal(r.wholeBoard, null); assert.ok(r.scenes[0].image);
  assert.equal(scenes([{ brief: 'A red pen strikes the line. Then more.' }])[0].title, 'A red pen strikes the line'); fs.rmSync(dir, { recursive: true });
});

test('the chat has no solved problems and no copies; notes are short, the whole text is still there; a better name is offered, never taken', async () => {
  const b = await step(TALK, 'brief'); assert.deepEqual(b.thread.map((m) => m.id), ['m1', 'm2', 'm6']);
  const n = b.content.notes[0]; assert.equal(n.summary, 'now at 6.3).\nWhat over-indexes: tests in shots.json'); assert.equal(n.fact, '2 sources'); assert.ok(!/shots|6\.3/.test(n.short));
  const w = (await step(TALK, 'script')).stages[0]; assert.equal(w.short, 'The script has eight lines.'); assert.deepEqual((await step(TALK, 'script')).thread, []);
  const a = await step(TALK, 'audio'); assert.deepEqual(a.thread, []); assert.match(a.failed[0].error, /vo\.wav/); assert.ok(!/vo\.wav|outputs/i.test(a.failed[0].why));
  const p = await get(`/api/projects/${TALK}`); assert.equal(p.title, SAID); assert.equal(p.suggestedTitle, 'ChatGPT 6'); await api('PATCH', `/api/projects/${TALK}`, { title: p.suggestedTitle });
  const q = await get(`/api/projects/${TALK}`); assert.equal(q.title, 'ChatGPT 6'); assert.equal(q.suggestedTitle, null);
});
