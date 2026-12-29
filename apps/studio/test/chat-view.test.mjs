// The step page as it is drawn: the question once and over the box, long words and details closed until pressed, the line between
// the chat and the work. The real components, drawn in Node, with made-up answers of the server.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import React from 'react';
import { renderToString } from 'react-dom/server';

register('./jsx-hooks.mjs', import.meta.url);
const { default: StepChat, Say, stepIn, isQuestion } = await import('../components/views/project/StepChat.jsx');
const { fitWidth } = await import('../components/views/project/Room.jsx');
const { StepProvider } = await import('../components/views/project/use.js');
const { ToastProvider } = await import('../components/kit/index.js');

const h = React.createElement; const count = (html, words) => html.split(words).length - 1;
const Q = 'Who is this video for?';
const NAME = { brief: 'Brief', script: 'Script', storyboard: 'Storyboard', audio: 'Audio', video: 'Video', deliver: 'Deliver' };
const draw = (data, { stage = {}, ...props } = {}) => {
  globalThis.PROJECT = { chat: { id: 'c', messages: [] }, href: (x) => `/projects/r${x ? `/${x}` : ''}`, run: null };
  const stages = [{ id: 'research', name: 'research', status: 'needs_input', ...stage }]; const steps = Object.fromEntries(Object.entries(NAME).map(([id, name]) => [id, { name, main: null, model: null, agent: null, stages: [] }]));
  const ctx = { run: { id: 'r', status: 'running', stages }, base: '/api/projects/r', act() {}, change() {}, reload() {}, toast() {}, busy: '', step: props.view || null,
    data: { id: 'r', runId: 'r', title: 'Bees', now: 'brief', waits: [], thread: [], running: [], results: [], stages, stale: [], steps, canSave: false, ...data } };
  const el = h(StepProvider, { value: ctx }, h(StepChat, { view: null, prefer: null, ...props }));
  return renderToString(ToastProvider ? h(ToastProvider, null, el) : el).replace(/<!-- -->/g, '');
};
const question = (questions) => [{ key: 'q', kind: 'question', stageId: 'research', step: 'brief', stepName: 'Brief', title: 'A question', question: { stageId: 'research', name: 'research', questions } }];

test('a question shows once, over the box, also when the agent wrote it in the chat', () => {
  const html = draw({ thread: [{ id: 1, from: 'you', text: 'A video about bees' }, { id: 2, from: 'studio', text: Q }], waits: question([{ id: 'q', text: Q, options: ['Beginners', 'Experts'] }]) });
  assert.equal(count(html, Q), 1); assert.equal(count(html, 'Beginners'), 1);
  assert.ok(html.indexOf(Q) > html.indexOf('role="log"') && html.indexOf(Q) < html.indexOf('<textarea'), 'after the messages and before the box');
  assert.match(html, /placeholder="Or type your own answer"/);
});

test('several questions are answered together', () => {
  const html = draw({ waits: question([{ id: 'a', text: Q, options: ['Beginners'] }, { id: 'b', text: 'How long?', options: ['60 seconds'] }]) });
  assert.equal(count(html, `<legend>${Q}`), 1); assert.match(html, /Send answers/); assert.match(html, /Or answer all in your own words/);
});

test('a long message shows two sentences, the rest after a press', () => {
  const long = 'First sentence of the answer. Second sentence of the answer. Third sentence that nobody needs right now, with a lot of detail in it.';
  const html = renderToString(h(Say, { text: long }));
  assert.match(html, /Second sentence/); assert.doesNotMatch(html, /Third sentence/); assert.match(html, /aria-expanded="false"[^>]*>Show more/);
  assert.doesNotMatch(renderToString(h(Say, { text: 'Short.' })), /Show more/);
});

test('working agents are one line, with the rest closed', () => {
  const html = draw({ running: [{ stageId: 'research', name: 'research', agent: { name: 'Bee reader' }, startedAt: new Date(Date.now() - 60000).toISOString(), usualMinutes: 5 }] }, { stage: { status: 'running' } });
  assert.match(html, /aria-expanded="false"/); assert.doesNotMatch(html, /Bee reader/);
});

test('the line between the chat and the result keeps both usable', () => {
  assert.equal(fitWidth(580, 1376), 580); assert.equal(fitWidth(10, 1376), 380); assert.equal(fitWidth(1e5, 1376), 1376 - 460); assert.equal(fitWidth(1e5, 500), 380);
});

const approval = (more) => ({ key: 'a', kind: 'approval', stageId: 'voice', step: 'script', stepName: 'Script', name: 'voice', title: 'Is this script right?', what: 'the script', seal: 'x', targets: [], preview: { lines: ['Bees dance.'], more: 7 }, ...more });
test('an approval is on the card whatever is open, with a look at it only while it is not open itself', () => {
  for (const view of [null, 'audio']) { const html = draw({ waits: [approval()] }, { view }); assert.equal(count(html, 'Is this script right?</h3>'), 1); assert.match(html, /Bees dance\./); assert.match(html, />Approve</); assert.match(html, />Ask for a change</); assert.match(html, /placeholder="Or say what to change"/); }
  const open = draw({ waits: [approval()] }, { view: 'script' }); assert.doesNotMatch(open, /Bees dance\./); assert.match(open, />Approve</);
  assert.match(draw({ waits: [approval(), approval({ key: 'b', step: 'audio', stepName: 'Audio', title: 'Does the audio sound right?', preview: null })] }), /1 of 2/);
});

test('each result is one card that opens it, in the order things happened', () => {
  const r = (key, name, at) => ({ key, step: key, icon: key, name, fact: 'Version 2', at }); const html = draw({ thread: [{ id: 1, from: 'you', text: 'Make it shorter', t: '2026-01-01T10:30:00Z' }], results: [r('script', 'Script', '2026-01-01T10:00:00Z'), r('audio', 'Audio', '2026-01-01T11:00:00Z')] }, { view: 'audio' });
  assert.ok(html.indexOf('/projects/r/script') < html.indexOf('Make it shorter') && html.indexOf('Make it shorter') < html.indexOf('/projects/r/audio')); assert.equal(count(html, 'Open now'), 1);
});

test('which step a message means, and what is only a question', () => {
  assert.equal(stepIn('Make the script shorter'), 'script'); assert.equal(stepIn('Calmer music please'), 'audio'); assert.equal(stepIn('Another cover'), 'deliver'); assert.equal(stepIn('Make it better'), null); assert.equal(stepIn('Change the script and the music'), null);
  assert.equal(isQuestion('Why is it so short?'), true); for (const x of ['Can you make it shorter?', 'How about blue?', 'Make it shorter']) assert.equal(isQuestion(x), false, x);
});

test('the cover in use is found by its picture, also in another format', async () => {
  const { execFileSync } = await import('node:child_process'); const fs = await import('node:fs'); const os = await import('node:os'); const path = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-cover-')); const f = (n) => path.join(dir, n); const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
  ff('-f', 'lavfi', '-i', 'testsrc=s=108x192:d=1', '-frames:v', '1', f('a.png')); ff('-i', f('a.png'), '-vf', 'vflip', f('b.png')); ff('-i', f('b.png'), '-q:v', '2', f('cover.jpg')); ff('-f', 'lavfi', '-i', 'color=red:s=108x192:d=1', '-frames:v', '1', f('other.jpg'));
  const { sameAs } = await import('../server/lib/projects/media.js');
  assert.equal(await sameAs(f('cover.jpg'), [f('a.png'), f('b.png')]), f('b.png')); assert.equal(await sameAs(f('other.jpg'), [f('a.png'), f('b.png')]), null); assert.equal(await sameAs(f('cover.jpg'), []), null);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('an opened result shows its versions beside the title, from the second one on, and holds still while an agent works', async () => {
  const { Frame } = await import('../components/views/project/StepFrame.jsx');
  const show = (n, status = 'done') => { const list = Array.from({ length: n }, (_, i) => ({ v: n - i, by: 'agent', at: '2026-01-01T10:00:00Z' }));
    const ctx = { run: { id: 'r', status, stages: [{ id: 'script', status, vers: { count: n } }] }, base: '/api/projects/r', change() {}, openCompare() {}, busy: '', data: { name: 'Script', stages: [{ id: 'script', name: 'script' }], versions: { stageId: 'script', current: n, list } } };
    return renderToString(h(StepProvider, { value: ctx }, h(Frame, { summary: '8 lines' }, 'Lines'))).replace(/<!-- -->/g, ''); };
  assert.doesNotMatch(show(1), /Version 1|Compare versions/);
  const two = show(2); assert.ok(two.indexOf('Script</h2>') < two.indexOf('>Version 2<') && two.indexOf('>Version 2<') < two.indexOf('Close Script'), 'between the title and the buttons'); assert.match(two, /Compare versions/); assert.doesNotMatch(two, /role="combobox"[^>]* disabled/);
  assert.match(show(2, 'running'), /role="combobox"[^>]* disabled/);
});
