#!/usr/bin/env node
// node library/template-group/_tools/vertical.mjs [names...]
// Makes 1080x1920 versions (v-<name>) of landscape HyperFrames blocks listed in vertical.json.
//   mode "swap":  the frame itself becomes 1080x1920, so the block lays itself out again; "css" then moves or enlarges parts
//   mode "zoom":  the landscape scene is placed in a vertical frame at "scale", shifted by "x"/"y" px, over "bg"; "fade" blends its top and bottom edges into bg
import fs from 'node:fs'; import path from 'node:path';
const G = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const V = JSON.parse(fs.readFileSync(path.join(G, '_tools/vertical.json'), 'utf8')); const want = process.argv.slice(2);
for (const [name, c] of Object.entries(V)) { if (want.length && !want.includes(name)) continue;
  const src = path.join(G, `hf-${name}`); const id = `v-${name}`; const dir = path.join(G, id); fs.rmSync(dir, { recursive: true, force: true });
  fs.cpSync(src, dir, { recursive: true, filter: (f) => !/\/(frames|preview\.gif|render\.json|README\.md|REGISTRY-NOTES\.md)$/.test(f) });
  const file = c.file || 'design.html'; let h = fs.readFileSync(path.join(dir, file), 'utf8'); const m = JSON.parse(fs.readFileSync(path.join(src, 'template.json'), 'utf8'));
  for (const [a, b] of c.replace || []) { if (!h.includes(a)) console.log(`${id}: text not found: ${a.slice(0, 60)}`); h = h.split(a).join(b); }
  if (c.mode === 'zoom') { const s = c.scale || 1; fs.writeFileSync(path.join(dir, 'scene.html'), h);
    const cid = (h.replace(/<!--[\s\S]*?-->/g, '').match(/data-composition-id="([^"]+)"/) || [])[1];
    h = `<!doctype html><html><head><meta charset="utf-8"><title>${m.name}, vertical</title><script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script><style>
/* the landscape scene, enlarged and centred in a vertical frame: change scale and the two offsets to reframe it */
html,body{margin:0;width:1080px;height:1920px;overflow:hidden}#root{position:relative;width:1080px;height:1920px;overflow:hidden;background:${c.bg || '#0b0d12'}}
#frame{position:absolute;width:1920px;height:1080px;left:${540 - 960 + (c.x || 0)}px;top:${960 - 540 + (c.y || 0)}px;transform:scale(${s});transform-origin:50% 50%${c.fade ? ';-webkit-mask-image:linear-gradient(transparent,#000 16%,#000 84%,transparent)' : ''}}</style></head><body>
<div id="root" data-composition-id="${id}" data-start="0" data-duration="${m.duration}" data-width="1080" data-height="1920"><div id="frame"><div class="clip" style="position:absolute;inset:0" data-composition-id="${cid}" data-composition-src="scene.html" data-start="0" data-duration="${m.duration}" data-track-index="0" data-width="1920" data-height="1080"></div></div></div>
<script>window.__timelines=window.__timelines||{};window.__timelines["${id}"]=gsap.timeline({paused:true});</script></body></html>\n`; }
  else { h = h.replace(/\b(1920|1080|960|540)\b/g, (x) => ({ 1920: '1080', 1080: '1920', 960: '540', 540: '960' })[x]); if (c.css) h = h.replace(/<\/head>/i, `<style>/* vertical layout */\n${c.css}\n</style>\n</head>`); for (const [a, b] of c.after || []) { if (!h.includes(a)) console.log(`${id}: not found after swap: ${a.slice(0, 60)}`); h = h.split(a).join(b); } }
  fs.writeFileSync(path.join(dir, 'design.html'), h);
  fs.writeFileSync(path.join(dir, 'template.json'), JSON.stringify({ ...m, id, name: `${m.name} (vertical)`, source: 'vertical', aspect: '9:16', width: 1080, height: 1920, adapted_from: `hf-${name}`, origin: `made from hf-${name}`, poster: undefined, notes: c.mode === 'zoom' ? 'The landscape scene is enlarged and centred. Reframe it with the scale and offsets in design.html; its content is in scene.html.' : 'Laid out again for a vertical frame.' }, null, 1)); }
