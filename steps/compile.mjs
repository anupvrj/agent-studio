// Compile tool step: storyboard.json + words.json + audio stems + look.json -> one editable HyperFrames project.
// No AI. For each scene, in this order:
//   template (not "custom")  -> fill library/templates/<id>/template.html with the scene's props and the theme
//   template "custom"        -> the scene HTML the custom stage wrote (<run>/<stage>/items/*/<scene id>.html)
//   source (an .html file)   -> the look stage's own scene HTML, wrapped in layers with a calm entrance
//   template "hf-*" block    -> a HyperFrames registry block, mounted as a sub-composition (compositions/<scene>-<block>.html)
//   anything else            -> exit 2, so the stage's agent (video-editor-agent) builds the edit instead
// Captions: a caption template renders one clip per phrase; an "hf-caption-*" engine is mounted once over the reel.
// Then karaoke captions from words.json (a caption template), VO / music / each SFX as separate audio clips,
// assets copied, hyperframes.json + README.md + handoff.json written, and HyperFrames lint + check run.
//
// Studio env: RUN_DIR, STAGE_DIR, SUITE_ROOT, INPUTS (json {"stage.output": path}), STAGE_ARGS (json):
//   caption: caption template id (default from look.json captions.template, else "caption-karaoke-bar")
//   theme: theme id in library/themes (default "default"; look.json theme / palette override it)
//   stillFallback: true = a scene whose source can't be compiled shows its storyboard frame PNG instead of exit 2
//   check: false = skip the HyperFrames check (lint always runs)
// Exit codes: 0 done; 2 = the fallback agent takes over (a scene it cannot build, or, in a pipeline, check errors to fix
// in the compiled project it leaves behind); 1 = broken input.
// CLI (tests, previews):
//   node steps/compile.mjs --storyboard sb.json --words words.json --mix mix_preview.wav --cues cues.json --look look.json --out DIR [--run RUN_DIR] [--still-fallback] [--no-check]
//   node steps/compile.mjs --preview TEMPLATE_ID --out DIR [--theme ID]       (one scene with default props)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.SUITE_ROOT || path.resolve(HERE, '..');
const LIB = path.join(ROOT, 'library', 'templates');
const THEMES = path.join(ROOT, 'library', 'themes');
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(`--${n}`);
const opt = (n) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined; };
const ARGS = JSON.parse(process.env.STAGE_ARGS || '{}');
const INPUTS = JSON.parse(process.env.INPUTS || '{}');
const OUT = path.resolve(opt('out') || process.env.STAGE_DIR || '.');
const RUN = path.resolve(opt('run') || process.env.RUN_DIR || path.dirname(OUT));
const t0 = Date.now();
const log = (...a) => console.log(...a);
const fallback = (why) => { console.error(why); process.exit(2); };
const fail = (why) => { console.error(why); process.exit(1); };
const readJson = (p, d = null) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return d; } };
const n3 = (x) => +(+x).toFixed(3);
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const find = (re) => Object.entries(INPUTS).find(([k, p]) => re.test(k) || re.test(p))?.[1];

// ---------------------------------------------------------------- mustache-like props
// {{name}} escaped, {{{name}}} raw, {{json name}} JSON, {{#list}}..{{/list}} (inside: {{.}}, {{field}}, {{@i}} 0-based,
// {{@n}} 1-based, {{@last}}), {{= expr}} (JS over i, n, count and the props), {{#flag}}..{{/flag}} if truthy, {{^name}}..{{/name}} if empty. Dotted names: {{a.b}}.
export function render(tpl, ctx) {
  const look = (name, stack) => {
    if (name === '.') return stack[0];
    for (const c of stack) {
      if (c && typeof c === 'object') {
        const v = name.split('.').reduce((o, k) => (o == null ? undefined : o[k]), c);
        if (v !== undefined) return v;
      }
    }
    return undefined;
  };
  const run = (src, stack) => {
    let out = ''; let i = 0;
    const re = /\{\{=([^}]*)\}\}|\{\{(\{?)\s*([#^/]?)\s*(json\s+)?([\w.@-]+|\.)\s*\}?\}\}/g;
    let m;
    while ((m = re.exec(src))) {
      out += src.slice(i, m.index); i = re.lastIndex;
      if (m[1] !== undefined) { // {{= expr}}: a JS expression over i (0-based), n (1-based), count, and the props
        const env = Object.assign({}, ...[...stack].reverse().filter((c) => c && typeof c === 'object' && !Array.isArray(c)));
        const vars = { ...env, i: env['@i'] ?? 0, n: env['@n'] ?? 1, count: env['@count'] ?? 1 };
        const names = Object.keys(vars).filter((k) => /^[A-Za-z_$][\w$]*$/.test(k));
        out += String(new Function(...names, `return (${m[1]});`)(...names.map((k) => vars[k])));
        continue;
      }
      const [, , raw, sect, json, name] = m;
      if (!raw && m[0].endsWith('}}}')) { re.lastIndex -= 1; i = re.lastIndex; } // {{x}}} = {{x}} then a brace
      if (sect === '#' || sect === '^') {
        // find the matching close, counting nested sections of the same name
        const open = new RegExp(`\\{\\{\\s*[#^]\\s*${name.replace(/[.@]/g, '\\$&')}\\s*\\}\\}`, 'g');
        const close = new RegExp(`\\{\\{\\s*/\\s*${name.replace(/[.@]/g, '\\$&')}\\s*\\}\\}`, 'g');
        let depth = 1; let pos = i; let end = -1; let endTag = 0;
        while (depth) {
          open.lastIndex = pos; close.lastIndex = pos;
          const o = open.exec(src); const c = close.exec(src);
          if (!c) throw new Error(`template: no {{/${name}}}`);
          if (o && o.index < c.index) { depth++; pos = o.index + o[0].length; } else { depth--; pos = c.index + c[0].length; if (!depth) { end = c.index; endTag = pos; } }
        }
        const inner = src.slice(i, end); i = endTag; re.lastIndex = endTag;
        const v = look(name, stack);
        const empty = v == null || v === false || v === '' || (Array.isArray(v) && !v.length);
        if (sect === '^') { if (empty) out += run(inner, stack); continue; }
        if (empty) continue;
        if (Array.isArray(v)) v.forEach((item, k) => { out += run(inner, [item, { '@i': k, '@n': k + 1, '@count': v.length, '@last': k === v.length - 1, '@first': k === 0 }, ...stack]); });
        else out += run(inner, typeof v === 'object' ? [v, ...stack] : stack);
        continue;
      }
      if (sect === '/') continue;
      const v = look(name, stack);
      out += json ? JSON.stringify(v ?? null) : raw ? String(v ?? '') : esc(v ?? '');
    }
    return out + src.slice(i);
  };
  return run(tpl, [ctx]);
}

// ---------------------------------------------------------------- CSS scoping
// Every selector of a scene's <style> is scoped to its clip (#sid ...), so templates from different kits never clash.
export function scopeCss(css, sid) {
  const out = []; let i = 0;
  const block = (from) => { let d = 0; for (let k = from; k < css.length; k++) { if (css[k] === '{') d++; else if (css[k] === '}') { d--; if (!d) return k; } } return css.length - 1; };
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  while (i < css.length) {
    const b = css.indexOf('{', i); if (b < 0) break;
    const sel = css.slice(i, b).trim(); const e = block(b); const body = css.slice(b + 1, e);
    if (/^@(font-face|keyframes|-webkit-keyframes|property|import)/.test(sel)) out.push(`${sel}{${body}}`);
    else if (/^@(media|supports)/.test(sel)) out.push(`${sel}{${scopeCss(body, sid)}}`);
    else if (sel) {
      const scoped = sel.split(',').map((s) => {
        s = s.trim(); if (!s) return s;
        if (s.startsWith(`#${sid}`)) return s;
        if (/^(:root|html|body|#root)$/.test(s)) return `#${sid}`;
        const m = s.match(/^(?:html|body|:root|#root)([.:[][^\s>+~]*)?(.*)$/);
        if (m && /^(html|body|:root|#root)/.test(s)) return `#${sid}${m[1] || ''}${m[2] || ''}`;
        if (s === '*') return `#${sid} *`;
        return `#${sid} ${s}`;
      }).join(',');
      out.push(`${scoped}{${body}}`);
    }
    i = e + 1;
  }
  return out.join('\n');
}

// ---------------------------------------------------------------- assets
const assets = new Map(); // abs file -> project path
function addAsset(abs, sub = 'lib') {
  if (assets.has(abs)) return assets.get(abs);
  let name = path.basename(abs).replace(/[^\w.-]+/g, '-'); let rel = `assets/${sub}/${name}`; let k = 1;
  const taken = new Set(assets.values());
  while (taken.has(rel)) { rel = `assets/${sub}/${path.parse(name).name}-${++k}${path.extname(name)}`; }
  fs.mkdirSync(path.join(OUT, 'assets', sub), { recursive: true });
  fs.copyFileSync(abs, path.join(OUT, rel));
  assets.set(abs, rel); return rel;
}
const resolveFile = (p, bases) => {
  if (!p || /^(data:|https?:|#|about:)/.test(p)) return null;
  const clean = decodeURIComponent(p.split(/[?#]/)[0]);
  if (path.isAbsolute(clean) && fs.existsSync(clean)) return clean;
  for (const b of bases) { const f = path.resolve(b, clean); if (fs.existsSync(f) && fs.statSync(f).isFile()) return f; }
  return null;
};
// rewrite src="..", href="..", url(..) to copied project assets
function rewriteUrls(text, bases, sub, missing) {
  const fix = (u) => {
    if (u.startsWith('assets/') && fs.existsSync(path.join(OUT, u))) return u;
    const f = resolveFile(u, bases);
    if (!f) { if (!/^(data:|https?:|#|about:)/.test(u) && u.trim()) missing.add(u); return u; }
    return addAsset(f, /\.(ttf|otf|woff2?)$/i.test(f) ? 'fonts' : sub);
  };
  return text
    .replace(/\b(src|href|poster)="([^"]+)"/g, (m, a, u) => (a === 'href' && !/\.(png|jpe?g|webp|gif|svg|mp4|mov|webm)$/i.test(u) ? m : `${a}="${fix(u)}"`))
    .replace(/url\((['"]?)([^'")]+)\1\)/g, (m, q, u) => `url(${q}${fix(u)}${q})`);
}

// ---------------------------------------------------------------- template library
const tplCache = {};
function loadTemplate(id) {
  if (tplCache[id]) return tplCache[id];
  const dir = path.join(LIB, id);
  if (!fs.existsSync(path.join(dir, 'template.html'))) return null;
  return (tplCache[id] = { id, dir, html: fs.readFileSync(path.join(dir, 'template.html'), 'utf8'), meta: readJson(path.join(dir, 'template.json'), {}) });
}
// split a scene fragment into its parts: <style>, markup, <script> (timeline body)
function parts(html) {
  const styles = []; const scripts = [];
  let body = html.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<style[^>]*>([\s\S]*?)<\/style>/g, (m, c) => { styles.push(c); return ''; })
    .replace(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g, (m, c) => { scripts.push(c); return ''; });
  body = body.replace(/<\/?(html|head|body|template)[^>]*>|<!doctype[^>]*>|<meta[^>]*>|<title>[\s\S]*?<\/title>/gi, '').trim();
  return { css: styles.join('\n'), body, js: scripts.join('\n') };
}
// props: template.json defaults, then the scene's props; image/video props resolve to copied assets
function propsFor(t, scene, bases) {
  const spec = t.meta.props || {}; const p = {};
  for (const [k, s] of Object.entries(spec)) p[k] = structuredClone(s.default ?? (s.type === 'list' ? [] : ''));
  Object.assign(p, structuredClone(scene.props || {}));
  const media = (v, sub) => { const f = resolveFile(v, bases); return f ? addAsset(f, sub) : v; };
  for (const [k, s] of Object.entries(spec)) {
    if (['image', 'video'].includes(s.type) && p[k]) p[k] = media(p[k], s.type === 'video' ? 'video' : 'img');
    if (s.type === 'list' && Array.isArray(p[k]) && s.item) {
      p[k] = p[k].map((it) => {
        if (typeof it === 'string' && ['image', 'video'].includes(s.item.type)) return media(it, 'img');
        if (typeof it !== 'object' || it === null) return it;
        const o = { ...it };
        for (const [f, ft] of Object.entries(s.item)) if (['image', 'video'].includes(ft?.type || ft) && o[f]) o[f] = media(o[f], 'img');
        return o;
      });
    }
    if (s.max_chars && typeof p[k] === 'string' && p[k].length > s.max_chars) warnings.push(`${scene.id}: prop "${k}" is ${p[k].length} chars, template ${t.id} allows ${s.max_chars}`);
  }
  return p;
}

// ---------------------------------------------------------------- source scenes (look-stage HTML)
// The look stage writes static scene pages (layers placed, no motion). Keep them as they are, give every top-level
// layer a plain wrapper and a calm entrance (rise + fade, staggered), and push the camera slowly.
function sourceScene(file, sid, missing) {
  const html = fs.readFileSync(file, 'utf8'); const base = path.dirname(file);
  let css = '';
  for (const m of html.matchAll(/<link[^>]+href="([^"]+\.css)"[^>]*>/g)) { const f = resolveFile(m[1], [base]); if (f) css += `${rewriteUrls(fs.readFileSync(f, 'utf8'), [path.dirname(f)], 'src', missing)}\n`; }
  const p = parts(html.replace(/<link[^>]*>/g, ''));
  css += rewriteUrls(p.css, [base], 'src', missing);
  const bodyCls = (html.match(/<body[^>]*class="?([\w\s-]+)"?/) || [])[1] || '';
  let body = rewriteUrls(p.body, [base], 'src', missing);
  // captions and caption shades come from the compiler's caption track instead
  body = body.replace(/<div[^>]*\bid="caption(-shade)?"[^>]*>[\s\S]*?<\/div>\s*(?=<div|$)/g, '');
  const ids = new Set();
  body = body.replace(/\bid="([\w-]+)"/g, (m, id) => { ids.add(id); return `id="${sid}-${id}"`; });
  // the page's own CSS addresses those ids: follow the rename (longest first so #a-b wins over #a)
  [...ids].sort((a, b) => b.length - a.length).forEach((id) => { css = css.replace(new RegExp(`#${id.replace(/-/g, '\\-')}(?![\\w-])`, 'g'), `#${sid}-${id}`); });
  // top-level elements: wrap each animated one in a full-frame plain layer
  const tops = []; let depth = 0; let start = -1;
  for (const m of body.matchAll(/<(\/?)(\w+)[^>]*?(\/?)>/g)) {
    if (/^(img|br|hr|input|meta|link|source)$/i.test(m[2]) || m[3]) { if (!depth) tops.push([m.index, m.index + m[0].length]); continue; }
    if (!m[1]) { if (!depth) start = m.index; depth++; } else { depth--; if (!depth) tops.push([start, m.index + m[0].length]); }
  }
  const anim = []; let out = ''; let last = 0;
  tops.forEach(([a, b], k) => {
    const el = body.slice(a, b); out += body.slice(last, a); last = b;
    const id = (el.match(/^<\w+[^>]*\bid="([\w-]+)"/) || [])[1];
    const cls = (el.match(/^<\w+[^>]*\bclass="([^"]*)"/) || [])[1] || '';
    const isBg = /\b(stagebg|wash|vig|bg|grid|shade)\b/.test(cls) || /(bg|wash|vig|shade|grid)/.test(id || '');
    if (!id || isBg) { out += el; return; }
    const name = id.replace(`${sid}-`, '');
    out += `<div class="layer" data-name="${name}" data-layout-allow-occlusion data-layout-allow-overlap style="left:0;top:0;width:1080px;height:1920px">${el}</div>`;
    anim.push(id);
  });
  out += body.slice(last);
  const js = anim.map((id, k) => `tl.fromTo("#${id}", {opacity:0, y:60}, {opacity:1, y:0, duration:0.45, ease:"expo.out", immediateRender:true}, T(${n3(0.05 + k * 0.08)}));`).join('\n');
  return { css: scopeCss(css, sid), body: `<div class="layer full" data-name="camera"><div class="cam" id="${sid}-cam">${out}</div></div>`, js: `${js}\ntl.fromTo("#${sid}-cam", {scale:1}, {scale:1.04, duration:D, ease:"none"}, T(0));`, cls: bodyCls.trim() };
}

// ---------------------------------------------------------------- theme
function themeVars(look, themeId) {
  const base = readJson(path.join(THEMES, `${themeId || 'default'}.json`)) || readJson(path.join(THEMES, 'default.json'), { vars: {} });
  const vars = { ...(base.vars || {}) };
  if (look?.theme?.vars) Object.assign(vars, look.theme.vars);
  else if (look?.palette) { // map a look.json palette onto the theme variables
    const hex = (k) => look.palette[k]?.hex || (typeof look.palette[k] === 'string' ? look.palette[k] : undefined);
    const map = { '--c-bg': 'canvas', '--c-card': 'card', '--c-ink': 'ink', '--c-accent': 'accent', '--c-accent-dark': 'accentOnDark', '--c-dark': 'stage', '--c-good': 'right', '--c-bad': 'wrong', '--c-mark': 'favourite' };
    for (const [v, k] of Object.entries(map)) if (hex(k)) vars[v] = hex(k);
    const f = look.fonts || {};
    if (f.headline?.family) vars['--font-head'] = `"${f.headline.family}"`;
    if (f.key?.family) vars['--font-serif'] = `"${f.key.family}"`;
  }
  return { id: base.id || themeId || 'default', vars, fonts: base.fonts || [] };
}

// ---------------------------------------------------------------- captions
function chunkWords(words, maxWords = 4, maxChars = 22) {
  const chunks = []; let cur = [];
  const flush = () => { if (cur.length) chunks.push(cur); cur = []; };
  words.forEach((w, i) => {
    const text = String(w.w ?? w.word ?? w.text ?? '').trim(); if (!text) return;
    const len = cur.reduce((a, x) => a + x.w.length + 1, 0) + text.length;
    if (cur.length && (cur.length >= maxWords || len > maxChars || w.start - cur.at(-1).end > 0.35 || (w.beat && cur[0].beat && w.beat !== cur[0].beat))) flush();
    cur.push({ w: text, start: +w.start, end: +w.end, beat: w.beat });
    if (/[.!?,;:]$/.test(text)) flush();
  });
  flush();
  return chunks;
}

// ---------------------------------------------------------------- HyperFrames CLI
function hfNode() {
  const nvm = path.join(process.env.HOME || '', '.nvm', 'versions', 'node');
  const ok = (v) => { const [a, b] = v.replace(/^v/, '').split('.').map(Number); return a > 22 || (a === 22 && b >= 19); };
  if (ok(process.version)) return process.execPath;
  try {
    const vs = fs.readdirSync(nvm).filter(ok).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    if (vs[0]) return path.join(nvm, vs[0], 'bin', 'node');
  } catch { /* no nvm */ }
  return null;
}
function hf(args, cwd, timeout = 240000) {
  const node = hfNode(); if (!node) return { status: -1, out: 'No Node 22.19+ found for HyperFrames' };
  const cli = path.join(ROOT, '.claude', 'skills', 'hyperframes', 'scripts', 'plugin-cli.mjs');
  const r = spawnSync(node, [cli, ...args], { cwd, encoding: 'utf8', timeout, env: { ...process.env, PATH: `${path.dirname(node)}:${process.env.PATH}`, HYPERFRAMES_NO_TELEMETRY: '1', DO_NOT_TRACK: '1' } });
  return { status: r.status, out: `${r.stdout || ''}${r.stderr || ''}` };
}

// ---------------------------------------------------------------- main
const warnings = [];
// ---- HyperFrames registry blocks and caption engines (library/templates/hf-*): mounted as sub-compositions
function blockMount(t, props, sid, start, dur, z, bases, missing) {
  const B = t.meta.block; let h = fs.readFileSync(path.join(t.dir, B.src), 'utf8');
  for (const [k, orig] of Object.entries(t.meta.replace || {})) {
    const v = props[k]; if (v != null && String(v) !== orig) h = h.split(orig).join(esc(v));
  }
  for (const [o, nv] of Object.entries(props.replace || {})) h = h.split(o).join(String(nv));
  for (const [k, orig] of Object.entries(t.meta.images || {})) {
    if (props[k] && props[k] !== orig) h = h.split(orig).join(props[k]); // propsFor already copied it into the project
  }
  h = h.replace(/(["'(])assets\/([^"')\s]+)/g, (m, q, a) => { const f = path.join(t.dir, 'assets', a); return fs.existsSync(f) ? q + addAsset(f, `hf-${B.composition_id}`) : m; });
  const cid = `${B.composition_id}-${sid}`; h = h.split(`"${B.composition_id}"`).join(`"${cid}"`);
  fs.mkdirSync(path.join(OUT, 'compositions'), { recursive: true });
  const file = `compositions/${sid}-${B.composition_id}.html`; fs.writeFileSync(path.join(OUT, file), h);
  const W = B.width, H = B.height; let style = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;z-index:${z}`;
  if (B.fit !== 'full') { // scale into the Instagram safe area (y 220..1500)
    const k = Math.min(1080 / W, 1280 / H); const L = Math.round((1080 - W * k) / 2); const T = Math.round(220 + (1280 - H * k) / 2);
    style = `position:absolute;left:${L}px;top:${T}px;width:${W}px;height:${H}px;transform:scale(${k.toFixed(4)});transform-origin:0 0;z-index:${z}`;
  }
  const d = n3(Math.min(dur, B.duration || dur));
  if (d < dur) warnings.push(`${sid}: block ${B.composition_id} lasts ${B.duration}s; the scene holds its background for the rest`);
  return `<div class="layer" data-name="${sid} block ${B.composition_id}" data-composition-id="${cid}" data-composition-src="${file}" data-start="${start}" data-duration="${d}" data-track-index="2" data-width="${W}" data-height="${H}" style="${style}"></div>`;
}
function captionEngine(ct, props, words, END) {
  const E = ct.meta.caption_engine; let h = fs.readFileSync(path.join(ct.dir, E.src), 'utf8');
  const list = JSON.stringify(words.map((w) => ({ text: w.w, start: n3(w.start), end: n3(w.end) })));
  const re = new RegExp(`var ${E.words_var} = \\[[\\s\\S]*?\\n\\s*\\];`);
  if (!re.test(h)) fallback(`Caption engine ${ct.id}: no ${E.words_var} list found`);
  h = h.replace(re, `var ${E.words_var} = ${list};`);
  h = h.replace(/width=1920, height=1080/g, 'width=1080, height=1920').replace(/width: 1920px/g, 'width: 1080px').replace(/height: 1080px/g, 'height: 1920px')
    .replace(/data-width="1920"/g, 'data-width="1080"').replace(/data-height="1080"/g, 'data-height="1920"')
    .replace(/var (SAFE_WIDTH|MAX_WIDTH|BEHIND_WIDTH|FRONT_WIDTH) = \d+/g, 'var $1 = 940').replace(/padding: 0 100px/g, 'padding: 0 60px')
    .replace(/(\.[\w-]*(?:group|line|row|container|caption|wrap)[\w-]*\s*\{[^}]*?)bottom: \d+px/g, `$1bottom: ${props.bottom ?? E.bottom ?? 470}px`)
    .replace(/data-duration="[\d.]+"/, `data-duration="${n3(END)}"`).replace(/var DURATION = [\d.]+/, `var DURATION = ${n3(END)}`);
  const cid = `${E.composition_id}-reel`; h = h.split(`"${E.composition_id}"`).join(`"${cid}"`);
  fs.mkdirSync(path.join(OUT, 'compositions'), { recursive: true });
  const file = `compositions/captions-${E.composition_id}.html`; fs.writeFileSync(path.join(OUT, file), h);
  return `<div class="layer" data-name="captions (${E.composition_id})" data-composition-id="${cid}" data-composition-src="${file}" data-start="0" data-duration="${n3(END)}" data-track-index="10" data-width="1080" data-height="1920" style="position:absolute;left:0;top:0;width:1080px;height:1920px"></div>\n`;
}

function main() {
  fs.mkdirSync(OUT, { recursive: true });
  let sb; let words = []; let look = null; let cues = []; let mixFile; let stems;
  const preview = opt('preview');
  if (preview) {
    const t = loadTemplate(preview); if (!t) fail(`No template ${preview}`);
    const d = t.meta.duration?.default || 3;
    const kind = t.meta.category;
    if (kind === 'caption') {
      sb = { scenes: [{ id: 's01', template: 'bg-plain', start: 0, end: d, props: { text: '', tone: t.meta.tone === 'dark' ? 'dark' : 'light' }, caption_tone: t.meta.tone }], duration: d };
      words = (t.meta.preview_words || 'This is how the captions look on screen').split(' ').map((w, i) => ({ w, start: 0.2 + i * 0.28, end: 0.2 + i * 0.28 + 0.24 }));
    } else if (kind === 'transition') {
      sb = { scenes: [{ id: 's01', template: 'bg-plain', start: 0, end: 1.5, props: { text: 'Scene A' }, transition_out: preview }, { id: 's02', template: 'bg-plain', start: 1.5, end: 3, props: { text: 'Scene B', tone: 'dark' }, transition_in: preview }], duration: 3 };
    } else sb = { scenes: [{ id: 's01', template: preview, start: 0, end: d, props: {} }], duration: d };
    look = { theme: { vars: readJson(path.join(THEMES, `${opt('theme') || t.meta.theme || 'default'}.json`), {}).vars } };
    ARGS.caption = kind === 'caption' ? preview : 'none';
    ARGS.check = !flag('no-check');
  } else {
    const sbFile = opt('storyboard') || INPUTS['retime.storyboard'] || find(/storyboard\.json$/);
    if (!sbFile || !fs.existsSync(sbFile)) fallback('No storyboard.json among the inputs');
    sb = readJson(sbFile); if (!sb?.scenes?.length) fallback('storyboard.json has no scenes');
    words = readJson(opt('words') || INPUTS['voice.words'] || find(/words\.json$/), []);
    look = readJson(opt('look') || INPUTS['look.spec'] || find(/look\.json$/), null);
    cues = readJson(opt('cues') || INPUTS['sound.cues'] || find(/cues\.json$/), []) || [];
    mixFile = opt('mix') || INPUTS['mix.mix'] || find(/mix_preview\.wav$/);
    stems = mixFile ? path.join(path.dirname(mixFile), 'stems') : null;
    if (flag('still-fallback')) ARGS.stillFallback = true;
    if (flag('no-check')) ARGS.check = false;
  }
  const W = sb.canvas?.w || 1080; const H = sb.canvas?.h || 1920;
  const theme = themeVars(look, ARGS.theme || (typeof look?.theme === 'string' ? look.theme : look?.theme?.id));
  const scenes = sb.scenes.map((s) => ({ ...s }));
  scenes.forEach((s, i) => { s.start = n3(s.start ?? 0); s.end = n3(s.end ?? scenes[i + 1]?.start ?? s.start + 3); });
  const END = n3(sb.duration || Math.max(...scenes.map((s) => s.end)));
  const missing = new Set();
  const sceneHtml = []; const sceneCss = []; const sceneJs = []; const used = []; const plan = [];
  const lookDir = INPUTS['look.spec'] ? path.dirname(INPUTS['look.spec']) : null;
  scenes.forEach((s, i) => {
    const sid = String(s.id || `s${String(i + 1).padStart(2, '0')}`).replace(/[^\w-]/g, '-'); const dur = n3(s.end - s.start);
    let frag = null; let how; let cls = ''; let tplId = s.template;
    const bases = [RUN, ROOT, lookDir].filter(Boolean);
    const t = tplId && tplId !== 'custom' ? loadTemplate(tplId) : null;
    if (t) {
      const props = propsFor(t, s, [t.dir, ...bases]);
      const ctx = { ...props, sid, start: s.start, duration: dur, template: t.id, scene: s };
      const p = parts(rewriteUrls(render(t.html, ctx), [t.dir, ...bases], 'img', missing));
      // a timed <video class="clip"> may not sit inside the scene clip: lift it out to sit right under the scene
      const lifted = []; const body = p.body.replace(/<video\b[^>]*\bclass="clip"[^>]*>(?:\s*<\/video>)?/g, (v) => { lifted.push(v.replace(/data-track-index="\d+"/, 'data-track-index="0"').replace(/style="/, `style="z-index:${i + 1};`)); return ''; });
      if (t.meta.block) lifted.push(`__AFTER__${blockMount(t, props, sid, s.start, dur, i + 1, bases, missing)}`);
      frag = { css: scopeCss(p.css, sid), body, js: p.js, lifted }; how = `template ${t.id}`; cls = `tpl-${t.id} ${render(t.meta.clip_class || '', ctx)}`.trim(); used.push(t.id);
    } else if (tplId === 'custom' || s.custom_html) {
      const f = s.custom_html ? resolveFile(s.custom_html, bases) : findCustom(sid);
      if (!f) fallback(`Scene ${sid} is "custom" but no scene HTML was found (expected <run>/<stage>/items/*/${sid}.html)`);
      const p = parts(rewriteUrls(fs.readFileSync(f, 'utf8'), [path.dirname(f), ...bases], 'custom', missing));
      frag = { css: scopeCss(p.css, sid), body: p.body, js: p.js }; how = `custom ${path.relative(RUN, f)}`; cls = 'tpl-custom';
    } else if (tplId && !t) {
      fallback(`Scene ${sid}: template "${tplId}" is not in library/templates`);
    }
    if (!frag && s.source) {
      const src = String(s.source).split(' ')[0];
      const f = resolveFile(src, bases);
      if (f && /\.html?$/.test(f)) { frag = sourceScene(f, sid, missing); cls = frag.cls; how = `source ${src}`; }
      else if (ARGS.stillFallback) {
        const dirs = [path.join(path.dirname(INPUTS['retime.storyboard'] || opt('storyboard') || ''), 'frames'), `${RUN}/10-retime/frames`, `${RUN}/08-storyboard/frames`];
        const fdir = dirs.find((d) => fs.existsSync(d) && fs.readdirSync(d).some((f) => new RegExp(`^${sid}(-\\d+)?\\.png$`).test(f)));
        if (!fdir) fallback(`Scene ${sid}: source "${s.source}" is not an HTML file and there is no storyboard frame`);
        const stills = fs.readdirSync(fdir).filter((f) => new RegExp(`^${sid}(-\\d+)?\\.png$`).test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
        const seg = dur / stills.length;
        frag = { css: '', body: stills.map((f, k) => `<div class="layer full" data-name="still ${k + 1}"><img class="in" id="${sid}-still-${k + 1}" src="${addAsset(path.join(fdir, f), 'stills')}" style="width:100%;height:100%;object-fit:cover${k ? ';opacity:0' : ''}"></div>`).join('\n'),
          js: stills.map((f, k) => `${k ? `tl.set("#${sid}-still-${k + 1}", {opacity:1}, T(${n3(k * seg)}));\n` : ''}tl.fromTo("#${sid}-still-${k + 1}", {scale:1}, {scale:1.05, duration:${n3(seg)}, ease:"none"}, T(${n3(k * seg)}));`).join('\n') };
        how = `stills ${path.relative(RUN, fdir)}/${sid}*.png (${stills.length})`;
        warnings.push(`${sid}: source "${s.source}" is not compilable HTML; showed its ${stills.length} storyboard frame(s)`);
      } else fallback(`Scene ${sid}: source "${s.source}" is not an HTML file the compiler can use`);
    }
    if (!frag) fallback(`Scene ${sid} has no template and no source`);
    // transitions wrap the scene in an fx layer
    const tin = transitionJs(s.transition_in, 'in', sid, dur); const tout = transitionJs(s.transition_out, 'out', sid, dur);
    sceneCss.push(frag.css);
    sceneHtml.push(`<!-- ${sid} | ${how} | ${esc(s.beat || '')} -->\n${(frag.lifted || []).filter((x) => !x.startsWith('__AFTER__')).map((x) => x + '\n').join('')}<div id="${sid}" class="clip shot ${cls}" data-name="${sid} ${esc(tplId || 'source')}" data-track-kind="graphics" data-start="${s.start}" data-duration="${dur}" data-track-index="1" data-layout-allow-overflow data-layout-allow-overlap style="z-index:${i + 1}">\n<div class="layer full" data-name="transition"><div class="fx" id="${sid}-fx">\n${frag.body}\n</div></div>\n</div>${(frag.lifted || []).filter((x) => x.startsWith('__AFTER__')).map((x) => '\n' + x.slice(9)).join('')}`);
    sceneJs.push(`// ${sid} | ${how}\n{ const S = ${s.start}, D = ${dur}, T = (t) => +(S + t).toFixed(3);\n${frag.js}\n${tin}${tout}}`);
    plan.push({ id: sid, start: s.start, end: s.end, how });
  });

  // ---- captions
  let capHtml = ''; let capJs = ''; let capCss = ''; let nCap = 0;
  const capId = ARGS.caption || look?.captions?.template || sb.caption_template || 'caption-karaoke-bar';
  if (capId !== 'none' && words.length) {
    const ct = loadTemplate(capId); if (!ct) fallback(`Caption template "${capId}" is not in library/templates`);
    if (ct.meta.caption_engine) {
      capHtml = captionEngine(ct, propsFor(ct, { props: look?.captions?.props || sb.caption_props || {} }, [ct.dir]), words, END); nCap = 1;
    } else {
    const quiet = scenes.filter((s) => s.caption === false || s.caption === 'none' || s.no_caption);
    const chunks = chunkWords(words, ct.meta.max_words || 4, ct.meta.max_chars || 22)
      .filter((c) => !quiet.some((s) => c[0].start >= s.start - 0.05 && c[0].start < s.end));
    const props = propsFor(ct, { props: look?.captions?.props || sb.caption_props || {} }, [ct.dir]);
    chunks.forEach((c, k) => {
      const cid = `cap-${String(++nCap).padStart(3, '0')}`;
      const a = n3(c[0].start); const z = n3(Math.min(END, chunks[k + 1] ? chunks[k + 1][0].start : c.at(-1).end + 0.6));
      if (z - a < 0.05) return;
      // key word: the longest word of the chunk (4+ letters), or the scene's caption_keys
      const sc = scenes.find((s) => a >= s.start && a < s.end) || {};
      const keys = (sc.caption_keys || []).map((x) => x.toLowerCase());
      const norm = (w) => w.toLowerCase().replace(/[^\w']/g, '');
      let key = c.findIndex((w) => keys.includes(norm(w.w)));
      if (key < 0) { const L = c.map((w) => norm(w.w).length); const mx = Math.max(...L); key = mx >= 4 ? L.indexOf(mx) : -1; }
      const ws = c.map((w, j) => ({ ...w, j: j + 1, key: j === key, at: n3(Math.max(a, w.start)) }));
      const ctx = { ...props, cid, start: a, end: z, duration: n3(z - a), words: ws, text: c.map((w) => w.w).join(' '), tone: sc.caption_tone || ct.meta.tone || 'light' };
      const p = parts(render(ct.html, ctx));
      if (!capCss) capCss = rewriteUrls(p.css, [ct.dir], 'img', missing);
      capHtml += `<div id="${cid}" class="clip cap ${esc(ctx.tone)}" data-name="caption: ${esc(ctx.text)}" data-start="${a}" data-duration="${n3(z - a)}" data-track-index="10">${p.body}</div>\n`;
      capJs += `{ const C = "${cid}", S = ${a}, E = ${z}, W = ${JSON.stringify(ws.map((w) => ({ j: w.j, at: w.at, end: w.end, key: w.key })))};\n${p.js}\n}\n`;
    });
    }
  }

  // ---- audio
  const audio = [];
  const aud = (id, name, file, start, dur, lane, vol = 1) => { const rel = addAsset(file, 'audio'); audio.push(`<audio id="${id}" class="clip" data-name="${esc(name)}" src="${rel}" data-start="${n3(start)}"${dur ? ` data-duration="${n3(dur)}"` : ''} data-track-index="${lane}" data-volume="${vol}"></audio>`); };
  if (stems && fs.existsSync(stems)) {
    const st = fs.readdirSync(stems);
    const vo = st.find((f) => /^vo.*\.(wav|mp3)$/.test(f)); const mu = st.find((f) => /^music.*\.(wav|mp3)$/.test(f));
    if (vo) aud('vo', 'Voice-over', path.join(stems, vo), 0, END, 20);
    if (mu) aud('music', 'Music bed (ducked)', path.join(stems, mu), 0, END, 21);
    let laneEnd = [0, 0];
    if (cues.length) {
      cues.forEach((c, i) => {
        const f = resolveFile(c.file, [ROOT, RUN, path.dirname(mixFile)]); if (!f) { warnings.push(`SFX ${c.file} not found`); return; }
        const secs = wavSeconds(f) || 0.8; const lane = c.t >= laneEnd[0] ? 0 : 1; laneEnd[lane] = c.t + secs;
        aud(`sfx-${String(i + 1).padStart(2, '0')}-${String(c.sound || 'sfx').replace(/[^\w-]/g, '')}`, `SFX ${c.sound || ''}: ${c.reason || ''}`, f, c.t, Math.min(secs, END - c.t), 22 + lane, (10 ** (((c.gain_db ?? -20) + 6.7) / 20)).toFixed(3));
      });
    } else { const sfx = st.find((f) => /^sfx.*\.(wav|mp3)$/.test(f)); if (sfx) aud('sfx', 'Sound effects (one stem)', path.join(stems, sfx), 0, END, 22); }
    if (!vo) warnings.push('No vo stem in the mix stems folder');
  } else if (mixFile && fs.existsSync(mixFile)) aud('mix', 'Full mix (no stems found)', mixFile, 0, END, 20);
  else if (!preview) warnings.push('No audio: the mix stage left no stems or mix_preview.wav');

  // ---- assemble
  fs.copyFileSync(path.join(LIB, '_shared', 'gsap.min.js'), path.join(OUT, 'gsap.min.js'));
  const fontCss = rewriteUrls(fs.readFileSync(path.join(LIB, '_shared', 'fonts.css'), 'utf8'), [path.join(LIB, '_shared')], 'fonts', missing);
  const rootVars = Object.entries(theme.vars).map(([k, v]) => `${k}:${v}`).join(';');
  const title = esc(sb.title || look?.name || 'Reel');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${title}</title>
<!-- Compiled by steps/compile.mjs from storyboard.json. Every animated element sits in a plain .layer wrapper (move it in the editor);
     re-running the compiler overwrites hand edits, so edit in the browser editor only after the last compile. -->
<style>
${fontCss}
:root{${rootVars}}
*{box-sizing:border-box;margin:0}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:var(--c-bg)}
#root{position:relative;width:${W}px;height:${H}px;overflow:hidden;background:var(--c-bg);font-family:var(--font-body);color:var(--c-ink);-webkit-font-smoothing:antialiased}
.shot{position:absolute;inset:0;overflow:hidden;background:var(--c-bg)}
/* a scene over a lifted background video lets it show through */
.clip.clear{background:transparent!important}
/* .layer = the box you move, resize and rotate in the editor. It is never animated. */
.layer{position:absolute}
.layer.full{left:0;top:0;width:${W}px;height:${H}px}
.in{position:relative}
.cam,.fx{position:absolute;left:0;top:0;width:${W}px;height:${H}px}
#captions{position:absolute;inset:0;z-index:500;pointer-events:none}
.cap{position:absolute;inset:0}
${sceneCss.join('\n')}
${capCss}
</style>
<script src="gsap.min.js"></script>
</head><body>
<div id="root" data-composition-id="main" data-width="${W}" data-height="${H}" data-fps="${sb.canvas?.fps || 30}" data-start="0" data-duration="${END}">
${sceneHtml.join('\n')}
<!-- CAPTIONS: one clip per phrase, word times from words.json (${capId}) -->
<div id="captions" data-track-kind="captions">
${capHtml}</div>
<!-- AUDIO: separate clips -->
${audio.join('\n')}
</div>
<script>
window.__timelines = window.__timelines || {};
gsap.config({ force3D: false }); // keeps zoomed text sharp
const tl = gsap.timeline({ paused: true });
// counting number: tl.fromTo(counter("#id"), {v:0}, {v:1200, ...}); keeps the text's prefix, suffix and separators
function counter(sel, opts) { const el = document.querySelector(sel); if (!el) return { v: 0 };
  const txt = el.textContent, m = txt.match(/[\\d.,]+/) || ["0"], pre = txt.slice(0, m.index || 0), post = txt.slice((m.index || 0) + m[0].length);
  const dec = (m[0].split(".")[1] || "").length; let n = 0;
  return { get v() { return n; }, set v(x) { n = x; el.textContent = pre + x.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + post; } }; }
${sceneJs.join('\n')}
// ---------- captions
${capJs}
window.__timelines["main"] = tl;
</script>
</body></html>
`;
  fs.writeFileSync(path.join(OUT, 'index.html'), html);
  fs.writeFileSync(path.join(OUT, 'hyperframes.json'), JSON.stringify({ $schema: 'https://hyperframes.heygen.com/schema/hyperframes.json', registry: 'https://raw.githubusercontent.com/heygen-com/hyperframes/main/registry', paths: { blocks: 'compositions', components: 'compositions/components', assets: 'assets' }, media: { autoProxy: true } }, null, 2));
  if (words.length) fs.writeFileSync(path.join(OUT, 'words.json'), JSON.stringify(words));
  fs.writeFileSync(path.join(OUT, 'storyboard.json'), JSON.stringify(sb, null, 1));
  if (missing.size) warnings.push(`Missing files (left as written): ${[...missing].slice(0, 12).join(', ')}`);

  // ---- HyperFrames lint + check
  let lint = hf(['lint', '--json'], OUT); let check = null; let ok = true; let errors = [];
  const parseOut = (t) => { for (let i = t.indexOf('{'); i >= 0; i = t.indexOf('\n{', i + 1)) { try { return JSON.parse(t.slice(i).trim()); } catch { /* next */ } } throw new Error('no json'); };
  const errsOf = (r) => { try { const j = parseOut(r.out); const list = [j, ...Object.values(j).filter((v) => v && typeof v === 'object')].flatMap((x) => (Array.isArray(x.findings) ? x.findings : [])).filter((f) => f.severity === 'error'); return { j, list }; } catch { return { j: null, list: r.status ? [r.out.slice(-1500)] : [] }; } };
  const le = errsOf(lint); if (lint.status !== 0 || le.list.length) { ok = false; errors = le.list; }
  if (ok && ARGS.check !== false) {
    check = hf(['check', '--json'], OUT, 600000); const ce = errsOf(check);
    if (check.status !== 0 || ce.list.length) { ok = false; errors = ce.list; }
  }
  fs.writeFileSync(path.join(OUT, 'check.json'), JSON.stringify({ lint: errsOf(lint).j || lint.out.slice(-4000), check: check ? (errsOf(check).j || check.out.slice(-4000)) : 'skipped' }, null, 1));
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  const summary = `${plan.length} scenes (${plan.filter((p) => p.how.startsWith('template')).length} template, ${plan.filter((p) => p.how.startsWith('custom')).length} custom, ${plan.filter((p) => p.how.startsWith('source')).length} source, ${plan.filter((p) => p.how.startsWith('still')).length} still), ${nCap} caption clips, ${audio.length} audio clips, ${END} s, compiled in ${secs} s${ok ? '' : ' - HyperFrames check FAILED'}`;
  fs.writeFileSync(path.join(OUT, 'README.md'), `# ${title}\n\nCompiled by \`steps/compile.mjs\` (no AI) from \`storyboard.json\`, \`words.json\`, the mix stems and \`look.json\`.\n\n- Open: \`node .claude/skills/hyperframes/scripts/plugin-cli.mjs preview .\` (from the project root folder) in this folder (the browser editor). Every animated element sits in a named \`.layer\` wrapper: drag, resize or rotate the wrapper, never the inner element.\n- Captions: one clip per phrase in \`#captions\` (${capId}), timed from \`words.json\`.\n- Audio: voice-over, music and each sound effect are separate clips.\n- Re-running the compiler overwrites \`index.html\`, hand edits included.\n- Render (the user does this): the Render button in HyperFrames Studio.\n\n## Scenes\n\n| Scene | Start | End | Built from |\n| --- | --- | --- | --- |\n${plan.map((p) => `| ${p.id} | ${p.start} | ${p.end} | ${p.how} |`).join('\n')}\n${warnings.length ? `\n## Warnings\n\n${warnings.map((w) => `- ${w}`).join('\n')}\n` : ''}`);
  fs.writeFileSync(path.join(OUT, 'handoff.json'), JSON.stringify({ status: ok ? 'ok' : 'failed', summary, outputs: ['index.html', 'README.md', 'hyperframes.json'], scenes: plan, templates: [...new Set(used)], warnings, seconds: +secs, errors: errors.slice(0, 20) }, null, 2));
  log(summary); warnings.forEach((w) => log(`warning: ${w}`));
  if (!ok) {
    console.error(`HyperFrames ${check ? 'check' : 'lint'} failed:\n${JSON.stringify(errors.slice(0, 20), null, 1)}`);
    // in a pipeline the fallback agent finishes the job: the compiled project and check.json stay in the stage folder
    if (process.env.STAGE_DIR && !opt('out')) { console.error(`The compiled project is in ${OUT}; the HyperFrames ${check ? 'check' : 'lint'} found ${errors.length} error(s) (check.json) for the editor agent to fix.`); process.exit(2); }
    process.exit(1);
  }
}

function findCustom(sid) {
  const hits = [];
  for (const d of fs.readdirSync(RUN)) {
    const items = path.join(RUN, d, 'items'); if (!fs.existsSync(items)) continue;
    for (const it of fs.readdirSync(items)) { const f = path.join(items, it, `${sid}.html`); if (fs.existsSync(f)) hits.push(f); }
  }
  return hits.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
}
function transitionJs(name, edge, sid, dur) {
  if (!name || /^(hard[- ]?cut|cut|none|x1)$/i.test(name)) return '';
  const id = name.startsWith('transition-') ? name : `transition-${name}`;
  const t = loadTemplate(id) || loadTemplate(name);
  if (!t) { warnings.push(`${sid}: transition "${name}" is not in the library; used a hard cut`); return ''; }
  const js = parts(render(t.html, { sid, duration: dur, in: edge === 'in', out: edge === 'out' })).js;
  return js.trim() ? `${js.trim()}\n` : '';
}
function wavSeconds(f) {
  try { const b = fs.readFileSync(f); if (b.toString('ascii', 0, 4) !== 'RIFF') return null;
    let o = 12; let rate = 0; let ch = 1; let bits = 16;
    while (o < b.length - 8) { const id = b.toString('ascii', o, o + 4); const sz = b.readUInt32LE(o + 4);
      if (id === 'fmt ') { ch = b.readUInt16LE(o + 10); rate = b.readUInt32LE(o + 12); bits = b.readUInt16LE(o + 22); }
      if (id === 'data') return n3(sz / (rate * ch * bits / 8)); o += 8 + sz + (sz % 2); }
  } catch { /* not a wav */ }
  try { return n3(+execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' })); } catch { return null; }
}

main();
