// What a brief is made of, shared by Home and Check the plan.
import { api, qs } from './api';

/** The lengths a video can have, in seconds. The engine takes 15 to 180. */
export const LENGTHS = [15, 30, 45, 60, 90, 120, 180];
export const SHAPES = [
  { value: '9:16', label: 'Vertical 9:16' },
  { value: '1:1', label: 'Square 1:1', hint: 'Not yet. The templates are made for 9:16', disabled: true },
  { value: '16:9', label: 'Wide 16:9', hint: 'Not yet. The templates are made for 9:16', disabled: true },
];
export const linksIn = (text) => [...new Set((String(text).match(/https?:\/\/[^\s<>()"']+/g) || []).map((u) => u.replace(/[.,;:!?]+$/, '')))];

/** "a 30 second reel" -> 30. The engine reads the text the same way; this only shows it early. */
export function lengthIn(text) {
  const t = String(text || ''); const m = /target length:\s*(\d+(?:\.\d+)?)\s*s/i.exec(t) || /\b(\d{2,3})\s*[- ]?(?:s|sec|secs|seconds?)\b/i.exec(t);
  if (m) return Math.round(Number(m[1]));
  const min = /\b(\d(?:\.\d)?)\s*[- ]?(?:min|mins|minutes?)\b/i.exec(t); return min ? Math.round(Number(min[1]) * 60) : null;
}

async function send(url, body) {
  let res; try { res = await fetch(url, { method: 'POST', body }); } catch { throw new Error('Could not reach the Studio. It may be restarting; try again in a few seconds.'); }
  const data = await res.json().catch(() => ({})); if (!res.ok) throw new Error(data.error || 'The file could not be added.'); return data;
}
/** Adds one browser File to a draft. Resolves with the whole draft. */
export const addFile = (id, file) => send(`/api/drafts/${id}/files?${qs({ name: file.name })}`, file);

/**
 * The other way to start: today's Create chat, where the Studio reads the brief and asks questions before it plans.
 * The draft's text, files, links, workflow and look go along; then the draft is gone.
 */
export const talkFirst = async (id) => (await api.post(`/api/drafts/${id}/talk`)).href;
