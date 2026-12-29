// YouTube: writes an upload draft in the project folder. Nothing is sent to YouTube.
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { HttpError } from '../util.js';
import * as auth from './auth.js';
import { existing, fresh } from './files.js';

export function prepare(dir, { title, description, file, tags }) {
  auth.need('youtube', 'prepare');
  // YouTube's own limits: title 100, description 5,000, tags 500 in all, and no < or >.
  const t = String(title || '').trim(); const d = String(description || ''); const g = (Array.isArray(tags) ? tags : []).map((x) => String(x).trim()).filter(Boolean);
  if (!t || [...t].length > 100 || /[<>\n]/.test(t)) throw new HttpError(400, 'The title needs 1 to 100 characters, without < or >.');
  if (Buffer.byteLength(d) > 5000 || /[<>]/.test(d)) throw new HttpError(400, 'The description can have 5,000 characters, without < or >.');
  if (g.join(',').length > 500) throw new HttpError(400, 'The tags can have 500 characters in all.');
  const video = existing(dir, file);
  if (!/\.(mp4|mov|webm|m4v)$/i.test(video)) throw new HttpError(400, 'Choose a video file (mp4, mov, m4v or webm).');
  const now = new Date();
  const dest = fresh(dir, `youtube-drafts/${now.toISOString().slice(0, 19).replace(/[:T]/g, '-')}-${crypto.randomBytes(3).toString('hex')}.json`);
  fs.writeFileSync(dest, JSON.stringify({ kind: 'youtube-draft', title: t, description: d, tags: g, file: path.relative(dir, video), createdAt: now.toISOString(), uploaded: false }, null, 2), { flag: 'wx' });
  return { draft: path.relative(dir, dest), title: t, file: path.relative(dir, video), uploaded: false };
}
