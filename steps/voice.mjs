// Voice tool step: the whole script in ONE ElevenLabs "text to speech with timestamps" call, so audio and word
// times come back together (no per-beat takes, no Scribe pass). Then a pitch-preserving atempo to the user's pace.
// Exit 2 (no API key, API refused) hands the step to the voice-over agent instead.
// Inputs: script.beats (beats.json: [{id, vo_text}]). Outputs: vo.wav, vo.mp3, words.json, pace.json, spend.json.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { appSecret } from './lib/secrets.mjs';

const dir = process.env.STAGE_DIR;
const inputs = JSON.parse(process.env.INPUTS || '{}');
const args = JSON.parse(process.env.STAGE_ARGS || '{}');
const root = process.env.SUITE_ROOT;
const MODEL = args.model || 'eleven_v4';
const TARGET_WPM = args.targetWpm || 178;
const MAX_TEMPO = args.maxAtempo || 1.15;
const readJson = (p, f = null) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return f; } };
const write = (f, o) => fs.writeFileSync(path.join(dir, f), typeof o === 'string' ? o : JSON.stringify(o, null, 2));
const handoff = (o) => write('handoff.json', o);
const fallback = (why) => { console.error(why); process.exit(2); };

const prefs = readJson(path.join(root, '.studio', 'prefs.json'), {}) || {};
const VOICE = args.voice || prefs.voice?.id; // the voice chosen in Settings
if (!VOICE) { handoff({ status: 'needs_input', summary: 'No voice is chosen yet. Choose one in Settings, then start this step again.' }); process.exit(0); }

const key = await appSecret('elevenlabs', root);
if (!key) fallback('No ElevenLabs API key: add one on the Apps page (ElevenLabs, Use an API key)');

const beatsFile = inputs['script.beats'] || Object.values(inputs).find((p) => /beats\.json$/.test(p));
const beats = readJson(beatsFile, []);
if (!beats.length) { handoff({ status: 'failed', summary: `No beats found in ${beatsFile}` }); process.exit(1); }

// Join beats with a space; remember where each beat starts so every word keeps its beat id.
const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim();
let text = ''; const spans = [];
for (const b of beats) { const t = clean(b.vo_text ?? b.vo ?? b.text); if (!t) continue; if (text) text += ' '; spans.push({ id: b.id, from: text.length, to: text.length + t.length }); text += t; }
const budget = prefs.voiceBudget || 1200;
if (text.length > budget) {
  handoff({ status: 'needs_input', summary: `The voice-over is ${text.length} characters, about ${text.length} credits, over the ${budget}-credit budget. Raise the budget in Settings or shorten the script.` });
  process.exit(0);
}
console.log(`One ElevenLabs call: ${beats.length} beats, ${text.length} characters, model ${MODEL}`);

const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}/with-timestamps?output_format=mp3_44100_192`, {
  method: 'POST',
  headers: { 'xi-api-key': key, 'content-type': 'application/json' },
  body: JSON.stringify({ text, model_id: MODEL, ...(args.voiceSettings ? { voice_settings: args.voiceSettings } : {}) }),
});
if (!res.ok) fallback(`ElevenLabs refused the call (${res.status}): ${(await res.text()).slice(0, 300)}`);
const data = await res.json();
const al = data.alignment || data.normalized_alignment;
if (!data.audio_base64 || !al) fallback('ElevenLabs returned no audio or no timestamps');
fs.writeFileSync(path.join(dir, 'vo_1x.mp3'), Buffer.from(data.audio_base64, 'base64'));

// Characters to words. The alignment covers the text we sent, so character i maps to text position i.
const words = []; let cur = null;
for (let i = 0; i < al.characters.length; i++) {
  const ch = al.characters[i];
  if (/\s/.test(ch)) { if (cur) { words.push(cur); cur = null; } continue; }
  if (!cur) cur = { w: '', start: al.character_start_times_seconds[i], end: 0, pos: i };
  cur.w += ch; cur.end = al.character_end_times_seconds[i];
}
if (cur) words.push(cur);
const spoken = words.filter((w) => !/^\[.*\]$/.test(w.w)); // emotion tags like [warmly] are not spoken
const secs1x = spoken.length ? spoken.at(-1).end : 0;
const wpm1x = secs1x ? (spoken.length / secs1x) * 60 : TARGET_WPM;
const tempo = Math.min(MAX_TEMPO, Math.max(1, TARGET_WPM / wpm1x));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(dir, 'vo_1x.mp3'), '-af', `atempo=${tempo.toFixed(4)}`, '-ar', '48000', path.join(dir, 'vo.wav')]);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(dir, 'vo.wav'), '-b:a', '192k', path.join(dir, 'vo.mp3')]);
const r3 = (x) => Math.round(x * 1000) / 1000;
const beatAt = (pos) => (spans.find((s) => pos >= s.from && pos < s.to) || spans.at(-1))?.id;
write('words.json', spoken.map((w) => ({ w: w.w, start: r3(w.start / tempo), end: r3(w.end / tempo), beat: beatAt(w.pos) })));
write('words_1x.json', spoken.map((w) => ({ w: w.w, start: r3(w.start), end: r3(w.end), beat: beatAt(w.pos) })));
const secs = r3(secs1x / tempo);
const pace = { wpm_1x: Math.round(wpm1x), atempo: r3(tempo), wpm: Math.round(wpm1x * tempo), seconds: secs, words: spoken.length };
write('pace.json', pace);
write('spend.json', { service: 'ElevenLabs', voice_id: VOICE, model: MODEL, calls: 1, characters: text.length, credits_est: text.length, budget });
handoff({ status: 'ok', outputs: ['vo.wav', 'vo.mp3', 'words.json', 'pace.json', 'spend.json'], summary: `Voice-over in one ElevenLabs call: ${spoken.length} words, ${secs} s at ${pace.wpm} wpm (atempo ${pace.atempo}). About ${text.length} credits.`, pace });
console.log(`Done: ${secs} s, ${pace.wpm} wpm, about ${text.length} credits`);
