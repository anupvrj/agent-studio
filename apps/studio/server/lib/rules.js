// Rules are short Markdown files in rules/<pack>/<name>.md. Optional front matter: title, checked.
import fs from 'node:fs';
import path from 'node:path';
import { P, HttpError, parseFrontmatter, stringifyFrontmatter, writeText, slugify, assertSlug, trash } from './util.js';

function ruleFromFile(pack, file) {
  const full = path.join(P.rules, pack, file);
  const text = fs.readFileSync(full, 'utf8');
  const { data, body } = parseFrontmatter(text);
  const name = file.replace(/\.md$/, '');
  return {
    id: `${pack}/${name}`, pack, name,
    title: String(data.title || body.split('\n').find((l) => l.startsWith('#'))?.replace(/^#+\s*/, '') || name),
    checked: !!data.checked,
    body: body.trim(),
    raw: text,
  };
}

export function listRules() {
  const out = [];
  let packs = [];
  try { packs = fs.readdirSync(P.rules, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name); } catch { /* none */ }
  for (const pack of packs.sort()) {
    for (const f of fs.readdirSync(path.join(P.rules, pack)).filter((f) => f.endsWith('.md')).sort()) {
      try { out.push(ruleFromFile(pack, f)); } catch { /* skip */ }
    }
  }
  return out;
}

export function getRule(id) {
  const [pack, name] = String(id).split('/');
  assertSlug(pack, 'Pack'); assertSlug(name, 'Rule name');
  const f = path.join(P.rules, pack, `${name}.md`);
  if (!fs.existsSync(f)) throw new HttpError(404, `Rule not found: ${id}`);
  return ruleFromFile(pack, `${name}.md`);
}

export function saveRule({ id, pack, name, title, body, checked }) {
  let p = pack, n = name;
  if (id) [p, n] = id.split('/');
  p = slugify(p); n = slugify(n || title);
  assertSlug(p, 'Pack'); assertSlug(n, 'Rule name');
  if (!body?.trim()) throw new HttpError(400, 'Write the rule text.');
  writeText(path.join(P.rules, p, `${n}.md`), stringifyFrontmatter({ title: title || n, checked: checked || undefined }, body));
  return getRule(`${p}/${n}`);
}

export async function deleteRule(id) {
  const r = getRule(id);
  const where = await trash(path.join(P.rules, r.pack, `${r.name}.md`));
  return { trashedTo: where };
}

/** files: [{ name, base64 }] Markdown files → rules/<pack>/ */
export function uploadRules(pack, files) {
  const p = slugify(pack || 'uploaded');
  assertSlug(p, 'Pack');
  const saved = [];
  for (const f of files || []) {
    if (!/\.(md|markdown|txt)$/i.test(f.name || '')) continue;
    const n = slugify(path.basename(f.name).replace(/\.(md|markdown|txt)$/i, ''));
    if (!n) continue;
    const text = Buffer.from(f.base64 || '', 'base64').toString('utf8');
    const { data, body } = parseFrontmatter(text);
    writeText(path.join(P.rules, p, `${n}.md`), stringifyFrontmatter({ title: data.title || n, checked: data.checked }, body));
    saved.push(getRule(`${p}/${n}`));
  }
  if (!saved.length) throw new HttpError(400, 'No .md or .txt files found in the upload.');
  return saved;
}

/** Render a set of rule ids (or whole packs as "pack/*") as one Markdown block. */
export function renderRules(ids = []) {
  const all = listRules();
  const picked = [];
  for (const id of ids) {
    if (id.endsWith('/*')) picked.push(...all.filter((r) => r.pack === id.slice(0, -2)));
    else { const r = all.find((x) => x.id === id); if (r) picked.push(r); }
  }
  const seen = new Set();
  return picked.filter((r) => !seen.has(r.id) && seen.add(r.id))
    .map((r) => `### ${r.title}\n${r.body.replace(/^#+ .*\n?/, '').trim()}`).join('\n\n');
}
