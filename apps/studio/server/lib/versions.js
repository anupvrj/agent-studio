// Versions of what each step (and each item of a forEach step, for example one scene) made.
//   projects/<run>/.versions/objects/ab/<sha256>           file contents, stored once each
//   projects/<run>/.versions/stages/<stage>/v3.json        one version: a list of files and their hashes
//   projects/<run>/.versions/stages/<stage>/items/<item>/v2.json
// Files are cloned (APFS copy-on-write), so a version takes no extra disk until the working file changes.
// The pointers (current version, undo and redo) live in run.json, in stage.vers.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { readJson, writeJson, slugify, sha, HttpError } from './util.js';

const SKIP_DIRS = new Set(['node_modules', 'previous', '.git', '.thumbnails', '__pycache__']);
/** Folders and files that change without the work changing: previews, editor state, the prompt and the handoff. */
const NOISE_DIRS = new Set(['.hyperframes', 'snapshots', 'renders']);
const NOISE_FILES = new Set(['handoff.json', 'prompt.md']);

const seen = new Map(); // file identity -> hash, so an unchanged file is read only once
/** sha256 of a file's contents. */
export function hashFile(file) {
  const st = fs.statSync(file);
  const id = `${file}|${st.ino}|${st.size}|${st.mtimeMs}|${st.ctimeMs}`;
  const hit = seen.get(id);
  if (hit) return hit;
  const h = crypto.createHash('sha256');
  const fd = fs.openSync(file, 'r');
  try {
    const buf = Buffer.allocUnsafe(1 << 20);
    for (let n; (n = fs.readSync(fd, buf, 0, buf.length, null)) > 0;) h.update(buf.subarray(0, n));
  } finally { fs.closeSync(fd); }
  const out = h.digest('hex');
  if (seen.size > 50000) seen.clear();
  seen.set(id, out);
  return out;
}

/** Relative paths of the files under dir, sorted. With { work: true }, only the ones that are the step's work. */
export function walk(dir, { work = false } = {}) {
  const out = [];
  const go = (d, rel) => {
    let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name) && !(work && NOISE_DIRS.has(e.name))) go(path.join(d, e.name), r); }
      else if (e.isFile() && e.name !== '.DS_Store' && !(work && NOISE_FILES.has(e.name))) out.push(r);
    }
  };
  go(dir, '');
  return out.sort();
}

/** One hash for all the work in a folder. */
export const treeHash = (dir) => sha(walk(dir, { work: true }).map((f) => `${f}\0${hashFile(path.join(dir, f))}`).join('\n'));

const PATHLIKE = /^[^\n<>"']{1,400}\.[a-z0-9]{2,5}$/i;
function mentioned(file) {
  const ext = path.extname(file).toLowerCase();
  if (!['.json', '.html', '.css', '.md'].includes(ext) || fs.statSync(file).size > 4e6) return [];
  const text = fs.readFileSync(file, 'utf8');
  const out = new Set();
  if (ext === '.json') {
    const leaf = (v) => { if (typeof v === 'string') { if (PATHLIKE.test(v)) out.add(v); } else if (v && typeof v === 'object') Object.values(v).forEach(leaf); };
    try { leaf(JSON.parse(text)); } catch { /* not valid JSON: nothing to follow */ }
  } else for (const m of text.matchAll(/(?:src|href|poster)=["']([^"'#?]+)|url\(["']?([^"')#?]+)|\]\(([^)\s#?]+)\)/g)) out.add(m[1] || m[2] || m[3]);
  return [...out].filter((x) => !/^(https?:|data:|\/\/)/i.test(x));
}

/** Files inside the run that this file points to (for example the photos a storyboard names), relative to the run folder. */
export function references(runDir, file) {
  const out = new Set();
  for (const m of mentioned(file)) {
    for (const base of [runDir, path.dirname(file)]) {
      const full = path.resolve(base, m);
      if (full === file || !full.startsWith(runDir + path.sep)) continue;
      const rel = path.relative(runDir, full);
      if (rel.startsWith('.versions') || rel.startsWith('logs')) continue;
      let st; try { st = fs.statSync(full); } catch { continue; }
      if (st.isFile()) { out.add(rel); break; }
    }
  }
  return [...out].sort();
}

const storeDir = (runDir) => path.join(runDir, '.versions');
const blobPath = (runDir, hash) => path.join(storeDir(runDir), 'objects', hash.slice(0, 2), hash);
const itemSlug = (item) => `${slugify(item).slice(0, 40) || 'item'}-${sha(String(item)).slice(0, 6)}`;
const listDir = (runDir, stage, item) => path.join(storeDir(runDir), 'stages', stage, ...(item == null ? [] : ['items', itemSlug(item)]));

/** Store a file's contents and return its hash. The clone is hashed, not the original, so a file that is being
 *  written at that moment can never end up under the wrong hash. */
function store(runDir, file) {
  const known = hashFile(file);
  if (fs.existsSync(blobPath(runDir, known))) return known;
  const tmp = path.join(storeDir(runDir), `tmp-${process.pid}-${crypto.randomBytes(5).toString('hex')}`);
  fs.mkdirSync(storeDir(runDir), { recursive: true });
  fs.copyFileSync(file, tmp, fs.constants.COPYFILE_FICLONE);
  const hash = hashFile(tmp);
  const blob = blobPath(runDir, hash);
  fs.mkdirSync(path.dirname(blob), { recursive: true });
  fs.renameSync(tmp, blob);
  return hash;
}

function put(runDir, hash, dest) {
  const blob = blobPath(runDir, hash);
  if (!fs.existsSync(blob)) throw new HttpError(500, `A stored file of this version is missing (${path.basename(dest)}).`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const tmp = `${dest}.${process.pid}.tmp`;
  fs.copyFileSync(blob, tmp, fs.constants.COPYFILE_FICLONE);
  fs.renameSync(tmp, dest);
}

/** All versions of a step or item, oldest first. */
export function list(runDir, stage, item) {
  let names = []; try { names = fs.readdirSync(listDir(runDir, stage, item)); } catch { return []; }
  return names.map((n) => /^v(\d+)\.json$/.exec(n)).filter(Boolean).map((m) => Number(m[1])).sort((a, b) => a - b)
    .map((v) => readJson(path.join(listDir(runDir, stage, item), `v${v}.json`))).filter(Boolean);
}

export function read(runDir, stage, v, item) {
  const m = readJson(path.join(listDir(runDir, stage, item), `v${Number(v)}.json`));
  if (!m) throw new HttpError(404, `There is no version ${v} of ${item == null ? `"${stage}"` : `"${item}" in "${stage}"`}.`);
  return m;
}

/** Save what is in `dir` now as a new version. `meta` is kept with it (who, summary, input key, session, cost, notes). */
export function capture(runDir, dir, stage, item, meta) {
  const files = walk(dir).map((f) => ({ path: f, hash: store(runDir, path.join(dir, f)), size: fs.statSync(path.join(dir, f)).size }));
  const own = path.relative(runDir, dir) + path.sep;
  const shared = new Set();
  for (const f of files) if (path.basename(f.path) !== 'prompt.md') for (const r of references(runDir, path.join(dir, f.path))) if (!r.startsWith(own) && !/^\d+-/.test(r)) shared.add(r);
  const from = meta.startedAt ? Date.parse(meta.startedAt) - 1000 : Infinity; const to = meta.finishedAt ? Date.parse(meta.finishedAt) + 1000 : Date.now();
  const last = list(runDir, stage, item).at(-1)?.v || 0;
  const m = {
    v: last + 1, stage, ...(item == null ? {} : { item: String(item) }), at: new Date().toISOString(), ...meta,
    tree: treeHash(dir), files,
    // Files in the shared project folders that this work uses. `own` marks the ones this step wrote itself (changed while
    // it ran): going back to this version brings only those back, never another step's files.
    shared: [...shared].sort().map((r) => { const full = path.join(runDir, r); const st = fs.statSync(full); return { path: r, hash: store(runDir, full), size: st.size, own: st.mtimeMs >= from && st.mtimeMs <= to }; }),
  };
  writeJson(path.join(listDir(runDir, stage, item), `v${m.v}.json`), m);
  return m;
}

/** Make the folder hold exactly this version. Anything it replaces is stored first, so nothing is ever lost. */
export function checkout(runDir, dir, m) {
  const want = new Map(m.files.map((f) => [f.path, f.hash]));
  const replaced = [];
  const swap = (full, hash) => {
    if (fs.existsSync(full)) { if (hashFile(full) === hash) return; replaced.push({ path: path.relative(runDir, full), hash: store(runDir, full) }); }
    put(runDir, hash, full);
  };
  // Check first, so a damaged store never leaves half a version behind.
  const own = m.shared.filter((f) => f.own);
  for (const f of [...m.files, ...own]) if (!fs.existsSync(blobPath(runDir, f.hash))) throw new HttpError(500, `A stored file of this version is missing (${f.path}).`);
  for (const f of walk(dir)) if (!want.has(f)) { const full = path.join(dir, f); replaced.push({ path: path.relative(runDir, full), hash: store(runDir, full) }); fs.rmSync(full); }
  for (const [f, hash] of want) swap(path.join(dir, f), hash);
  for (const f of own) swap(path.join(runDir, f.path), f.hash);
  if (replaced.length) fs.appendFileSync(path.join(storeDir(runDir), 'replaced.jsonl'), `${JSON.stringify({ at: new Date().toISOString(), by: `${m.stage}${m.item ? `#${m.item}` : ''} v${m.v}`, files: replaced })}\n`);
  return replaced.length;
}

/** Path of one stored file of a version, for previews and compare. */
export function storedFile(runDir, m, rel) {
  const f = [...m.files, ...m.shared].find((x) => x.path === rel);
  if (!f) throw new HttpError(404, 'That version has no such file.');
  return blobPath(runDir, f.hash);
}
