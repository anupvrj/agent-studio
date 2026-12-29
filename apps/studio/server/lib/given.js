// The files the user attached in the chat of a project. The chat keeps them inside the Studio's own data, which agents can not
// read, so each one is copied into the project's own folder "from-you". Agents may read that folder and never change it.
import fs from 'node:fs';
import path from 'node:path';
import { P, HttpError } from './util.js';

export const FOLDER = 'from-you';
const TEXT_EXT = new Set(['.md', '.markdown', '.txt', '.srt', '.vtt', '.csv', '.json']);
const CONVERT_EXT = new Set(['.doc', '.docx', '.rtf', '.odt', '.pages', '.html', '.htm']);
const VIDEO_EXT = new Set(['.mp4', '.mov', '.m4v', '.webm', '.mkv']);
const AUDIO_EXT = new Set(['.mp3', '.wav', '.m4a', '.aac']);
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
/** What kind of file a name says it is. */
export function kindOf(name) {
  const ext = path.extname(name).toLowerCase();
  if (ext === '.pdf') return 'pdf';
  if (TEXT_EXT.has(ext)) return 'text';
  if (CONVERT_EXT.has(ext)) return 'doc';
  if (VIDEO_EXT.has(ext)) return 'video';
  if (AUDIO_EXT.has(ext)) return 'audio';
  if (IMAGE_EXT.has(ext)) return 'image';
  return 'file';
}

const MB = 1024 ** 2;
const LIMIT = { image: 50 * MB, pdf: 100 * MB, text: 20 * MB, doc: 100 * MB, audio: 500 * MB, video: 4096 * MB };
const NAME = { image: 'Pictures', pdf: 'PDF files', text: 'Text files', doc: 'Documents', audio: 'Sound files', video: 'Videos' };
const inside = (dir, file) => file.startsWith(dir + path.sep);

/** An attachment as the server knows it: a real file in the folder of this chat, of a kind and size agents can use. Throws in plain words. */
export function check(chatDir, a) {
  const name = path.basename(String(a?.name || a?.path || 'file')); let dir; let file; let st;
  try { dir = fs.realpathSync(chatDir); file = path.resolve(P.root, String(a.path)); st = fs.lstatSync(file); file = fs.realpathSync(file); } catch { throw new HttpError(400, `"${name}" is not there any more. Attach it again.`); }
  if (!st.isFile() || !inside(dir, file)) throw new HttpError(400, `"${name}" is not a file of this project.`);
  const kind = kindOf(file); const limit = LIMIT[kind]; if (!limit) throw new HttpError(400, `The agents can not use "${name}". Send a picture, video, sound, PDF, document or text file.`);
  if (st.size > limit) throw new HttpError(413, `"${name}" is too large. ${NAME[kind]} can be up to ${limit >= 1024 * MB ? `${limit / 1024 / MB} GB` : `${limit / MB} MB`}.`);
  return { file, kind, size: st.size };
}

/** Copy attachments into the project. Resolves to the full paths agents use. A copy that is already there is not made again. */
export function share(runDir, chatDir, list) {
  const out = [];
  for (const a of list) {
    const { file } = check(chatDir, a); const files = [file];
    if (a.textPath) { try { files.push(check(chatDir, { ...a, path: a.textPath }).file); } catch { /* the document itself is enough */ } }
    const to = path.join(runDir, FOLDER); fs.mkdirSync(to, { recursive: true });
    for (const f of files) {
      const dest = path.join(to, path.basename(f)); let same = false;
      try { const d = fs.lstatSync(dest); same = d.isFile() && d.size === fs.statSync(f).size; } catch { /* not there yet */ }
      if (!same) { fs.rmSync(dest, { force: true }); fs.copyFileSync(f, dest, fs.constants.COPYFILE_FICLONE); }
      out.push(dest);
    }
  }
  return out;
}

/** Every file the user attached after the project started. One that can not be used is left out: it was refused when it was sent. */
export function shareAll(runDir, chatDir, chat, since) {
  for (const m of chat.messages || []) if (m.role === 'user' && m.attachments?.length && String(m.t) >= String(since || '')) for (const a of m.attachments) { try { share(runDir, chatDir, [a]); } catch { /* left out */ } }
}
export const listed = (runDir) => { try { return fs.readdirSync(path.join(runDir, FOLDER)).filter((n) => !n.startsWith('.')).sort().map((n) => path.join(runDir, FOLDER, n)); } catch { return []; } };
/** How a message names its files to an agent. */
export const words = (text, files) => (files.length ? `${text}\nFiles the user attached (open them with your Read tool): ${files.join(', ')}` : text);
