// What HyperFrames' own check found in a video project, read by the Studio, so text that is covered or cut off is fixed
// before the user sees the video. The agent runs the check behind its fence (sandbox.js). There HyperFrames can not open its small
// local server and answers its own page from memory, without the header a browser wants for sound. Those sound errors say
// nothing about the video: the check's own "audio" part reads the files and is the one that counts.
import fs from 'node:fs';
import path from 'node:path';
import { readJson } from './util.js';

export const ROUNDS = 2;
export const HINT = [
  'When you run the HyperFrames check: it can not open its local server here, so it reports sound errors that are not real. They name a "hyperframes-1.localhost" address, "origin null", "CORS policy", "net::ERR_FAILED" or Web Audio. Ignore those, and never change, move or rebuild the audio because of them. The "audio" part of the report is the one that counts for sound.',
  'Every other error is real and must be gone before you hand off, above all text that is covered, cut off or overlapping. When a card covers an earlier page, take the text of that page away (or end the page) at the moment the card arrives; do not hide the finding with data-layout-allow-occlusion.',
  'Run the check again after your last change to index.html. The Studio reads the newest report and sends the step back when an error is left.',
].join('\n');

const FENCE = /hyperframes-\d+\.localhost|origin 'null'|CORS policy|web audio/i;
const SOUND = /\.(wav|mp3|m4a|aac|ogg)\b|audio/i;
/** An error that only comes from the fence. */
export const fromFence = (f) => ['console_error', 'console_warning', 'request_failed', 'web_audio_bypass'].includes(f.code) && ((FENCE.test(`${f.message} ${f.url || ''}`) && SOUND.test(`${f.message} ${f.url || ''}`)) || /^Failed to load resource: net::ERR_FAILED/.test(f.message || ''));

const PLAIN = { text_occluded: 'Text is covered by something else', text_overlap: 'Texts lie over each other', text_clipped: 'Text is cut off', clipped_text: 'Text is cut off', text_overflow: 'Text runs out of its box' };
/** The newest report of the check in a step's folder: { project, at, errors }. `project` is false when this is no HyperFrames project. */
export function read(dir) {
  if (!fs.existsSync(path.join(dir, 'index.html')) || !(fs.existsSync(path.join(dir, 'hyperframes.json')) || fs.existsSync(path.join(dir, '.hyperframes')))) return { project: false };
  const at = path.join(dir, '.hyperframes', 'artifacts', 'checks'); let files = [];
  try { files = fs.readdirSync(at).filter((n) => n.endsWith('.json')).map((n) => ({ f: path.join(at, n), t: fs.statSync(path.join(at, n)).mtimeMs })).sort((a, b) => b.t - a.t); } catch { /* never checked */ }
  const newest = files[0]; const report = newest && readJson(newest.f); if (!report || typeof report !== 'object') return { project: true, at: null, errors: [] };
  const errors = Object.entries(report).flatMap(([part, v]) => (Array.isArray(v?.findings) ? v.findings.filter((x) => x.severity === 'error' && !fromFence(x)).map((x) => ({ part, ...x })) : []));
  return { project: true, at: newest.t, errors, old: newest.t + 1000 < fs.statSync(path.join(dir, 'index.html')).mtimeMs };
}

const one = (x) => `- ${x.code}${x.time != null ? ` at ${Math.round(x.time * 10) / 10} s` : ''}: ${x.text ? `"${String(x.text).slice(0, 80)}" ` : ''}${x.selector || ''}${x.containerSelector ? `, covered by ${x.containerSelector}` : ''}. ${x.message || ''}${x.fixHint ? ` ${x.fixHint}` : ''}`;
/** What to send back to the agent, or null when the project is fine. */
export function toFix(c) {
  if (!c.project) return null;
  if (!c.at) return 'The HyperFrames check was not run on this project. Run it, fix every real error, then hand off again.';
  if (c.errors.length) return `The HyperFrames check still has ${c.errors.length} real error${c.errors.length > 1 ? 's' : ''}:\n${c.errors.slice(0, 20).map(one).join('\n')}\nFix only these, keep everything else as it is, run the check again, then write handoff.json as before.`;
  if (c.old) return 'index.html was changed after the last HyperFrames check. Run the check again, fix every real error, then write handoff.json as before.';
  return null;
}
/** The same for the user, in one line. */
export const said = (c) => { if (!c.errors?.length) return 'The last change was not checked for covered text.'; const by = new Map(); for (const x of c.errors) { const k = PLAIN[x.code] || 'Something in the layout is wrong'; by.set(k, [...(by.get(k) || []), x.time]); } return [...by].map(([k, t]) => { const l = [...new Set(t.filter((x) => x != null).map((x) => Math.round(x)))].sort((a, b) => a - b); return `${k}${l.length ? ` at ${l.slice(0, 4).join(', ')} s` : ''}.`; }).join(' '); };
