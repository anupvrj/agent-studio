// node library/templates/_tools/build.mjs [ids...] [--no-preview]
// Renders each template's preview.png (compile.mjs --preview + HyperFrames snapshot at template.json key_moment)
// and rewrites library/templates/index.json from every template.json.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { nodeBin } from '../../../steps/lib/node.mjs';
const LIB = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const ROOT = path.resolve(LIB, '../..');
const args = process.argv.slice(2); const noPrev = args.includes('--no-preview');
const all = fs.readdirSync(LIB).filter((d) => !d.startsWith('_') && fs.existsSync(path.join(LIB, d, 'template.json')));
const ids = args.filter((a) => !a.startsWith('--')); const todo = ids.length ? ids : all;
const NODE = path.join(nodeBin(), 'node'); const env = { ...process.env, PATH: `${nodeBin()}:${process.env.PATH}` };
const CLI = path.join(ROOT, '.claude/skills/hyperframes/scripts/plugin-cli.mjs');
const report = [];
if (!noPrev) for (const id of todo) {
  const meta = JSON.parse(fs.readFileSync(path.join(LIB, id, 'template.json'), 'utf8'));
  const out = path.join('/tmp/template-previews', id); fs.rmSync(out, { recursive: true, force: true });
  const t0 = Date.now();
  const c = spawnSync(NODE, [path.join(ROOT, 'steps/compile.mjs'), '--preview', id, '--out', out, ...(args.includes('--check') ? [] : ['--no-check'])], { encoding: 'utf8', env });
  if (c.status) { report.push(`${id}: COMPILE FAILED ${(c.stderr || c.stdout).slice(-600)}`); continue; }
  const at = meta.key_moment ?? (meta.duration?.default || 3) * 0.7;
  const snapDir = path.join(out, 'snap');
  const s = spawnSync(NODE, [CLI, 'snapshot', '--at', String(at), '--no-end', '-o', snapDir], { cwd: out, encoding: 'utf8', env });
  const png = fs.existsSync(snapDir) && fs.readdirSync(snapDir).find((f) => f.endsWith('.png'));
  if (!png) { report.push(`${id}: SNAPSHOT FAILED ${(s.stderr || s.stdout).slice(-400)}`); continue; }
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(snapDir, png), '-vf', 'scale=540:-2', path.join(LIB, id, 'preview.png')]);
  const lint = fs.readFileSync(path.join(out, 'check.json'), 'utf8'); const errs = (lint.match(/"severity": "error"/g) || []).length;
  report.push(`${id}: preview at ${at}s ok (${((Date.now() - t0) / 1000).toFixed(1)} s${errs ? `, ${errs} lint errors` : ''})`);
}
const index = all.map((id) => { const m = JSON.parse(fs.readFileSync(path.join(LIB, id, 'template.json'), 'utf8'));
  return { id, name: m.name, category: m.category, description: m.description, best_for: m.best_for, duration: m.duration, theme: m.theme || 'default',
    props: Object.fromEntries(Object.entries(m.props || {}).map(([k, p]) => [k, { type: p.type, ...(p.max_chars ? { max_chars: p.max_chars } : {}), ...(p.max_items ? { max_items: p.max_items } : {}), ...(p.item ? { item: p.item } : {}), ...(p.options ? { options: p.options } : {}) }])),
    source: m.source?.run === 'hyperframes-registry' || m.source?.registry ? 'hyperframes-registry' : (m.source?.run || 'library'), preview: fs.existsSync(path.join(LIB, id, 'preview.png')) ? `${id}/preview.png` : null }; });
fs.writeFileSync(path.join(LIB, 'index.json'), JSON.stringify({ version: 1, updated: new Date().toISOString().slice(0, 10), count: index.length, templates: index }, null, 1));
console.log(report.join('\n')); console.log(`index.json: ${index.length} templates`);
// keep the graphify index in step (graphify itself is optional: `graphify update library/templates`)
await import('./graph-index.mjs');
