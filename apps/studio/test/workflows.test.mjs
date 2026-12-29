// Saving a workflow: never over another one, and comments and unknown keys stay.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-flows-'))); process.env.SUITE_ROOT = root;
after(() => fs.rmSync(root, { recursive: true, force: true }));
const dir = path.join(root, 'pipelines'); fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(path.join(root, '.claude/agents'), { recursive: true });
for (const a of ['one', 'two']) fs.writeFileSync(path.join(root, `.claude/agents/${a}.md`), `---\nname: ${a}\ndescription: x\n---\n\nWork.\n`);
const text = `# My own note\nid: reel\nname: Reel\nowner: someone # not a Studio key\nstages:\n  # why this is first\n  - id: a\n    agent: one\n    note: keep me\n  - id: b\n    agent: two\n    needs: [a]\n`;
fs.writeFileSync(path.join(dir, 'reel.yaml'), text);
const flows = await import('../server/lib/pipelines.js'); const read = (id) => fs.readFileSync(path.join(dir, `${id}.yaml`), 'utf8');

test('a change keeps comments, unknown keys and the other steps', () => {
  const p = flows.getPipeline('reel'); const b = p.stages.find((s) => s.id === 'b'); b.instructions = 'Do it well.';
  flows.savePipeline(p, { previousId: 'reel' }); const t = read('reel');
  for (const x of ['# My own note', 'owner: someone # not a Studio key', '# why this is first', 'note: keep me', 'instructions: Do it well.']) assert.ok(t.includes(x), `${x}\n---\n${t}`);
  assert.equal(flows.getPipeline('reel').stages.length, 2);
});
test('steps can be moved, removed and added', () => {
  const p = flows.getPipeline('reel'); const [a, b] = p.stages; b.needs = []; a.needs = ['b'];
  flows.savePipeline({ ...p, stages: [b, a, { id: 'c', agent: 'one', needs: ['a'] }] }, { previousId: 'reel' }); assert.deepEqual(flows.getPipeline('reel').stages.map((s) => s.id), ['b', 'a', 'c']); assert.match(read('reel'), /note: keep me/);
  flows.savePipeline({ ...p, stages: [b] }, { previousId: 'reel' }); assert.deepEqual(flows.getPipeline('reel').stages.map((s) => s.id), ['b']);
});
test('a new or renamed workflow never writes over another', () => {
  const before = read('reel'); assert.throws(() => flows.savePipeline({ id: 'reel', name: 'New', stages: [{ id: 'a', agent: 'one' }] }), /already exists/);
  flows.savePipeline({ id: 'other', name: 'Other', stages: [{ id: 'a', agent: 'one' }] });
  assert.throws(() => flows.savePipeline({ ...flows.getPipeline('other'), id: 'reel' }, { previousId: 'other' }), /already exists/); assert.equal(read('reel'), before);
  flows.savePipeline({ ...flows.getPipeline('other'), id: 'third' }, { previousId: 'other' }); assert.ok(!fs.existsSync(path.join(dir, 'other.yaml'))); assert.equal(flows.getPipeline('third').name, 'Other');
});
