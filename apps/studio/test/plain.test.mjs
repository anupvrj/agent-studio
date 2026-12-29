// What a user reads instead of an agent's own notes. No calls, no files. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
const { asText } = await import('../server/lib/stages.js');
const { brief, made, whyStopped, topicOf } = await import('../server/lib/projects/plain.js');
const { hookOptions, scenes } = await import('../server/lib/projects/texts.js');

test('a summary written as a list becomes lines, never words glued together', () => {
  assert.equal(asText(['now at 6.3).', 'What over-indexes: tests']), 'now at 6.3).\nWhat over-indexes: tests'); assert.equal(asText('One.'), 'One.'); assert.equal(asText(undefined), undefined); assert.equal(asText({ a: 'A.', b: ['B.'] }), 'A.\nB.');
});

test('a note for the page is at most two sentences, and has no file names, codes, scores or settings', () => {
  assert.equal(brief('The photos are real pictures of the founders. Nothing was bought. And there is a third sentence here.'), 'The photos are real pictures of the founders. Nothing was bought.');
  for (const x of ['Wrote 4 options in titles.md.', 'Preview mix measured -14.0 LUFS.', 'Hook the user scored 80.8 with the tool.', 'b02 ran long, so s02 is split.', 'Every line carries F01 or F02.', 'The palette is #F9F6EB on white.']) assert.equal(brief(x), null, x);
  assert.equal(brief(null), null); assert.ok(made('research').length > 20); assert.ok(made('something-else'));
});

test('a stopped step says why in plain words; codes and commands stay in the details', () => {
  const l = ['Claude Code exited with code 143', 'Agent reported: Wrote it. Missing outputs: shots.json', 'Claude Code exited with code 1. Not logged in · Please run /login', 'spawn ENOENT', 'API Error: 429 rate limit', 'An earlier stage did not finish.', 'read ECONNRESET', '', undefined];
  for (const e of l) { const w = whyStopped(e); assert.ok(w.length > 20 && !/\d{3}|\.json|\/login|ENOENT|ECONN|Claude Code|outputs/i.test(w), `${e}: ${w}`); }
  assert.match(whyStopped('x', { signedOut: true }), /sign in again/); assert.match(whyStopped(l[2]), /sign in/);
});

test('a project is named after its topic, with known names spelled right', () => {
  for (const [a, b] of [['Hey I want to design a new video on Chad GPT 6', 'ChatGPT 6'], ['make a 60 second reel explaining how UPI works in India', 'How UPI works in India'], ['Can you create an instagram reel about 5 resume mistakes, please', '5 resume mistakes'], ['Bees', 'Bees'], ['https://youtu.be/abc', ''], ['0:00 - 0:25] THE HOOK (Your Intro)', ''], ['', '']]) assert.equal(topicOf(a), b, a);
  assert.ok(topicOf(`A reel about ${'very '.repeat(30)}long things`).length <= 48);
});

test('openings and scenes are shown without the codes agents use', () => {
  const md = '## Hook options\n\n| # | Formula | Spoken hook |\n|---|---|---|\n| 1 | #22 Contrarian Flip | You do not need it. |\n';
  assert.equal(hookOptions(md)[0].kind, 'Contrarian Flip');
  const l = scenes([{ brief: 'Split out of s02 because b02 runs 6.2 s', vo: 'Who gets it? Not you.' }, { template: 'photo-hook' }, { title: 'The rope' }]); assert.deepEqual(l.map((x) => x.title), ['Who gets it?', 'Scene 2', 'The rope']);
});
