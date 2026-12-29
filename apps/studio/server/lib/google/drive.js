// Drive: find and read files, copy one into a project, and save a project file into the folder the user chose.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { HttpError } from '../util.js';
import * as auth from './auth.js';
import { endpoints, choices, setDriveFolder } from './config.js';
import { getJson, request, readCapped, idOk, MB } from './http.js';
import { existing, fresh, place } from './files.js';

const G = 'application/vnd.google-apps.'; const FOLDER = `${G}folder`;
const FIELDS = 'id,name,mimeType,size,modifiedTime,webViewLink';
const TEXT_MAX = 40000; const DOWNLOAD_MAX = 4096 * MB; const CHUNK = 16 * MB; // Google wants multiples of 256 KB
const url = (p) => endpoints().drive + p;
const KINDS = { [FOLDER]: 'folder', [`${G}document`]: 'doc', [`${G}spreadsheet`]: 'sheet', [`${G}presentation`]: 'slides' };
const shape = (f) => ({ id: f.id, name: String(f.name || '').slice(0, 300), type: f.mimeType, kind: KINDS[f.mimeType] || f.mimeType?.split('/')[0] || 'file', size: f.size ? Number(f.size) : null, modified: f.modifiedTime || null, link: f.webViewLink || null });
const quote = (s) => `'${String(s).slice(0, 200).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

export async function files({ q, folderId, foldersOnly, max } = {}) {
  auth.need('drive', 'read');
  const where = ['trashed = false'];
  if (q) where.push(`(name contains ${quote(q)} or fullText contains ${quote(q)})`);
  if (folderId) where.push(`${quote(idOk(folderId, 'folder id'))} in parents`);
  if (foldersOnly) where.push(`mimeType = '${FOLDER}'`);
  const r = await getJson('drive', url('/files'), { query: { q: where.join(' and '), fields: `files(${FIELDS})`, pageSize: Math.min(Math.max(parseInt(max, 10) || 20, 1), 50), orderBy: q ? undefined : 'modifiedTime desc' } });
  return (r.files || []).map(shape);
}
const info = async (id) => shape(await getJson('drive', url(`/files/${idOk(id, 'file id')}`), { query: { fields: FIELDS } }));
const TEXTY = /^(text\/|application\/(json|xml|x-subrip|x-yaml|yaml|csv))/;
const exportAs = (f) => ({ doc: 'text/plain', slides: 'text/plain', sheet: 'text/csv' })[f.kind];

/** A file's details with its text, when it has any. */
export async function file(id) {
  auth.need('drive', 'read');
  const f = await info(id); const as = exportAs(f);
  if (!as && !TEXTY.test(f.type || '')) return { ...f, text: null, truncated: false, attachments: [] };
  const r = await request('drive', url(`/files/${f.id}${as ? '/export' : ''}`), { query: as ? { mimeType: as } : { alt: 'media' } });
  const buf = await readCapped(r, TEXT_MAX * 4 + 1, true); const all = buf.toString('utf8');
  return { ...f, text: all.slice(0, TEXT_MAX).replace(/^﻿/, ''), truncated: all.length > TEXT_MAX, attachments: [] };
}
export async function readText(id) {
  const f = await file(id);
  if (f.text === null) throw new HttpError(400, `"${f.name}" has no text to read. Use drive_download to copy it into the project.`);
  return f;
}
/** Copies a Drive file into the project. Google documents arrive as PDF, sheets as CSV. */
export async function download(dir, { fileId, to }) {
  auth.need('drive', 'read');
  const f = await info(fileId);
  if (f.kind === 'folder') throw new HttpError(400, 'That is a folder. Choose one file.');
  const as = { doc: 'application/pdf', slides: 'application/pdf', sheet: 'text/csv' }[f.kind];
  if (!as && f.type?.startsWith(G)) throw new HttpError(400, 'Google does not let this kind of file be downloaded.');
  if (f.size > DOWNLOAD_MAX) throw new HttpError(413, 'That file is bigger than 4 GB.');
  const dest = fresh(dir, to); const tmp = path.join(path.dirname(dest), `.google-${crypto.randomBytes(6).toString('hex')}.part`);
  const r = await request('drive', url(`/files/${f.id}${as ? '/export' : ''}`), { query: as ? { mimeType: as } : { alt: 'media' }, timeoutMs: 30 * 60000 });
  let size = 0;
  const count = new Transform({ transform(c, _, cb) { size += c.length; cb(size > DOWNLOAD_MAX ? new HttpError(413, 'That file is bigger than 4 GB.') : null, c); } });
  try { await pipeline(r.body ? Readable.fromWeb(r.body) : Readable.from([]), count, fs.createWriteStream(tmp, { flags: 'wx' })); } catch (e) { fs.rmSync(tmp, { force: true }); throw e instanceof HttpError ? e : new HttpError(502, 'The download stopped before it was complete. Try again.'); }
  place(tmp, dest);
  return { name: f.name, path: path.relative(dir, dest), size, type: as || f.type };
}

// ---------- saving ----------
const DEFAULT_FOLDER = 'Agent Studio';
async function makeFolder(name) {
  const r = await getJson('drive', url('/files'), { method: 'POST', query: { fields: 'id,name' }, json: { name, mimeType: FOLDER } });
  setDriveFolder({ id: r.id, name, made: true });
  return r.id;
}
const refused = (name) => Object.assign(new HttpError(400, `Google does not let Agent Studio save in "${name}". Type a new folder name on the Apps page and the Studio will make that folder for you.`), { extra: { code: 'folder-refused' } });
/** The chosen folder, or one the Studio makes. A folder in the bin counts as gone. */
let making = null;
async function folderReady() {
  if (making) return making;
  making = (async () => {
    const f = choices().driveFolder; const name = f?.name || DEFAULT_FOLDER;
    if (f?.id) {
      const now = await getJson('drive', url(`/files/${idOk(f.id)}`), { query: { fields: 'id,trashed' } }).catch((e) => { if (e.google === 404) return null; throw e; });
      if (now && !now.trashed) return f;
      if (!f.made) throw refused(name);
    }
    return { id: await makeFolder(name), name };
  })();
  try { return await making; } finally { making = null; }
}
async function start(name, parent, size, type) {
  const r = await request('drive', `${endpoints().upload}/files`, { method: 'POST', query: { uploadType: 'resumable', fields: FIELDS }, json: { name, parents: [parent] }, headers: { 'x-upload-content-type': type, 'x-upload-content-length': String(size) } });
  await r.body?.cancel();
  const where = r.headers.get('location'); let u; try { u = new URL(where); } catch { u = null; }
  // The token goes along with each part, so the address must be Google's own.
  if (!u || u.origin !== new URL(endpoints().upload).origin) throw new HttpError(502, 'Google did not start the upload. Try again.');
  return u.href;
}
const TYPES = { '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.pdf': 'application/pdf', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.txt': 'text/plain', '.md': 'text/markdown', '.srt': 'application/x-subrip', '.json': 'application/json', '.csv': 'text/csv' };

/** Saves one project file in the folder the user chose. The agent cannot pick another folder. */
export async function save(dir, { file: rel, name }) {
  auth.need('drive', 'save');
  const src = existing(dir, rel); const { size } = fs.statSync(src);
  if (!size) throw new HttpError(400, 'That file is empty.');
  const title = String(name || path.basename(src)).replace(/[\x00-\x1f/\\]+/g, ' ').trim().slice(0, 200) || path.basename(src);
  const type = TYPES[path.extname(src).toLowerCase()] || 'application/octet-stream';
  const folder = await folderReady();
  let session;
  try { session = await start(title, folder.id, size, type); } catch (e) {
    if ([403, 404].includes(e.google) && !['needs-signin', 'api-off', 'slow-down'].includes(e.extra?.code)) throw refused(folder.name);
    throw e;
  }
  const h = await fs.promises.open(src, 'r');
  try {
    let at = 0; let fails = 0; let ask = false;
    for (;;) {
      const buf = ask ? null : Buffer.alloc(Math.min(CHUNK, size - at));
      if (buf) { const { bytesRead } = await h.read(buf, 0, buf.length, at); if (bytesRead !== buf.length) throw new HttpError(409, 'The file changed while it was being saved. Try again.'); }
      let r = null;
      try { r = await request('drive', session, { method: 'PUT', body: buf || undefined, headers: { 'content-type': type, 'content-range': buf ? `bytes ${at}-${at + buf.length - 1}/${size}` : `bytes */${size}` }, okStatus: [308], timeoutMs: 10 * 60000 }); } catch (e) {
        if ((e.google && e.google < 500) || !(e.status >= 500) || ++fails > 4) throw e;
        await new Promise((ok) => setTimeout(ok, Math.min(500 * 2 ** fails, 5000))); ask = true; continue; // ask Google what arrived, then go on from there
      }
      if (r.status !== 308) { const out = shape(JSON.parse((await readCapped(r, MB)).toString('utf8') || '{}')); return { ...out, folder: folder.name }; }
      await r.body?.cancel(); ask = false;
      const got = Number(/bytes=0-(\d+)/.exec(r.headers.get('range') || '')?.[1] ?? -1) + 1;
      if (got <= at && ++fails > 4) throw new HttpError(502, 'The upload to Drive does not move on. Try again.');
      at = got;
    }
  } finally { await h.close(); }
}
export const about = () => getJson('drive', url('/about'), { query: { fields: 'user(emailAddress)' } });
