// Small shared facts about pipeline stages: plain names, what each approval gate approves, which stages ask the user
// something, which one renders the video, and which errors are only a bad connection.
import fs from 'node:fs';
import path from 'node:path';
import { readJson } from './util.js';

export const LABEL = { breakdown: 'reference breakdown', hooks: 'hook analysis', style: 'style analysis', research: 'research', script: 'script', voice: 'voice-over', look: 'look', storyboard: 'scene plan', overlays: 'overlays', cut: 'cut', assets: 'stock assets', retime: 'scene timing', sound: 'music and sound', mix: 'audio mix', custom: 'custom scenes', edit: 'video build', validate: 'checks', thumbnails: 'cover', render: 'render', publish: 'caption and post' };
/** Agents write "ok" when they are done, and now and then another word for it. */
export const saysOk = (status) => /^(ok|okay|done|success|successful|complete|completed|finished)$/i.test(String(status || '').trim());
/** What an agent wrote as its summary, as text. Some write a list of lines, or an object: joined with new lines, never glued together. */
export const asText = (x) => (x == null ? undefined : typeof x === 'string' ? x : Array.isArray(x) ? x.map(asText).filter(Boolean).join('\n') : typeof x === 'object' ? Object.values(x).map(asText).filter(Boolean).join('\n') : String(x));
/** A step's handoff.json with a summary that is text, or null. */
export const readHandoff = (dir) => { const h = readJson(path.join(dir, 'handoff.json')); return h && typeof h === 'object' && 'summary' in h ? { ...h, summary: asText(h.summary) } : h; };
export const nameOf = (s) => LABEL[s.id] || s.id;

const word = (x) => (typeof x === 'string' ? x : x && typeof x === 'object' ? x.label || x.text || x.title || x.value || '' : x == null ? '' : String(x)).trim();
const NO_WORDS = 'This step stopped to ask you something, but did not write the question down. Tell it what to do next.';
/** The questions of a step that asks, always with their words and choices, however the agent wrote them: [{ id, text, options }]. */
export function questionsOf(s) {
  const out = (Array.isArray(s.questions) ? s.questions : s.questions ? [s.questions] : []).map((q, i) => {
    if (typeof q === 'string') return { id: `q${i}`, text: q.trim(), options: [] };
    const options = [q?.options, q?.choices, q?.answers].find(Array.isArray) || [];
    return { id: `q${i}`, ...q, text: word(q?.text) || word(q?.question) || word(q?.title) || word(q?.prompt), options: options.map(word).filter(Boolean) };
  }).filter((q) => q.text || q.options.length);
  const rest = asText(s.say) || asText(s.summary) || NO_WORDS;
  if (!out.length) return [{ id: 'q0', text: rest, options: [] }];
  return out.map((q) => (q.text ? q : { ...q, text: rest }));
}

/** The stage asked the user a question and waits for the answer. Older runs saved this as failed + needsInput. */
export const isAsking = (s) => s.status === 'needs_input' || (s.status === 'failed' && !!s.needsInput);
/** Waiting for the user in any way: an approval or an answer. */
export const waitsForA = (s) => s.status === 'waiting_approval' || isAsking(s);
export const isRender = (s) => /(^|-)render(-|$)/.test(s.id);
/** A stage that only checks the video. If it fails, there is still a video worth rendering. */
export const isCheck = (run, s) => s.id === 'validate' || !!run.pipeline?.stages.find((x) => x.id === s.id)?.outputs?.some((o) => o.file === 'validation.json');

// A gate sits in front of a stage, but what the user approves is the work of an earlier one. `from` is that work,
// `targets` are the steps "Ask for changes" can go to (first = default).
const GATES = {
  script: { what: 'the research and hooks', ok: 'Approve the research and write the script', from: ['research', 'hooks'], targets: { research: 'The research', hooks: 'The hooks' } },
  voice: { what: 'the script', ok: 'Approve the script and record the voice', from: ['script'], spend: 'This records your voice-over with ElevenLabs and uses credits.' },
  storyboard: { what: 'the look', ok: 'Approve this look and plan the scenes', from: ['look'] },
  retime: { what: 'the look and storyboard', ok: 'Approve the storyboard and build the scenes', from: ['look'] },
  overlays: { what: 'the cut', ok: 'Approve the cut and design the overlays', from: ['cut'] },
  edit: { what: 'the full audio', ok: 'Approve the audio and build the video', from: ['mix'], targets: { mix: 'The volume balance', sound: 'The music or sound effects', voice: 'The voice-over (uses ElevenLabs credits)' } },
  publish: { what: 'the video and cover', ok: 'Approve the video and write the post draft', from: ['render', 'thumbnails'], targets: { edit: 'The video', thumbnails: 'The cover' } },
  install: { what: 'the new style', ok: 'Approve and install the style' },
};

/** What the gate in front of stage `s` approves: { what, ok, spend, from: [ids], targets: [{ id, label }] }. */
export function gateInfo(run, s) {
  const g = GATES[s.id] || {};
  const has = (id) => run.stages.find((x) => x.id === id && !x.skipped);
  const done = s.needs.map(has).filter((x) => x?.status === 'done').map((x) => x.id);
  const own = (g.from || []).filter((id) => done.includes(id));
  const from = own.length ? own : done;
  const known = own.length || !g.from;
  const what = (known && g.what) || (from.length ? `the ${from.map((id) => LABEL[id] || id).join(', ').replace(/, ([^,]*)$/, ' and $1')}` : 'the brief');
  const ok = (known && g.ok) || `Approve ${what} and start ${LABEL[s.id] || s.id}`;
  const listed = Object.entries(g.targets || {}).filter(([id]) => has(id)).map(([id, label]) => ({ id, label }));
  const targets = known && listed.length ? listed : [...from].reverse().map((id) => ({ id, label: LABEL[id] || id }));
  return { what, ok, spend: g.spend, from, targets };
}

const VIDEO = /\.(mp4|mov|webm)$/i;
/** The video a render stage made: the named final file, else the newest one. Ignores files older than `since`. */
export function findVideo(dir, since) {
  const min = since ? Date.parse(since) - 1000 : 0;
  const files = [];
  for (const sub of ['', 'renders', 'exports']) {
    let names = []; try { names = fs.readdirSync(path.join(dir, sub)); } catch { continue; }
    for (const n of names.filter((x) => VIDEO.test(x))) {
      const st = fs.statSync(path.join(dir, sub, n));
      if (st.isFile() && st.size > 0 && st.mtimeMs >= min) files.push({ file: path.join(sub, n), size: st.size, mtime: st.mtimeMs });
    }
  }
  const named = readJson(path.join(dir, 'handoff.json'))?.video;
  const rank = (f) => (f.file === named ? 0 : /final/i.test(f.file) ? 1 : /1x|draft|preview/i.test(f.file) ? 3 : 2);
  return files.sort((a, b) => rank(a) - rank(b) || b.mtime - a.mtime)[0] || null;
}

const NETWORK = /ENOTFOUND|EAI_AGAIN|ECONNRESET|ECONNREFUSED|ECONNABORTED|ETIMEDOUT|ENETDOWN|ENETUNREACH|EHOSTUNREACH|EPIPE|socket hang up|fetch failed|network error|can.t reach the API|connection (lost|error|reset|closed|refused|timed out)|API Error:? \(?5\d\d\b|overloaded|internal server error|request timed out/i;
const NOT_NETWORK = /not logged in|usage limit|hit your limit|budget|credit balance|invalid api key/i;
/** True for errors that go away by themselves: DNS, dropped connections, an overloaded API. */
export const isNetworkError = (text) => NETWORK.test(text || '') && !NOT_NETWORK.test(text || '');
/** Waits before automatic retry 1, 2, 3 (ms). */
export const RETRY_DELAYS = (process.env.STUDIO_RETRY_DELAYS_MS || '20000,60000,180000').split(',').map(Number).filter((n) => n >= 0);

/** Move an earlier attempt's result files into previous/, so they are never read as this attempt's. Outputs stay for reuse. */
export function setAsideHandoff(dir) {
  const old = ['handoff.json', 'validation.json'].filter((f) => fs.existsSync(path.join(dir, f)));
  if (!old.length) return false;
  const to = path.join(dir, 'previous', new Date().toISOString().replace(/[:.]/g, '-'));
  fs.mkdirSync(to, { recursive: true });
  for (const f of old) fs.renameSync(path.join(dir, f), path.join(to, f));
  return true;
}
