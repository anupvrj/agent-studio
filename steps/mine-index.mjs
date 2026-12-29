// Template miner, last step (tool step, no AI):
//   1. rebuilds library/mined/index.json from every library/mined/<slug>/template.json (tags: niche, format, hook type,
//      pace, mood, performance ratio)
//   2. rebuilds library/mined/missing-components.json: scenes no library template covers, deduplicated across all
//      mined reels, with counts
//   3. renders a preview for each mined template FROM OUR OWN library templates with their placeholder props (never
//      from the source frames): a 3-4 scene sample compiled with steps/compile.mjs in the mined palette, then a
//      HyperFrames snapshot of each scene, tiled into preview/sheet.png (+ preview/cover.png)
// Studio env: STAGE_DIR (copies index.json and missing-components.json there).
// CLI: node steps/mine-index.mjs [--no-preview] [--force] [slug...]
import fs from 'node:fs';
import { nodeBin } from './lib/node.mjs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.SUITE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MINED = path.join(ROOT, 'library', 'mined');
const LIB = path.join(ROOT, 'library', 'templates');
const argv = process.argv.slice(2);
const only = argv.filter((a) => !a.startsWith('--'));
const readJson = (p, d = null) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return d; } };
const write = (p, d) => fs.writeFileSync(p, typeof d === 'string' ? d : JSON.stringify(d, null, 1));
const log = (...a) => console.log(...a);

// HyperFrames needs Node >= 22.19: use the newest nvm Node if the current one is older.
const NODE = path.join(nodeBin(), 'node');
const env = { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1', BROWSER: 'none', HF_NO_BROWSER: '1', PATH: `${path.dirname(NODE)}:${process.env.PATH}` };
const CLI = path.join(ROOT, '.claude/skills/hyperframes/scripts/plugin-cli.mjs');

const libIndex = readJson(path.join(LIB, 'index.json'), { templates: [] });
const libById = Object.fromEntries(libIndex.templates.map((t) => [t.id, t]));
const slugs = fs.existsSync(MINED) ? fs.readdirSync(MINED).filter((d) => fs.existsSync(path.join(MINED, d, 'template.json'))).sort() : [];

// ---------------------------------------------------------------- previews from our own templates
function sampleScenes(t) {
  const picked = []; const used = new Set();
  for (const s of t.scenes || []) {
    const lib = s.template && libById[s.template];
    if (!lib || ['caption', 'transition', 'utility'].includes(lib.category) || used.has(s.template)) continue;
    used.add(s.template); picked.push({ scene: s, lib });
    if (picked.length === 4) break;
  }
  return picked;
}

function lookFor(t) {
  const role = (r) => (t.palette || []).find((p) => p.role === r)?.hex;
  const palette = {};
  if (role('bg')) { palette.canvas = role('bg'); palette.stage = role('bg'); }
  if (role('text')) palette.ink = role('text');
  if (role('accent')) { palette.accent = role('accent'); palette.accentOnDark = role('accent'); }
  if (role('highlight')) palette.favourite = role('highlight');
  return Object.keys(palette).length ? { palette } : {};
}

function renderPreview(slug, t) {
  const outDir = path.join(MINED, slug, 'preview');
  const sample = sampleScenes(t);
  if (!sample.length) return { ok: false, why: 'no scene maps to a library template' };
  const work = path.join(os.tmpdir(), 'mined-previews', slug); fs.rmSync(work, { recursive: true, force: true }); fs.mkdirSync(work, { recursive: true });
  let at = 0; const scenes = []; const shots = [];
  sample.forEach(({ lib }, i) => {
    const meta = readJson(path.join(LIB, lib.id, 'template.json'), {});
    const d = meta.duration?.default || lib.duration?.default || 3;
    scenes.push({ id: `s${String(i + 1).padStart(2, '0')}`, template: lib.id, start: +at.toFixed(3), end: +(at + d).toFixed(3), props: {} });
    shots.push(+(at + Math.min(d - 0.05, meta.key_moment ?? d * 0.7)).toFixed(3));
    at += d;
  });
  write(path.join(work, 'storyboard.json'), { scenes, duration: +at.toFixed(3) });
  write(path.join(work, 'look.json'), lookFor(t));
  write(path.join(work, 'words.json'), []);
  const proj = path.join(work, 'project');
  const c = spawnSync(NODE, [path.join(ROOT, 'steps/compile.mjs'), '--storyboard', path.join(work, 'storyboard.json'), '--words', path.join(work, 'words.json'),
    '--look', path.join(work, 'look.json'), '--out', proj, '--run', work, '--no-check'], { encoding: 'utf8', env: { ...env, STAGE_ARGS: JSON.stringify({ caption: 'none' }) } });
  if (c.status) return { ok: false, why: `compile failed: ${(c.stderr || c.stdout).trim().slice(-300)}` };
  const snap = path.join(work, 'snap');
  const s = spawnSync(NODE, [CLI, 'snapshot', '--at', shots.join(','), '--no-end', '-o', snap], { cwd: proj, encoding: 'utf8', env, timeout: 240000 });
  const pngs = fs.existsSync(snap) ? fs.readdirSync(snap).filter((f) => /\.png$/.test(f) && !/sheet|contact/i.test(f)).sort((a, b) => parseFloat(a.replace(/[^\d.]/g, '')) - parseFloat(b.replace(/[^\d.]/g, ''))) : [];
  if (!pngs.length) return { ok: false, why: `snapshot failed: ${(s.stderr || s.stdout || '').trim().slice(-300)}` };
  fs.rmSync(outDir, { recursive: true, force: true }); fs.mkdirSync(outDir, { recursive: true });
  const inputs = pngs.flatMap((f) => ['-i', path.join(snap, f)]);
  const n = pngs.length;
  const filter = `${pngs.map((_, i) => `[${i}:v]scale=270:-2[v${i}]`).join(';')};${pngs.map((_, i) => `[v${i}]`).join('')}hstack=inputs=${n}[row];[row]pad=iw+12:ih+12:6:6:white`;
  const ff = n === 1
    ? spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(snap, pngs[0]), '-vf', 'scale=270:-2', path.join(outDir, 'sheet.png')])
    : spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', filter, '-frames:v', '1', path.join(outDir, 'sheet.png')]);
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(snap, pngs[0]), '-vf', 'scale=540:-2', path.join(outDir, 'cover.png')]);
  pngs.forEach((f, i) => spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(snap, f), '-vf', 'scale=540:-2', path.join(outDir, `scene-${i + 1}.png`)]));
  write(path.join(outDir, 'preview.json'), { rendered: new Date().toISOString(), from: 'library/templates (placeholder props), never source frames', templates: sample.map((x) => x.lib.id), at: shots });
  return { ok: !ff.status && fs.existsSync(path.join(outDir, 'sheet.png')), templates: sample.map((x) => x.lib.id) };
}

// ---------------------------------------------------------------- index + missing components
const reels = []; const missing = {}; const report = [];
for (const slug of slugs) {
  const t = readJson(path.join(MINED, slug, 'template.json'));
  const meta = readJson(path.join(MINED, slug, 'meta.json'), {});
  if (!t) { report.push(`${slug}: template.json is not valid JSON`); continue; }
  const want = !argv.includes('--no-preview') && (!only.length || only.includes(slug)) && (argv.includes('--force') || !fs.existsSync(path.join(MINED, slug, 'preview', 'sheet.png')));
  if (want) {
    const t0 = Date.now(); const r = renderPreview(slug, t);
    report.push(`${slug}: preview ${r.ok ? `ok (${r.templates.join(', ')})` : `FAILED: ${r.why}`} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
  const perf = { ...(meta.performance || {}), ...(typeof t.performance === 'object' ? t.performance : {}) };
  const scenes = t.scenes || [];
  const mapped = scenes.filter((s) => s.template && libById[s.template]).length;
  const tags = t.tags || {};
  reels.push({
    slug, key: meta.key || null, name: t.name || slug,
    creator: { ...(meta.creator || {}), ...(t.creator || {}), url: t.creator?.url || meta.source_url || null },
    format: t.format, niche: t.niche || tags.niche, mood: t.mood || tags.mood, duration_s: t.duration_s || meta.duration,
    hook: { type: t.hook?.type || tags.hook_type, pattern: t.hook?.pattern },
    pace: tags.pace, pacing: t.pacing,
    tags: { niche: tags.niche || t.niche, format: tags.format || t.format, hook_type: tags.hook_type || t.hook?.type, pace: tags.pace, mood: tags.mood || t.mood,
      performance: perf.views_per_follower != null ? (perf.views_per_follower >= 3 ? 'outlier' : perf.views_per_follower >= 1 ? 'strong' : 'normal') : 'unknown' },
    performance: { views: perf.views ?? null, likes: perf.likes ?? null, comments: perf.comments ?? null, followers: perf.followers ?? null,
      ratio: perf.views_per_follower ?? null, engagement_per_view: perf.engagement_per_view ?? null },
    palette: (t.palette || []).map((p) => p.hex).slice(0, 5),
    scenes: scenes.length, mapped, missing: scenes.length - mapped,
    templates: [...new Set(scenes.map((s) => s.template).filter((x) => x && libById[x]))],
    preview: fs.existsSync(path.join(MINED, slug, 'preview', 'sheet.png')) ? `${slug}/preview/sheet.png` : null,
    cover: fs.existsSync(path.join(MINED, slug, 'preview', 'cover.png')) ? `${slug}/preview/cover.png` : null,
    skill: fs.existsSync(path.join(MINED, slug, 'SKILL.md')) ? `${slug}/SKILL.md` : null,
    mined_at: fs.statSync(path.join(MINED, slug, 'template.json')).mtime.toISOString().slice(0, 10),
  });
  for (const m of t.missing_components || []) {
    const id = String(m.id || m.description || 'unnamed').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const e = missing[id] ||= { id, category: m.category || null, count: 0, reels: [], descriptions: [] };
    e.count += Math.max(1, (m.scenes || []).length); if (!e.reels.includes(slug)) e.reels.push(slug);
    if (m.description && !e.descriptions.includes(m.description)) e.descriptions.push(m.description);
  }
}
const index = { version: 1, updated: new Date().toISOString(), count: reels.length, note: 'Derived specs only. Source reels and frames stay private under library/mined/<slug>/reference and are never shown in the product.', reels };
const miss = { updated: index.updated, count: Object.keys(missing).length, components: Object.values(missing).sort((a, b) => b.reels.length - a.reels.length || b.count - a.count) };
fs.mkdirSync(MINED, { recursive: true });
write(path.join(MINED, 'index.json'), index);
write(path.join(MINED, 'missing-components.json'), miss);
const STAGE = process.env.STAGE_DIR;
const summary = `${reels.length} mined template(s); ${reels.reduce((a, r) => a + r.mapped, 0)} scenes mapped to library templates, ${reels.reduce((a, r) => a + r.missing, 0)} not; ${miss.count} missing component(s).`;
if (STAGE) {
  fs.mkdirSync(STAGE, { recursive: true });
  write(path.join(STAGE, 'index.json'), index); write(path.join(STAGE, 'missing-components.json'), miss);
  write(path.join(STAGE, 'handoff.json'), { status: 'ok', summary, previews: report });
}
log(report.join('\n')); log(summary);
