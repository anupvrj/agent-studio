// What the pages say instead of an agent's own notes. An agent writes for the next agent: file names, line codes, scores and
// settings. A user gets one or two short sentences, and the whole note stays one press away under "Technical details".
import { asText } from '../stages.js';

const NOTES = [
  /\b[\w-]+\.(?:json|md|png|jpe?g|webp|svg|py|mjs|js|html|css|wav|mp3|mp4|ya?ml|srt|txt)\b/i, // file names
  /(?:^|[\s(])[\w.-]+\/[\w./-]*/, /[`{}<>[\]_*~]|\/\/|=>|->/, // paths and code
  /\b(?:[a-z]\d{1,2}[a-z]?|F\d+|[A-Z]\d{1,2}|v\d+)\b/, // b02, s15, F10, v3
  /\b(?:LUFS|dBTP|dB|LRA|kHz|fps|px|ms|atempo|loudnorm|ffmpeg|sidechain|stems?|SFX|VO|WPM|lint|props?|specs?|HTML|CSS|JSON|hex)\b/i, /#\d+|#[0-9a-f]{3,8}\b/i, /\d+(?:\.\d+)?x\b|\d+\s*[x×]\s*\d+/i,
  /\b(?:handoff|hookscore|outputs?|exceeds|validation|compiler|compiled?|snapshot|manifest|schema|component|template|retime|storyboard stage|stage|shell|scribe|whisper|demucs|eleven_v\d|scored?|beats?|budget|outlier|single-source|preflight|dry-run|spine|cue|scenes run|not measured|measured)\b/i,
  /\b(?:the brief said|per the brief|the user's|the user is|the user must|the user attaches|the user has|for the user\b)/, // written about the user, not to them
];
/** Files a project page lists: the work itself, not caches, tool folders or what the agents write for each other. */
export const isWork = (rel) => !rel.split('/').some((x) => x.startsWith('.') || /^(?:node_modules|__pycache__|cache|tmp|snapshots|previous)$/i.test(x)) && !/(?:^|\/)(?:handoff|validation|hyperframes|check|meta)\.json$|(?:^|\/)prompt\.md$|\.(?:log|bak|lock|tmp|map)$|(?:^|\/)err\.txt$/i.test(rel);

const sentences = (t) => String(t || '').split(/\n+|(?<=[.!?])\s+(?=["'“‘(]?[A-Z0-9])/).map((x) => x.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').replace(/\*\*|__|`/g, '').trim()).filter(Boolean);

/** One or two sentences a user can read, at most `max` letters, from a note written for the user. null when only details for other agents are left. */
export function brief(note, max = 180) {
  const out = []; let n = 0;
  for (const raw of sentences(asText(note))) {
    const x = raw.replace(/\s*\([^()]*\)/g, '').replace(/\s+([.,!?])/g, '$1').trim();
    if (x.length < 12 || x.length > max || NOTES.some((re) => re.test(x)) || /[:;,]$/.test(x)) continue;
    if (n + x.length > max || out.length === 2) break;
    out.push(/[.!?]["'”’]?$/.test(x) ? x : `${x}.`); n += x.length + 1;
  }
  return out.length ? out.join(' ') : null;
}

/** What each step makes, for a step whose own note has nothing for a user. */
const MADE = {
  breakdown: 'Your reference video was taken apart: its shots, its sound and its pace.', hooks: 'Openings that hold people, with ideas for this video.', style: 'The colours, letters and movement this video follows.', research: 'What is true about your topic, with where it comes from.',
  intake: 'Your footage was read and cleaned up.', transcribe: 'What is said in your footage, word by word.', cut: 'Your footage without the pauses and slips.', script: 'The words of the video, line by line.', voice: 'The recorded voice.', look: 'How the video will look.',
  storyboard: 'Every scene of the video, in order.', overlays: 'The words and pictures over your footage.', assets: 'The photos and clips for the scenes.', retime: 'The scenes now follow the voice.', sound: 'The music and the effects.', mix: 'Voice, music and effects together.',
  custom: 'The scenes made only for this video.', edit: 'The whole video, ready to change in the editor.', validate: 'The video was checked before it is rendered.', render: 'The finished video.', thumbnails: 'Covers for the video.', publish: 'The caption and hashtags.',
};
export const made = (id) => MADE[id] || 'This part is ready.';

/** Why a step stopped, for a user. The real error stays in `error`, for the technical details. */
export function whyStopped(error, { signedOut } = {}) {
  const e = String(asText(error) || '').trim();
  if (signedOut || /not logged in|log ?in again|\/login|signed out|unauthori[sz]ed|authentication/i.test(e)) return 'Your AI needs you to sign in again. Nothing that is done is lost.';
  if (/connection kept dropping|ECONN|ENOTFOUND|network|socket|timed? ?out/i.test(e) && !/took longer than/i.test(e)) return 'The internet connection kept dropping. Try again when it is back.';
  if (/usage limit|rate.?limit|out of (?:credits|quota)|quota|too many requests|\b429\b|overloaded/i.test(e)) return 'Your AI has no room left right now. Try again in a while, or choose another model.';
  if (/earlier stage did not finish/i.test(e)) return 'A step before it did not finish.';
  if (/ENOSPC|no space left/i.test(e)) return 'This computer has no free space left. Make some room, then try again.';
  if (/^Stopped: it took longer than/.test(e) || /^It was stopped before it was finished/.test(e)) return e.replace(/ Press Try again\.?$/, '');
  if (/no video file was made/i.test(e)) return 'It ended without a video file.';
  if (/^(?:Agent|Step) reported:/i.test(e)) return 'The agent could not finish this part.';
  if (/missing outputs?/i.test(e)) return 'It ended before everything was made. Trying again usually helps.';
  if (/exited with code|\bcode \d+\b|spawn |ENOENT|EPIPE|killed/i.test(e)) return 'The program stopped by itself. Nothing that is done is lost.';
  return brief(e) || 'Something went wrong while it worked. Nothing that is done is lost.';
}

const NAMES = [[/\bch(?:ad|at|ap)\s*-?\s*g\.?\s?p\.?\s?t\b/gi, 'ChatGPT'], [/\bopen\s?ai\b/gi, 'OpenAI'], [/\binsta(?:gram)?\b/gi, 'Instagram'], [/\byou\s?tube\b/gi, 'YouTube'], [/\blinked\s?in\b/gi, 'LinkedIn'], [/\bgemini\b/gi, 'Gemini'], [/\bclaude\b/gi, 'Claude'], [/\bai\b/gi, 'AI'], [/\bagi\b/gi, 'AGI'], [/\bgpt\b/gi, 'GPT']];
const THING = '(?:video|reel|short|clip|script|hooks?|explainer|post)s?';
const ASK = new RegExp(`^.{0,70}?\\b${THING}\\b(?:[^.!?]{0,24}?\\b(?:about|on|explaining|regarding|for a (?:reel|video) about))\\s+`, 'i');
const LEAD = /^(?:(?:hey|hi|hello|ok(?:ay)?|so|please|pls|yes|now)\b[\s,.!]*)*(?:(?:can|could|would) you (?:please )?|(?:i|we)(?:'d| would)? (?:want|need|like|wanna)(?: to)?\s*|let'?s )?(?:(?:design|make|create|build|do|write|generate|prepare|plan|explain|tell)\s+(?:me\s+)?(?:about\s+)?)?/i;
/** A short name from a first message: the topic, without "Hey I want to make a video on", and with known names spelled right. '' when nothing is left. */
export function topicOf(text) {
  let t = String(text || '').split('\n').map((l) => l.trim()).find(Boolean) || '';
  t = t.replace(/https?:\/\/\S+/g, '').replace(/^\W*\d+:\d\d\s*(?:[-–]\s*\d+:\d\d)?\s*\]?\s*/, '').replace(/\s+/g, ' ').trim();
  t = (ASK.test(t) ? t.replace(ASK, '') : t.replace(LEAD, '')).replace(/^(?:the|this|a|an) (?:topic|subject|idea) (?:of|about)\s+/i, '').split(/[.!?:](?:\s|$)|\s[-–|]\s|, /)[0].replace(/["“”[\]()]/g, '').trim();
  for (const [re, x] of NAMES) t = t.replace(re, x);
  const words = t.split(' ').filter(Boolean); if (!words.length || t.length < 3 || /^the hook\b/i.test(t)) return '';
  if (/^(?:this|it|that|my attached|the attached|attached|learn)\b/i.test(t)) return ''; // says nothing without the rest
  let out = ''; for (const w of words) { if (`${out} ${w}`.length > 48) break; out = `${out} ${w}`.trim(); }
  out = out.replace(/\s+(?:and|or|the|a|an|of|on|to|for|in|with|about)$/i, '').trim();
  return out.charAt(0).toUpperCase() + out.slice(1);
}
