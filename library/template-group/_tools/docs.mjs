#!/usr/bin/env node
// node library/template-group/_tools/docs.mjs
// Writes every README.md, index.json, INDEX.md, SKILL.md and the contact-*.jpg sheets from template.json + render.json. Fast, local.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const G = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const ROOT = path.resolve(G, '../..');
const J = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const SRC = { 'our-library': 'Our library', 'our-library-hyperframes': 'HyperFrames, already fitted to our reels', hyperframes: 'HyperFrames registry', vertical: 'HyperFrames, made vertical' };
const ORDER = Object.keys(SRC); const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim(); const cut = (s, n) => { s = cell(s); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };
const USE = {
  hook: 'the first 1-3 seconds, to state the promise or the tension', stat: 'one number the viewer must remember', chart: 'a comparison or change in numbers', caption: 'spoken words on screen, for the whole reel', transition: 'the cut between two scenes; use on a third of the cuts at most',
  'lower-third': 'naming a person, place or source over footage', map: 'a place, a route or numbers by region', code: 'showing code, a diff or a terminal', carousel: 'several images or products in one scene', 'logo-outro': 'the brand at the end or a tool being introduced',
  'mock-ui': 'a chat, message or notification re-enacted', 'social-overlay': 'a post, comment or follow prompt', diagram: 'steps or a decision path', 'product-ui': 'showing how an app or a page is used', background: 'the layer behind your own text or footage', camera: 'moving through a still image or a scene',
  'kinetic-text': 'one short line said big', '3d': 'one hero object', annotation: 'pointing at a detail on a page or picture', effect: 'a texture or look on top of another scene', reveal: 'bringing one element in', 'motion-element': 'a small move inside a bigger scene', cta: 'the last beat: comment, send or follow', browser: 'a web page or a link',
  list: 'a few items, one by one', screenshot: 'a real page with the key part marked', device: 'an app inside a phone', quote: 'somebody\'s words', 'before-after': 'old way against new way', comparison: 'two options side by side', steps: 'progress through a process', verdict: 'the conclusion', payoff: 'the moment the hook promised', utility: 'a plain base for other elements', table: 'a small table' };
const STYLE = {
  'our-library': (m) => `Designed in the \`${m.theme}\` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.`,
  vertical: () => 'Already laid out for 1080x1920. Match its background and accent to the scenes around it, and keep key text out of the top 220 px and bottom 420 px.',
  hyperframes: (m) => (m.aspect === '16:9' ? 'It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.' : 'Match its colours to the scenes around it; it carries its own look, so use it for a beat or two.') };
STYLE['our-library-hyperframes'] = STYLE['our-library'];
const RENDER = 'npx -y hyperframes@0.10.58 render -c design.html -o out.mp4';
const fillText = (m, dir) => {
  if (m.fill === 'compile') return `In a pipeline, use \`"template": "${m.compile_id}"\` with these settings as \`props\` in storyboard.json; \`steps/compile.mjs\` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.`;
  if (m.fill === 'edit') return 'Copy this folder to your project and change the words, colours and assets in design.html.';
  if (!m.component) return `Copy this folder to your project, then either edit design.html or pass settings when rendering: \`--variables '{"name": "value"}'\`.`;
  const h = fs.existsSync(path.join(dir, m.component)) ? fs.readFileSync(path.join(dir, m.component), 'utf8').replace(/<!--[\s\S]*?-->/g, '') : '';
  return /data-composition-id/.test(h) ? `\`${m.component}\` is the reusable part and design.html shows it in place. Mount it in your scene with \`data-composition-src="${m.component}"\` and set values in \`data-variable-values\`.` : `\`${m.component}\` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.`; };
const all = fs.readdirSync(G).filter((d) => fs.existsSync(path.join(G, d, 'template.json'))).map((d) => { const m = J(path.join(G, d, 'template.json')); return { ...m, dir: path.join(G, d), r: J(path.join(G, d, 'render.json')) }; })
  .sort((a, b) => ORDER.indexOf(a.source) - ORDER.indexOf(b.source) || a.id.localeCompare(b.id));
// A packed folder (the public copy) has poster.jpg, frames.jpg (the six key frames side by side) and preview.webp instead of frames/ and preview.gif.
const packed = (m) => !fs.existsSync(path.join(m.dir, 'frames/06.png')) && fs.existsSync(path.join(m.dir, 'poster.jpg'));
for (const m of all) { // poster: the busiest of frames 2-6
  if (m.r?.ok && !packed(m)) { const best = m.poster_fixed || [2, 3, 4, 5, 6].map((n) => [n, fs.statSync(path.join(m.dir, 'frames', `0${n}.png`)).size]).sort((a, b) => b[1] - a[1])[0][0]; if (best !== m.poster) { const f = path.join(m.dir, 'template.json'); fs.writeFileSync(f, JSON.stringify({ ...J(f), poster: best }, null, 1)); m.poster = best; } }
  const ps = m.params || []; const src = path.join(m.dir, 'frames/source');
  fs.writeFileSync(path.join(m.dir, 'README.md'), `# ${m.name}

![preview](${packed(m) ? 'preview.webp' : 'preview.gif'})

${m.description || ''}

- **Id:** \`${m.id}\` · **Category:** ${m.category} · **Shape:** ${m.aspect} (${m.width}x${m.height}) · **Length:** ${+(+m.duration).toFixed(2)} s
- **From:** ${SRC[m.source]} (${m.origin})

## When to use it

Use it for ${USE[m.category] || 'a supporting beat'}.${m.best_for?.length ? `\n\n${m.best_for.map((b) => `- ${b}`).join('\n')}` : ''}

## How to fill it

${fillText(m, m.dir)}

${ps.length ? `| Setting | Type | Default | Notes |\n| --- | --- | --- | --- |\n${ps.map((p) => `| \`${p.name}\` | ${p.type}${p.options ? `: ${cell(p.options.join(', '))}` : ''} | ${p.default === undefined ? '' : cut(typeof p.default === 'object' ? JSON.stringify(p.default) : p.default, 60)} | ${cut([p.description, p.max_chars && `max ${p.max_chars} characters`, p.max_items && `max ${p.max_items} items`].filter(Boolean).join('; '), 160)} |`).join('\n')}` : 'It has no named settings.'}

## Style

${STYLE[m.source](m)}${m.pattern ? `\n\nPattern learned: ${m.pattern.what} ${m.pattern.how}` : ''}${m.notes ? `\n\n${m.notes}` : ''}

## Files

- \`design.html\`: the scene. Render it from this folder with \`${RENDER}\`
- ${packed(m) ? '\`frames.jpg\`: six key frames, side by side' : '\`frames/01.png\` to \`06.png\`: key frames'}${m.r?.frames_at ? ` at ${m.r.frames_at.join(', ')} s` : ''}
- \`${packed(m) ? 'preview.webp' : 'preview.gif'}\`: looping preview${m.r?.gif_speed > 1 ? `, played at ${m.r.gif_speed}x` : ''}${fs.existsSync(src) ? '\n- `frames/source/`: private frames from the original reel. Keep them on this Mac: do not publish, upload or reuse them.' : ''}
`);
}
const shown = all.filter((m) => m.r?.ok);
const index = shown.map((m) => ({ id: m.id, path: m.id, name: m.name, source: m.source, category: m.category, description: cut(m.description, 320), best_for: m.best_for, aspect: m.aspect, width: m.width, height: m.height, duration: +(+m.duration).toFixed(2), tags: m.tags, fill: m.fill, ...(m.compile_id ? { compile_id: m.compile_id } : {}), ...(m.adapted_from ? { adapted_from: m.adapted_from } : {}),
  params: (m.params || []).map((p) => ({ name: p.name, type: p.type, ...(p.default !== undefined && JSON.stringify(p.default).length < 200 ? { default: p.default } : {}), ...(p.options ? { options: p.options } : {}), ...(p.max_chars ? { max_chars: p.max_chars } : {}), ...(p.max_items ? { max_items: p.max_items } : {}), ...(p.description ? { description: cut(p.description, 140) } : {}) })), preview: `${m.id}/${packed(m) ? 'preview.webp' : 'preview.gif'}`, poster: packed(m) ? `${m.id}/poster.jpg` : `${m.id}/frames/0${m.poster}.png` }));
const tally = (k) => Object.fromEntries(Object.entries(index.reduce((o, t) => ((o[t[k]] = (o[t[k]] || 0) + 1), o), {})).sort((a, b) => b[1] - a[1]));
fs.writeFileSync(path.join(G, 'index.json'), JSON.stringify({ version: 1, updated: new Date().toISOString().slice(0, 10), root: 'library/template-group', count: index.length, by_source: tally('source'), by_category: tally('category'), templates: index }, null, 1));
const cats = Object.keys(tally('category')); const sk = J(path.join(G, 'skipped.json'));
fs.writeFileSync(path.join(G, 'INDEX.md'), `# Template group

${index.length} scene templates, each in its own folder with its design, key frames and a looping preview.

| Source | Templates |
| --- | --- |
${Object.entries(tally('source')).map(([k, n]) => `| ${SRC[k]} | ${n} |`).join('\n')}

Jump to: ${cats.map((c) => `[${c}](#${c})`).join(' · ')}

${cats.map((c) => `## ${c}\n\n| Preview | Template | Shape | Length | What it shows |\n| --- | --- | --- | --- | --- |\n${index.filter((t) => t.category === c).map((t) => `| <a href="${t.preview}"><img src="${t.preview}" width="${t.aspect === '16:9' ? 200 : 110}" loading="lazy" alt="${cell(t.name).replace(/"/g, '')}"></a> | [${cell(t.name)}](${t.path}/README.md)<br>\`${t.id}\` | ${t.aspect} | ${t.duration} s | ${cut(t.description, 170)} |`).join('\n')}`).join('\n\n')}

## Left out

${sk?.count || 0} items are not in the group. Names and reasons are in [skipped.json](skipped.json).
`);
fs.writeFileSync(path.join(G, 'SKILL.md'), `---
name: template-group
description: "Pick and fill one of ${index.length} ready-made video scene templates (hooks, stats, captions, charts, mock UI, maps, transitions, lower thirds, vertical and landscape), each with its design HTML, key frames and a preview GIF. Use whenever a video needs a scene, a caption style, a transition or an overlay, before building one by hand."
---

# Template group

Folder: \`library/template-group\` in the Studio folder. Run the commands below from the Studio folder.

## 1. Find a template

1. Search \`index.json\`. It is large, so filter it instead of reading it whole:
   \`jq -r '.templates[] | select(.category=="stat" and .aspect=="9:16") | [.id, .name, .description] | @tsv' library/template-group/index.json\`
2. Categories: ${Object.entries(tally('category')).map(([k, n]) => `${k} (${n})`).join(', ')}.
3. Look at \`<id>/frames.jpg\` (six key frames side by side), or \`<id>/frames/01.png\` to \`06.png\` for a template you rendered here, for two or three candidates, then read \`<id>/README.md\` for the one you pick.

Choose in this order for a vertical reel: \`our-library\` (the house look), \`our-library-hyperframes\` and \`vertical\`. \`hyperframes\` items are mostly 16:9 or small moves to place inside a scene.

## 2. Fill it

The \`fill\` field says how:

- \`compile\`: put \`"template": "<compile_id>"\` and \`props\` in storyboard.json, and \`steps/compile.mjs\` builds the scene. Outside that pipeline, copy the folder and edit design.html.
- \`variables\`: pass the settings listed in \`params\`. The README says whether to use \`--variables\`, \`data-variable-values\` or to paste a snippet.
- \`edit\`: change the words, colours and assets in design.html.

Copy the folder into the project first. Never edit the originals here.

## 3. Rules

- One look per video: set every scene to the same background, accent and font.
- Do not use the same template twice in a row. Change category every 3-6 seconds.
- Vertical safe area: no key text in the top 220 px or the bottom 420 px.
- Stay within \`max_chars\` and \`max_items\`, and within the template's length.
- Replace all placeholder words, names and pictures.
- Templates that look like real apps (Instagram, ChatGPT, Slack) are for commentary and tutorials, never for faking a real person's message.

## 4. Render and check

From the copied folder:

\`\`\`bash
${RENDER}
\`\`\`

Look at a few frames of the result before you call it finished. A blank render gives no error.

## Keeping it up to date

\`\`\`bash
node library/template-group/_tools/render.mjs      # renders only what is new or failed
node library/template-group/_tools/docs.mjs        # rewrites READMEs, index.json, INDEX.md, this file and the contact sheets
\`\`\`
`);
// contact sheets: 48 per sheet, 8 across, labelled
for (const f of fs.readdirSync(G)) if (/^contact-\d+\.jpg$/.test(f)) fs.rmSync(path.join(G, f));
if (!process.argv.includes('--no-sheets') && !all.some(packed)) { const py = `
import json,sys,math
from PIL import Image,ImageDraw,ImageFont
G=sys.argv[1];T=json.load(open(G+'/index.json'))['templates'];CW,CH,L=300,300,44
try: F=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',17)
except Exception: F=ImageFont.load_default()
for s in range(math.ceil(len(T)/48)):
    B=T[s*48:s*48+48];rows=math.ceil(len(B)/8);im=Image.new('RGB',(8*CW+16,rows*(CH+L)+16),(24,26,38));d=ImageDraw.Draw(im)
    for i,t in enumerate(B):
        x=8+(i%8)*CW;y=8+(i//8)*(CH+L);p=Image.open(G+'/'+t['poster']).convert('RGB');p.thumbnail((CW-12,CH-8));im.paste(p,(x+(CW-p.width)//2,y+(CH-p.height)//2))
        n=t['id'];
        while d.textlength(n,font=F)>CW-14:n=n[:-2]
        d.text((x+(CW-d.textlength(n,font=F))/2,y+CH+8),n,font=F,fill=(235,236,245))
    im.save(f'{G}/contact-{s+1}.jpg',quality=82)
print(math.ceil(len(T)/48),'sheets')`; const r = spawnSync('python3', ['-c', py, G], { encoding: 'utf8' }); console.log(r.stdout || r.stderr.slice(-500)); }
console.log({ templates: index.length, not_rendered: all.filter((m) => !m.r?.ok).map((m) => m.id), by_source: tally('source'), by_category: tally('category') });
