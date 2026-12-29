// Retime tool step: snap every storyboard scene to the real voice-over word times. Pure arithmetic, no AI.
// Scenes are grouped by beat; a beat spans its first to its last spoken word (to the next beat's first word),
// and the beat's scenes share that span in the proportions the director planned. A scene may name a cue word
// (cue_word / on_word) to start exactly on it. Animation times inside a scene (moves[].at, key_frames[].at,
// camera beats) are scaled with the scene. Exit 2 when the storyboard has no beat ids (the agent then does it).
import fs from 'node:fs'; import path from 'node:path';
const dir = process.env.STAGE_DIR; const inputs = JSON.parse(process.env.INPUTS || '{}');
const find = (re) => Object.entries(inputs).find(([k, p]) => re.test(k) || re.test(p))?.[1];
const sbFile = inputs['director.storyboard'] || inputs['storyboard.storyboard'] || find(/storyboard\.json$/);
const wordsFile = inputs['voice.words'] || find(/words\.json$/);
const sb = JSON.parse(fs.readFileSync(sbFile, 'utf8')); const words = JSON.parse(fs.readFileSync(wordsFile, 'utf8'));
const scenes = sb.scenes || [];
if (!scenes.length || scenes.some((s) => !s.beat)) { console.error('Storyboard scenes have no beat ids'); process.exit(2); }
const r3 = (x) => Math.round(x * 1000) / 1000;
const norm = (w) => String(w).toLowerCase().replace(/[^a-z0-9']/g, '');
const beatsInOrder = [...new Set(words.map((w) => w.beat))];
const total = words.at(-1).end + 0.35; // a short tail after the last word
const win = {};
beatsInOrder.forEach((b, i) => {
  const ws = words.filter((w) => w.beat === b);
  const next = beatsInOrder[i + 1] ? words.find((w) => w.beat === beatsInOrder[i + 1]).start : total;
  win[b] = { start: i === 0 ? 0 : ws[0].start, end: next, words: ws };
});
const missing = [...new Set(scenes.map((s) => s.beat))].filter((b) => !win[b]);
if (missing.length) { console.error(`No spoken words for beats ${missing.join(', ')}`); process.exit(2); }
const scale = (obj, f) => { // scale times relative to the scene start
  for (const m of obj.moves || []) if (typeof m.at === 'number') m.at = r3(m.at * f);
  for (const k of obj.key_frames || []) if (typeof k.at === 'number') k.at = r3(k.at * f);
};
const byBeat = {};
for (const s of scenes) (byBeat[s.beat] ||= []).push(s);
for (const [b, list] of Object.entries(byBeat)) {
  const w = win[b]; const span = w.end - w.start;
  const planned = list.map((s) => Math.max(0.3, s.seconds || (s.end - s.start) || 1));
  const sum = planned.reduce((a, x) => a + x, 0);
  let t = w.start;
  list.forEach((s, i) => {
    const old = (s.end - s.start) || planned[i];
    let start = t;
    const cue = s.cue_word || s.on_word;
    if (cue && i > 0) { const hit = w.words.find((x) => norm(x.w) === norm(cue) && x.start >= t - 0.05); if (hit) start = hit.start; }
    if (i > 0) list[i - 1].end = r3(start), list[i - 1].seconds = r3(start - list[i - 1].start);
    s.start = r3(start);
    s.end = r3(i === list.length - 1 ? w.end : start + span * (planned[i] / sum));
    s.seconds = r3(s.end - s.start);
    t = s.end;
    s._scale = old;
  });
}
for (const s of scenes) {
  const f = s._scale ? s.seconds / s._scale : 1; delete s._scale;
  scale(s, f); for (const l of s.layers || []) scale(l, f);
  s.words = words.filter((w) => w.start >= s.start - 0.01 && w.start < s.end).map((w) => w.w).join(' ');
}
sb.duration = r3(total); sb.timing = { ...(sb.timing || {}), source: 'words.json', retimed: new Date().toISOString() };
fs.writeFileSync(path.join(dir, 'storyboard.json'), JSON.stringify(sb, null, 1));
const short = scenes.filter((s) => s.seconds < 0.6).map((s) => s.id);
fs.writeFileSync(path.join(dir, 'handoff.json'), JSON.stringify({ status: 'ok', summary: `Snapped ${scenes.length} scenes to the voice-over: ${sb.duration} s total.${short.length ? ` Very short scenes: ${short.join(', ')}.` : ''}` }, null, 1));
console.log(`Retimed ${scenes.length} scenes to ${sb.duration} s`);
