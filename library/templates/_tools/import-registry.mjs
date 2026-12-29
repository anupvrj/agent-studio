#!/usr/bin/env node
// node library/templates/_tools/import-registry.mjs [--fetch]
// Imports HyperFrames registry items that fit a 1080x1920 reel into library/templates as templates:
//   - blocks (own composition + timeline): template "hf-<name>" with block.html, mounted by steps/compile.mjs as a
//     sub-composition at the scene time, scaled into the Instagram safe area when it is not 9:16
//   - caption components with a word list: template "hf-<name>" with "caption_engine", mounted once over the whole reel
//     with the reel's words.json injected, re-sized from 1920x1080 to 1080x1920 and lifted above the bottom safe zone
// It writes library/templates/registry-import.json: what exists in the registry, what was imported, what was skipped and why.
// --fetch re-installs the items with `hyperframes add` into a cache folder first (needs the network).
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawnSync } from 'node:child_process';
import { nodeBin } from '../../../steps/lib/node.mjs';
const LIB = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ROOT = path.resolve(LIB, '..', '..');
const CACHE = path.join(LIB, '_registry-cache');
const CLI = path.join(ROOT, '.claude/skills/hyperframes/scripts/plugin-cli.mjs');
const env = { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1', PATH: `${nodeBin()}:${process.env.PATH}` };
const hf = (args, cwd) => spawnSync('node', [CLI, ...args], { cwd, env, encoding: 'utf8', maxBuffer: 64e6 });

// ---- what to import, and why the rest is skipped
const BLOCKS = {
  'instagram-follow': { category: 'social-overlay', best_for: ['follow prompt on the hook or the end', 'creator handle card'], patch: [[/bottom: 160px;/, 'bottom: 470px;']] },
  'tiktok-follow': { category: 'social-overlay', best_for: ['follow prompt', 'creator handle card'], patch: [[/bottom: 1\d\dpx;/, 'bottom: 470px;']] },
  'spotify-card': { category: 'social-overlay', best_for: ['naming the song or podcast', 'music credit'], patch: [[/bottom: 1\d\dpx;/, 'bottom: 470px;']] },
  'ai-chat-reveal': { category: 'mock-ui', best_for: ['showing a prompt and an AI answer', 'AI tool explainers'] },
  'chatgpt-exchange': { category: 'mock-ui', best_for: ['a ChatGPT conversation re-enacted', 'prompt tips'] },
  'claude-exchange': { category: 'mock-ui', best_for: ['a Claude conversation re-enacted', 'prompt tips'] },
  'message-thread-reveal': { category: 'mock-ui', best_for: ['a text message story', 'DM screenshots re-enacted'] },
  'notes-reveal': { category: 'mock-ui', best_for: ['a notes-app list typed out', 'a checklist or plan'] },
  'notification-cascade': { category: 'mock-ui', best_for: ['many notifications piling up', 'overwhelm / social proof'] },
  'share-sheet-carousel': { category: 'mock-ui', best_for: ['"send this to a friend" share prompt', 'carousel of slides'] },
  'slack-notification-ad': { category: 'mock-ui', best_for: ['a work message arriving', 'team / workplace stories'] },
  'ai-answer-rank': { category: 'mock-ui', best_for: ['AI search answer with a ranked list', 'brand visibility in AI'] },
  'week-in-merges': { category: 'chart', best_for: ['a ranked leaderboard / bar chart', 'weekly numbers'] },
  'flowchart-vertical': { category: 'diagram', best_for: ['a vertical flowchart of steps', 'a decision path'] },
};
const CAPTIONS = ['caption-highlight', 'caption-clip-wipe', 'caption-glitch-rgb', 'caption-kinetic-slam',
  'caption-matrix-decode', 'caption-neon-accent', 'caption-neon-glow', 'caption-particle-burst', 'caption-pill-karaoke', 'caption-weight-shift'];
const SKIP_REASON = {
  'heygen-avatar-promo-card': 'a HeyGen product ad with HeyGen avatar clips; not reusable for our reels',
  'caption-editorial-emphasis': 'layout is hand-built for its demo sentence (BLOCKS), so it cannot take our words',
  'caption-parallax-layers': 'layout is hand-built for its demo sentence (BLOCKS), so it cannot take our words',
  'caption-gradient-fill': 'rendered blank after the 1920x1080 to 1080x1920 conversion (snapshot test at 1.2 s and 2.2 s)',
  'caption-texture': 'rendered blank after the 1920x1080 to 1080x1920 conversion (its luminance mask does not resize)',
  'caption-emoji-pop': 'needs colour-emoji system fonts that a cloud render does not have (HyperFrames check fails)',
  'caption-camera-follow': 'its word list has no timings (it paces words itself), so it cannot follow our voice-over',
};

// ---- fetch
const catalog = JSON.parse(hf(['catalog', '--json']).stdout || '[]');
if (process.argv.includes('--fetch') || !fs.existsSync(path.join(CACHE, 'compositions'))) {
  fs.mkdirSync(CACHE, { recursive: true });
  fs.writeFileSync(path.join(CACHE, 'hyperframes.json'), JSON.stringify({ registry: 'https://raw.githubusercontent.com/heygen-com/hyperframes/main/registry', paths: { blocks: 'compositions', components: 'compositions/components', assets: 'assets' } }));
  const r = hf(['add', ...Object.keys(BLOCKS), ...CAPTIONS, '--no-clipboard', '--json', '--force'], CACHE);
  if (r.status) { console.error(r.stdout, r.stderr); process.exit(1); }
}
const meta = Object.fromEntries(catalog.map((c) => [c.name, c]));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unesc = (s) => String(s).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const imported = [];

// ---- blocks
for (const [name, cfg] of Object.entries(BLOCKS)) {
  const src = path.join(CACHE, 'compositions', `${name}.html`); if (!fs.existsSync(src)) { SKIP_REASON[name] = 'not installed (registry fetch failed)'; continue; }
  let html = fs.readFileSync(src, 'utf8');
  for (const [re, to] of cfg.patch || []) html = html.replace(re, to);
  const id = `hf-${name}`; const dir = path.join(LIB, id); fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
  const m = meta[name] || {}; const W = m.dimensions?.width || 1080; const H = m.dimensions?.height || 1920;
  // assets the block uses (root-relative "assets/..." paths)
  const used = [...new Set([...html.matchAll(/["'(]assets\/([^"')\s]+)/g)].map((x) => x[1]))];
  for (const a of used) { const f = path.join(CACHE, 'assets', a); if (fs.existsSync(f)) { fs.mkdirSync(path.dirname(path.join(dir, 'assets', a)), { recursive: true }); fs.copyFileSync(f, path.join(dir, 'assets', a)); } }
  // props: visible text of leaf elements outside <script>/<style>, named by id or first class
  const body = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/g, '');
  const props = {}; const replace = {}; const images = {}; const seen = new Set();
  for (const x of body.matchAll(/<(\w+)\b([^>]*)>([^<>]{2,160})<\/\1>/g)) {
    const text = unesc(x[3]).replace(/\s+/g, ' ').trim(); if (!text || seen.has(text) || /^[\d\s.:,%]*$/.test(text) && text.length < 2) continue;
    const idm = x[2].match(/\bid="([^"]+)"/); const cl = x[2].match(/\bclass="([^"]+)"/);
    let key = (idm?.[1] || cl?.[1].split(/\s+/).find((c) => c !== 'clip') || x[1]).replace(/[^\w]+/g, '_').replace(/^_|_$/g, '').toLowerCase();
    if (!key || /^(span|div|p|b|i)$/.test(key)) key = 'text';
    let k = key; let n = 2; while (props[k]) k = `${key}_${n++}`;
    if (Object.keys(props).length >= 14) break;
    seen.add(text); props[k] = { type: 'text', max_chars: Math.max(12, Math.ceil(text.length * 1.3)), default: text }; replace[k] = x[3];
  }
  for (const x of body.matchAll(/<img\b[^>]*src="(assets\/[^"]+)"/g)) { let k = `image${Object.keys(images).length ? Object.keys(images).length + 1 : ''}`; props[k] = { type: 'image', default: x[1] }; images[k] = x[1]; }
  props.replace = { type: 'object', default: {}, description: 'more text to swap anywhere in the block, including typed text inside its script: {"old text": "new text"}' };
  props.bg = { type: 'color', default: 'var(--c-bg)', description: 'scene background behind the block (overlays are transparent)' };
  props.bg_image = { type: 'image', default: '', description: 'optional full-frame photo behind the block' };
  fs.writeFileSync(path.join(dir, 'block.html'), html);
  fs.writeFileSync(path.join(dir, 'template.html'), `<!-- ${id}: background for the HyperFrames registry block "${name}" (mounted by the compiler as a sub-composition above it). -->
<div class="layer full" data-name="background"><div class="in" id="{{sid}}-bg" style="position:absolute;inset:0;background:{{bg}}">{{#bg_image}}<img src="{{bg_image}}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">{{/bg_image}}</div></div>
<script>
tl.fromTo("#{{sid}}-bg", {scale:1}, {scale:1.03, duration:D, ease:"none"}, T(0));
</script>
`);
  const dur = m.duration || 5;
  const fit = W === 1080 && H === 1920 ? 'full' : 'safe';
  const json = {
    id, name: `${m.title || name} (HyperFrames)`, category: cfg.category,
    description: `${m.description || ''}${fit === 'safe' ? ` Made for ${W}x${H}; scaled into the safe area of the 9:16 frame.` : ''} Text props swap the block's on-screen words; typed or scripted text changes through "replace".`,
    best_for: cfg.best_for, duration: { min: Math.min(2, dur), max: dur, default: Math.min(dur, Math.max(3, Math.round(dur * 0.6))) },
    key_moment: +(Math.min(dur, Math.max(3, dur * 0.6)) * 0.8).toFixed(2), theme: 'default',
    block: { src: 'block.html', composition_id: name, width: W, height: H, duration: dur, fit },
    props, replace, images,
    layers: ['background', `${name} (sub-composition: open compositions/<scene>-${name}.html to edit its layers)`],
    transitions: { in: ['hard-cut'], out: ['hard-cut'] },
    source: { run: 'hyperframes-registry', registry: 'hyperframes-registry', block: name, version: '0.10.56', license: 'HyperFrames registry (Apache-2.0)' },
  };
  if (/chatgpt|claude-exchange|slack|spotify|tiktok|instagram/.test(name)) json.notes = 'Recreates a real app\'s look. Fine for commentary and tutorials; do not use it to fake a real person\'s message or an endorsement.';
  fs.writeFileSync(path.join(dir, 'template.json'), JSON.stringify(json, null, 1));
  imported.push({ id, registry: name, type: 'block', size: `${W}x${H}`, fit });
}

// ---- caption engines
for (const name of CAPTIONS) {
  const src = path.join(CACHE, 'compositions', 'components', `${name}.html`); if (!fs.existsSync(src)) { SKIP_REASON[name] = 'not installed'; continue; }
  const html = fs.readFileSync(src, 'utf8'); const wv = (html.match(/var (WORDS|TRANSCRIPT|W) = \[/) || [])[1];
  if (!wv) { SKIP_REASON[name] = 'no word list to inject'; continue; }
  const id = `hf-${name}`; const dir = path.join(LIB, id); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'engine.html'), html);
  fs.writeFileSync(path.join(dir, 'template.html'), `<!-- ${id}: caption engine from the HyperFrames registry ("${name}"). The compiler mounts engine.html once over the reel with words.json injected. -->\n`);
  const m = meta[name] || {};
  fs.writeFileSync(path.join(dir, 'template.json'), JSON.stringify({
    id, name: `${m.title || name} captions (HyperFrames)`, category: 'caption',
    description: `${m.description || ''} Re-sized from 1920x1080 to the 9:16 frame and lifted above the bottom safe zone; it groups the words itself.`,
    best_for: (m.tags || []).filter((t) => !/caption|motion-primitive/.test(t)).slice(0, 4),
    tone: 'dark', preview_words: 'This is how the captions look on screen today', key_moment: 1.2,
    duration: { min: 1, max: 600, default: 30 }, theme: 'default',
    caption_engine: { src: 'engine.html', composition_id: name, words_var: wv, bottom: 470 },
    props: { bottom: { type: 'number', default: 470, description: 'px from the bottom of the frame to the caption line (>= 420)' } },
    layers: [`${name} (sub-composition)`],
    source: { run: 'hyperframes-registry', registry: 'hyperframes-registry', component: name, version: '0.10.56', license: 'HyperFrames registry (Apache-2.0)' },
  }, null, 1));
  imported.push({ id, registry: name, type: 'caption component' });
}

// ---- report
const fits = new Set([...Object.keys(BLOCKS), ...CAPTIONS]);
const reasonFor = (c) => {
  if (SKIP_REASON[c.name]) return SKIP_REASON[c.name];
  const t = c.tags || [];
  if (c.type === 'block') {
    if (t.includes('webgpu') || t.includes('webgpu-shader')) return 'WebGPU shader: renders only with a WebGPU-capable headless browser, and is a 16:9 showcase';
    if ((c.dimensions?.width || 0) > (c.dimensions?.height || 0)) return `${c.dimensions.width}x${c.dimensions.height} landscape layout (would need a redesign for 9:16)`;
    return 'not a reel scene';
  }
  if (t.includes('transition-primitive')) return 'UI micro-interaction or a scene transition written for 16:9 host code; our 5 transitions cover the reel cuts';
  if (t.includes('text-effects') || t.includes('typography')) return 'a snippet to wire into hand-written scenes; the scene-builder agent can use it for "custom" scenes';
  return 'a snippet to wire into hand-written scenes (no standalone timeline), so it is used through "custom" scenes';
};
const report = {
  updated: new Date().toISOString().slice(0, 10), registry_version: '0.10.56',
  registry: { total: catalog.length, blocks: catalog.filter((c) => c.type === 'block').length, components: catalog.filter((c) => c.type === 'component').length,
    blocks_9x16: catalog.filter((c) => c.type === 'block' && c.dimensions?.width === 1080 && c.dimensions?.height === 1920).length },
  imported, imported_count: imported.length,
  skipped: catalog.filter((c) => !fits.has(c.name) || SKIP_REASON[c.name]).map((c) => ({ name: c.name, type: c.type, reason: reasonFor(c) })),
};
fs.writeFileSync(path.join(LIB, 'registry-import.json'), JSON.stringify(report, null, 1));
console.log(`registry: ${report.registry.total} items (${report.registry.blocks} blocks, ${report.registry.components} components); imported ${imported.length}; skipped ${report.skipped.length}`);
