// Render tool step: turns the edit stage's HyperFrames project into the final MP4 on this Mac. No AI, no cost.
// Writes <slug>-1x.mp4 (the plain render), <slug>-final.mp4 (posted speed, -14 LUFS), cover.jpg and vo.mp3.
// Earlier exports are never overwritten: a re-render becomes -v2, -v3. A failed check does not stop the render, so there is
// always a video to look at; the problems are named in the summary.
// Exit 2 (no project, HyperFrames could not render it) hands the step to the renderer agent instead.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';

const dir = process.env.STAGE_DIR; const root = process.env.SUITE_ROOT; const runDir = process.env.RUN_DIR;
const inputs = JSON.parse(process.env.INPUTS || '{}'); const args = JSON.parse(process.env.STAGE_ARGS || '{}');
const readJson = (p, f = null) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return f; } };
const find = (re) => Object.entries(inputs).find(([k, p]) => re.test(k) || re.test(p))?.[1];
const fallback = (why) => { console.error(why); process.exit(2); };

const index = inputs['edit.index'] || find(/index\.html$/);
if (!index || !fs.existsSync(index)) fallback(`No HyperFrames project to render (${index || 'no index.html input'})`);
const project = path.dirname(index);

const run = readJson(path.join(runDir, 'run.json'), {});
const slug = String(run.title || run.pipelineId || 'reel').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).replace(/-+$/, '') || 'reel';
let v = 1; const suffix = () => (v > 1 ? `-v${v}` : '');
while ([`${slug}-1x${suffix()}.mp4`, `${slug}-final${suffix()}.mp4`].some((f) => fs.existsSync(path.join(dir, f)))) v += 1;
const oneX = path.join(dir, `${slug}-1x${suffix()}.mp4`); const final = path.join(dir, `${slug}-final${suffix()}.mp4`);

/** Run a command and pass on short progress lines (render bars redraw many times a second). */
const sh = (cmd, argv, cwd) => new Promise((resolve) => {
  const child = spawn(cmd, argv, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
  let tail = ''; let last = -10;
  const onData = (c) => {
    const t = c.toString(); tail = (tail + t).slice(-4000);
    const pct = Number((t.match(/(\d{1,3})(?:\.\d+)?%/g) || []).pop()?.replace('%', ''));
    if (Number.isFinite(pct) && pct >= last + 10) { last = pct; console.log(`Rendering: ${Math.floor(pct)}%`); }
  };
  child.stdout.on('data', onData); child.stderr.on('data', onData);
  child.on('error', (e) => resolve({ code: 1, tail: e.message })); child.on('close', (code) => resolve({ code, tail }));
});
const probe = (f) => { try { return JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height', '-of', 'json', f], { encoding: 'utf8' })); } catch { return null; } };
const clean = (t) => t.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/\s+/g, ' ').trim().slice(-400);

const cli = path.join(root, '.claude', 'skills', 'hyperframes', 'scripts', 'plugin-cli.mjs');
console.log(`Rendering ${path.relative(runDir, project)} to ${path.basename(oneX)}`);
const r = await sh('node', [cli, 'render', '-o', oneX, '--fps', '30', '--quality', args.quality || 'delivery', '.'], project);
const p1 = fs.existsSync(oneX) ? probe(oneX) : null;
if (r.code !== 0 || !p1) { fs.rmSync(oneX, { force: true }); fallback(`HyperFrames could not render the project: ${clean(r.tail) || `exit ${r.code}`}`); }

// Posted speed is 1.15x. The voice step normally delivers the voice at that pace and says so in `pace`; only a voice
// with no pace on record (an old run, or the user's own footage) is sped up here.
const voiceDir = find(/^voice\./) ? path.dirname(find(/^voice\./)) : null;
const pace = voiceDir ? { ...(readJson(path.join(voiceDir, 'pace.json')) || {}), ...(readJson(path.join(voiceDir, 'handoff.json'))?.pace || {}) } : {};
// The user kept 1x take (vo_1x.mp3, vo_joined_1x.wav) also means vo.wav was already sped up, even if the pace note is missing.
const has1x = !!voiceDir && fs.readdirSync(voiceDir).some((n) => /_1x\.(wav|mp3)$/i.test(n));
const paced = pace.atempo != null || Number(pace.effective_speedup) >= 1.1 || has1x;
const speed = paced ? 1 : 1.15;
const hasAudio = p1.streams.some((s) => s.codec_type === 'audio');
const af = [speed !== 1 ? `atempo=${speed}` : '', 'loudnorm=I=-14:TP=-1.5:LRA=11'].filter(Boolean).join(',');
const f = await sh('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', oneX,
  ...(speed !== 1 ? ['-vf', `setpts=PTS/${speed},fps=30`, '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p'] : ['-c:v', 'copy']),
  ...(hasAudio ? ['-af', af, '-ar', '48000', '-c:a', 'aac', '-b:a', '192k'] : []), '-movflags', '+faststart', final], dir);
const p2 = fs.existsSync(final) ? probe(final) : null;
if (f.code !== 0 || !p2) { fs.rmSync(final, { force: true }); console.error(`ffmpeg could not make the final file: ${clean(f.tail)}`); process.exit(1); }

const seconds = Number(p2.format.duration); const vid = p2.streams.find((s) => s.codec_type === 'video');
await sh('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(Math.min(1.2, seconds / 3)), '-i', final, '-frames:v', '1', '-q:v', '2', path.join(dir, 'cover.jpg')], dir);
const mp3 = find(/vo\.mp3$/); if (mp3 && fs.existsSync(mp3)) fs.copyFileSync(mp3, path.join(dir, 'vo.mp3'));

const val = readJson(inputs['validate.validation'] || find(/validation\.json$/) || '');
const failed = (Array.isArray(val?.checks) ? val.checks : []).filter((c) => c?.pass === false).map((c) => c.id);
const notes = [
  seconds > 180 ? `It is ${seconds.toFixed(0)} s, over the 180 s limit.` : '',
  vid && (vid.width !== 1080 || vid.height !== 1920) ? `It is ${vid.width}x${vid.height}, not 1080x1920.` : '',
  hasAudio ? '' : 'It has no sound.',
  failed.length ? `The check found problems: ${failed.join(', ')}.` : '',
].filter(Boolean);
const outputs = [final, oneX, path.join(dir, 'cover.jpg'), path.join(dir, 'vo.mp3')].filter((x) => fs.existsSync(x)).map((x) => path.basename(x));
fs.writeFileSync(path.join(dir, 'handoff.json'), JSON.stringify({
  status: 'ok', outputs, video: path.basename(final),
  summary: `Rendered ${path.basename(final)}: ${seconds.toFixed(1)} s, ${vid?.width}x${vid?.height}${speed !== 1 ? `, sped up ${speed}x` : ', already at posted speed'}. ${notes.join(' ')}`.trim(), questions: [],
}, null, 1));
console.log(`Done: ${path.basename(final)}, ${seconds.toFixed(1)} s`);
