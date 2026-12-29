// Template gallery: scene templates (library/template-group) and mined reel styles (library/mined).
// Mined reels expose only derived specs and previews rendered from our own templates. The source reel, its frames
// and transcript (library/mined/<slug>/reference) are never served.
import fs from 'node:fs';
import path from 'node:path';
import { P, HttpError, readJson } from './util.js';

const TEMPLATES = path.join(P.root, 'library', 'templates');
const GROUP = path.join(P.root, 'library', 'template-group');
const MINED = path.join(P.root, 'library', 'mined');
const ID = /^[a-z0-9][a-z0-9-]{0,80}$/;
const check = (id, what) => { if (!ID.test(String(id || ''))) throw new HttpError(400, `Bad ${what}`); return id; };

/** Every template in library/template-group (ours, HyperFrames, vertical versions). Falls back to library/templates. */
export function listTemplates() {
  const group = readJson(path.join(GROUP, 'index.json'));
  if (group?.templates?.length) return group.templates.map(({ path: folder, ...t }) => ({ ...t, folder: `library/template-group/${folder}`, preview: !!t.preview }));
  const idx = readJson(path.join(TEMPLATES, 'index.json')) || { templates: [] };
  return idx.templates.map((t) => ({ ...t, aspect: '9:16', params: Object.entries(t.props || {}).map(([name, p]) => ({ name, ...p })), preview: fs.existsSync(path.join(TEMPLATES, t.id, 'preview.png')) }));
}

/** which: "gif", "poster" (default) or a frame number 1-6. The private source frames (frames/source) are never served. */
export function templatePreviewPath(id, which = 'poster') {
  const dir = path.join(GROUP, check(id, 'template id'));
  const meta = which === 'poster' ? readJson(path.join(dir, 'template.json')) : null;
  const n = /^[1-6]$/.test(which) ? which : (meta?.poster || 4);
  const p = which === 'gif' ? path.join(dir, 'preview.gif') : path.join(dir, 'frames', `0${n}.png`);
  if (fs.existsSync(p)) return p;
  // the public copy has one small moving preview and one poster per template instead of the full frames
  const packed = path.join(dir, which === 'gif' ? 'preview.webp' : 'poster.jpg');
  if (fs.existsSync(packed)) return packed;
  const old = path.join(TEMPLATES, id, 'preview.png');
  if (!fs.existsSync(old)) throw new HttpError(404, 'No preview for this template');
  return old;
}

export function listReelStyles() {
  const idx = readJson(path.join(MINED, 'index.json')) || { reels: [] };
  return (idx.reels || []).map((r) => {
    const t = readJson(path.join(MINED, r.slug, 'template.json')) || {};
    return {
      ...r,
      // the scene sequence (our template ids), never source frames or transcript text
      sequence: (t.scenes || []).map((s) => ({ n: s.n, role: s.role, start: s.start, end: s.end, template: s.template || null, match: s.match, on_screen: s.on_screen })),
      fonts: t.fonts, captions: t.captions, motion: t.motion, sound: t.sound, hook: t.hook || r.hook,
      missing_components: (t.missing_components || []).map((m) => ({ id: m.id, description: m.description, category: m.category })),
      installed: fs.existsSync(path.join(P.root, '.claude', 'skills', `style-mined-${r.slug}`, 'SKILL.md')),
    };
  });
}

export function reelStylePreviewPath(slug, which = 'sheet') {
  const name = ['sheet', 'cover', 'scene-1', 'scene-2', 'scene-3', 'scene-4'].includes(which) ? which : 'sheet';
  const p = path.join(MINED, check(slug, 'style'), 'preview', `${name}.png`);
  if (!fs.existsSync(p)) throw new HttpError(404, 'No preview rendered for this style yet');
  return p;
}

/** Install the mined SKILL.md as .claude/skills/style-mined-<slug> so a run can load it. Returns the skill name. */
export function installReelStyle(slug) {
  check(slug, 'style');
  const src = path.join(MINED, slug, 'SKILL.md');
  if (!fs.existsSync(src)) throw new HttpError(404, 'This style has no SKILL.md yet');
  const name = `style-mined-${slug}`;
  const dir = path.join(P.root, '.claude', 'skills', name);
  fs.mkdirSync(dir, { recursive: true });
  let md = fs.readFileSync(src, 'utf8');
  // the skill's name must match its folder
  if (/^---[\s\S]*?^name:/m.test(md)) md = md.replace(/^name:.*$/m, `name: ${name}`);
  else md = `---\nname: ${name}\ndescription: "Reel style mined from a viral reel (${slug}). Use when the user picks this style."\n---\n\n${md}`;
  fs.writeFileSync(path.join(dir, 'SKILL.md'), md);
  const t = readJson(path.join(MINED, slug, 'template.json'));
  if (t) fs.writeFileSync(path.join(dir, 'template.json'), JSON.stringify({ ...t, performance: undefined }, null, 1));
  return name;
}
