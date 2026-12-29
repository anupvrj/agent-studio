// Paths inside one project folder. Everything the Google tools read or write on this computer goes through here.
import fs from 'node:fs';
import path from 'node:path';
import { P, HttpError } from '../util.js';

const inside = (base, p) => p === base || p.startsWith(base + path.sep);
/** The real path of projects/<id>. */
export function projectDir(id) {
  if (!/^[A-Za-z0-9][\w.-]{0,120}$/.test(String(id || ''))) throw new HttpError(400, 'Say which project this is for (its folder name in projects/).');
  let base; let dir;
  try { base = fs.realpathSync(P.projects); dir = fs.realpathSync(path.join(base, id)); } catch { throw new HttpError(404, `There is no project "${id}".`); }
  if (path.dirname(dir) !== base || !fs.statSync(dir).isDirectory()) throw new HttpError(400, 'That is not a project folder.');
  return dir;
}
function parts(rel) {
  const s = String(rel ?? '').trim();
  const list = s.split('/').filter((x) => x !== '' && x !== '.');
  if (!list.length || s.length > 500 || path.isAbsolute(s) || s.includes('\\') || /[\x00-\x1f]/.test(s) || list.some((x) => x.startsWith('.'))) throw new HttpError(400, 'The path must stay inside the project folder, for example "assets/logo.png".');
  return list;
}
/** An existing file in the project, with links followed and checked. */
export function existing(dir, rel) {
  const p = path.join(dir, ...parts(rel)); let real;
  try { real = fs.realpathSync(p); } catch { throw new HttpError(404, `There is no file "${rel}" in this project.`); }
  if (!inside(dir, real) || path.relative(dir, real).split(path.sep).some((x) => x.startsWith('.'))) throw new HttpError(400, 'That file is outside the project folder.');
  if (!fs.statSync(real).isFile()) throw new HttpError(400, `"${rel}" is not a file.`);
  return real;
}
/** A place for a new file. Makes its folders, never follows a link, never replaces a file. */
export function fresh(dir, rel) {
  const list = parts(rel); let p = dir;
  for (const [i, x] of list.entries()) {
    p = path.join(p, x);
    const st = fs.lstatSync(p, { throwIfNoEntry: false });
    if (i === list.length - 1) { if (st) throw new HttpError(409, `"${rel}" is already there. Choose another name.`); } else if (!st) fs.mkdirSync(p);
    else if (!st.isDirectory()) throw new HttpError(400, 'The path must stay inside the project folder.');
  }
  return p;
}
/** Puts a finished temporary file in its place, and fails if something appeared there meanwhile. */
export function place(tmp, dest) {
  try {
    try { fs.linkSync(tmp, dest); } catch (e) { if (e.code === 'EEXIST') throw e; fs.copyFileSync(tmp, dest, fs.constants.COPYFILE_EXCL); } // some disks have no hard links
  } catch (e) { throw e.code === 'EEXIST' ? new HttpError(409, 'A file with that name is already there.') : e; } finally { fs.rmSync(tmp, { force: true }); }
}
