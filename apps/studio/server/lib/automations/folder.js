// Watches one folder on this computer for new files, by looking now and then. Same rules as google/watch.js: what was there
// before the first look is not new, every file is reported once, and a file counts only when it has stopped growing.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { P, HttpError, readJson, writeJson, sha } from '../util.js';

const DIR = path.join(P.studio, 'automation-watch');
export const KINDS = { any: null, video: /\.(mp4|mov|m4v|webm|mkv|avi)$/i, audio: /\.(mp3|wav|m4a|aac|flac|ogg)$/i, image: /\.(png|jpe?g|webp|gif|heic|tiff?)$/i, document: /\.(pdf|docx?|txt|md|rtf|csv|xlsx?|pptx?)$/i };
const PARTIAL = /\.(crdownload|download|part|partial|tmp)$|^~\$|^\./i;
const SEEN = 20000;

/** The real folder, or a plain reason why it can not be used. */
export function checkFolder(folder) {
  const bad = (m) => new HttpError(400, m);
  if (!String(folder || '').trim()) throw bad('Choose a folder to watch.');
  const given = String(folder).trim().replace(/^~(?=\/|$)/, os.homedir());
  if (!path.isAbsolute(given)) throw bad('Give the full path of the folder, for example /Users/you/Movies/To edit.');
  let real; try { real = fs.realpathSync(given); if (!fs.statSync(real).isDirectory()) throw new Error(); fs.readdirSync(real); } catch (e) {
    throw bad(['EACCES', 'EPERM'].includes(e.code) ? 'The Studio is not allowed to read this folder. Allow it in System Settings, or choose another one.' : 'This folder is not there any more. Choose another one.');
  }
  const home = fs.realpathSync(os.homedir()); const inside = (base) => real === base || real.startsWith(base + path.sep); const root = fs.realpathSync(P.root);
  if (real === home || real.split(path.sep).filter(Boolean).length < 2) throw bad('This folder is too wide. Choose one folder just for this.');
  if (real.split(path.sep).some((x) => x.startsWith('.')) || inside(path.join(home, 'Library')) || ['/System', '/Library', '/Applications', '/usr', '/bin', '/sbin', '/etc', '/private/etc', '/dev'].some(inside)) throw bad('This is a system folder, so it can not be watched. Choose another one.');
  if (root === real || root.startsWith(real + path.sep) || inside(path.join(root, 'projects'))) throw bad('The Studio works in this folder itself, so it can not be watched. Choose another one.');
  return real;
}

/** The files that count, oldest first: [{ name, path, size, mtime }]. Not hidden ones, half downloads, links or folders. */
export function filesIn(folder, kind = 'any') {
  const real = checkFolder(folder); const re = KINDS[kind];
  return fs.readdirSync(real, { withFileTypes: true }).filter((e) => e.isFile() && !PARTIAL.test(e.name) && (!re || re.test(e.name))).flatMap((e) => {
    try { const f = path.join(real, e.name); const st = fs.statSync(f); return [{ name: e.name, path: f, size: st.size, mtime: st.mtimeMs }]; } catch { return []; }
  }).sort((a, b) => a.mtime - b.mtime);
}

export function watchFolder({ id, folder, kind = 'any', everyMs = 20000 }, onItem, { onError } = {}) {
  const file = path.join(DIR, `${sha(JSON.stringify([id, folder, kind]))}.json`);
  let timer = null; let stopped = false; let last = new Map(); // name -> size and time at the look before
  const key = (f) => `${f.name}|${f.size}|${Math.round(f.mtime)}`;
  async function check() {
    const files = filesIn(folder, kind); const cur = readJson(file);
    if (!cur) { writeJson(file, { seen: files.map((f) => f.name) }); return 0; }
    const here = new Set(files.map((f) => f.name)); const seen = new Set(cur.seen); let n = 0;
    for (const f of files) {
      if (seen.has(f.name) || stopped) continue;
      if (last.get(f.name) !== key(f) || !f.size) continue; // still being copied: look again next time
      seen.add(f.name); writeJson(file, { seen: [...seen].slice(-SEEN) }); // written down before the work starts
      await onItem({ type: 'folder', ...f }); n++;
    }
    // A file that was taken away and put back later is new again.
    const kept = [...seen].filter((x) => here.has(x)); if (kept.length !== cur.seen.length || n) writeJson(file, { seen: kept.slice(-SEEN) });
    last = new Map(files.map((f) => [f.name, key(f)]));
    return n;
  }
  const later = () => { if (stopped) return; timer = setTimeout(async () => { try { await check(); } catch (e) { onError?.(e); } later(); }, everyMs); timer.unref(); };
  later();
  return { check, stop: () => { stopped = true; clearTimeout(timer); }, file };
}
