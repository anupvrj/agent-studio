// ffmpeg and ffprobe work for the pages: length, sound waves, small pictures, and the mix at other volumes.
// Everything is kept in .studio/cache, named after the file, its size and its time. Nothing is written into a project here
// except by remix() and splice(), which write only where the caller says.
import fs from 'node:fs';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { P, HttpError, readJson, writeJson, sha } from '../util.js';

const CACHE = path.join(P.studio, 'cache');
const keyOf = (file, extra = '') => { const st = fs.statSync(file); return sha(`${file}|${st.size}|${st.mtimeMs}|${extra}`); };
const run = (bin, args, opts = {}) => new Promise((resolve, reject) => execFile(bin, args, { maxBuffer: 64 * 1024 * 1024, timeout: 300000, ...opts }, (e, stdout, stderr) => (e ? reject(new HttpError(500, `${bin} could not do this: ${String(stderr || e.message).trim().split('\n').slice(-2).join(' ').slice(0, 300)}`)) : resolve({ stdout, stderr: String(stderr) }))));

// The same file is asked for by several pages at once: do the work only once.
const doing = new Map();
const once = (k, fn) => { if (!doing.has(k)) doing.set(k, fn().finally(() => doing.delete(k))); return doing.get(k); };

/** { duration, width, height } of a sound or video file, or null when it can not be read. */
export function probe(file) {
  let key; try { key = keyOf(file); } catch { return Promise.resolve(null); }
  const hit = probed(file); if (hit) return Promise.resolve(hit);
  return once(`probe-${key}`, async () => {
    try {
      const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height', '-of', 'json', file], { timeout: 20000 });
      const j = JSON.parse(stdout); const v = (j.streams || []).find((s) => s.codec_type === 'video');
      const out = { duration: Math.round((Number(j.format?.duration) || 0) * 1000) / 1000 || null, width: v?.width || null, height: v?.height || null };
      seen.set(key, out); writeJson(path.join(CACHE, 'probe', `${key}.json`), out);
      return out;
    } catch { return null; }
  });
}
const seen = new Map();
/** What probe() already found out, without starting anything. */
export function probed(file) {
  let key; try { key = keyOf(file); } catch { return null; }
  if (!seen.has(key)) { const x = readJson(path.join(CACHE, 'probe', `${key}.json`)); if (x) seen.set(key, x); }
  return seen.get(key) || null;
}

/** Loudest point of each of `n` equal parts of a sound, 0 to 1. */
export function peaks(file, n = 400) {
  const key = keyOf(file, `peaks-${n}`); const at = path.join(CACHE, 'peaks', `${key}.json`);
  const hit = readJson(at); if (hit) return Promise.resolve(hit);
  return once(at, () => new Promise((resolve, reject) => {
    const child = spawn('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], { stdio: ['ignore', 'pipe', 'pipe'] });
    const parts = []; let err = '';
    child.stdout.on('data', (c) => parts.push(c)); child.stderr.on('data', (c) => { err += c; });
    child.on('error', (e) => reject(new HttpError(500, `ffmpeg is not here: ${e.message}`)));
    child.on('close', (code) => {
      const buf = Buffer.concat(parts); const total = Math.floor(buf.length / 2);
      if (code !== 0 || !total) return reject(new HttpError(500, `Could not read the sound: ${err.trim().slice(0, 200) || 'it is empty'}`));
      const out = [];
      for (let i = 0; i < n; i += 1) {
        let max = 0; const to = Math.floor(((i + 1) * total) / n);
        for (let k = Math.floor((i * total) / n); k < to; k += 1) { const v = Math.abs(buf.readInt16LE(k * 2)); if (v > max) max = v; }
        out.push(Math.round((max / 32768) * 1000) / 1000);
      }
      writeJson(at, out); resolve(out);
    });
  }));
}

/** A small jpg of a picture (or of a frame of a video). Returns its path. */
export function thumb(file, width = 360, at = 0) {
  const w = Math.min(1080, Math.max(40, Math.round(width))); const key = keyOf(file, `w${w}t${at}`);
  const out = path.join(CACHE, 'thumbs', `${key}.jpg`);
  if (fs.existsSync(out)) return Promise.resolve(out);
  return once(out, async () => {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const tmp = `${out}.${process.pid}.jpg`;
    await run('ffmpeg', ['-v', 'error', '-y', ...(at ? ['-ss', String(at)] : []), '-i', file, '-frames:v', '1', '-vf', `scale=${w}:-2`, '-q:v', '4', tmp], { timeout: 60000 });
    fs.renameSync(tmp, out); return out;
  });
}

const round = (x, d = 1) => (Number.isFinite(x) ? Math.round(x * 10 ** d) / 10 ** d : null);
export async function loudness(file) {
  const { stderr } = await run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-']);
  const end = stderr.slice(stderr.lastIndexOf('Summary:'));
  const n = (re) => round(Number(re.exec(end)?.[1]));
  return { lufs: n(/I:\s+(-?[\d.]+) LUFS/), true_peak: n(/Peak:\s+(-?[\d.]+) dBFS/), lra: n(/LRA:\s+(-?[\d.]+) LU/) };
}

/** Stems at new volumes, plus the full mix at -14 LUFS, in `dir`. tracks: [{ name, from, to, db }]. Local ffmpeg, free. */
export async function remix({ dir, tracks, mix = 'mix_preview.wav', target = { lufs: -14, true_peak: -1.5 } }) {
  const tmp = fs.mkdtempSync(path.join(dir, '.remix-'));
  try {
    const made = [];
    for (const [i, t] of tracks.entries()) {
      const out = path.join(tmp, `${i}.wav`);
      await run('ffmpeg', ['-v', 'error', '-y', '-i', t.from, '-af', `volume=${t.db}dB`, '-c:a', 'pcm_s24le', out]);
      made.push({ out, to: t.to });
    }
    const inputs = made.flatMap((m) => ['-i', m.out]);
    const sum = `${made.map((_, i) => `[${i}:a]`).join('')}amix=inputs=${made.length}:normalize=0:duration=first:dropout_transition=0`;
    const norm = `loudnorm=I=${target.lufs}:TP=${target.true_peak}:LRA=11`;
    const { stderr } = await run('ffmpeg', ['-hide_banner', '-nostats', ...inputs, '-filter_complex', `${sum},${norm}:print_format=json`, '-f', 'null', '-']);
    const m = JSON.parse(stderr.slice(stderr.lastIndexOf('{'), stderr.lastIndexOf('}') + 1));
    if (!Number.isFinite(Number(m.input_i))) throw new HttpError(400, 'These volumes leave no sound at all.');
    const file = path.join(tmp, `mix${path.extname(mix)}`);
    await run('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', `${sum},${norm}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`,
      '-ar', '48000', ...(/\.wav$/i.test(mix) ? ['-c:a', 'pcm_s24le'] : ['-b:a', '192k']), file]);
    const loud = await loudness(file); const p = await probe(file);
    // Everything worked: only now do the project's files change.
    for (const x of made) fs.renameSync(x.out, x.to);
    fs.renameSync(file, path.join(dir, mix));
    return { ...loud, duration_s: p?.duration };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

/** `base` with the part [from, to] replaced by the part [from, to] of another recording. Written to `out`. */
export async function splice({ base, from, to, take, takeFrom, takeTo, out }) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=sample_rate,channels', '-of', 'json', base]);
  const st = JSON.parse(stdout).streams[0]; const total = (await probe(base))?.duration || to;
  const same = `aresample=${st.sample_rate},aformat=sample_fmts=s16:channel_layouts=${st.channels === 1 ? 'mono' : 'stereo'}`;
  const cut = (i, a, b, name) => { const d = b - a; const f = Math.min(0.008, d / 4); return `[${i}:a]${same},atrim=${a}:${b},asetpts=PTS-STARTPTS,afade=t=in:d=${f},afade=t=out:st=${Math.max(0, d - f)}:d=${f}[${name}]`; };
  const parts = [];
  if (from > 0.02) parts.push(cut(0, 0, from, 'a'));
  parts.push(cut(1, takeFrom, takeTo, 'b'));
  if (total - to > 0.02) parts.push(cut(0, to, total, 'c'));
  const names = parts.map((x) => /\[(\w)\]$/.exec(x)[0]).join('');
  const tmp = `${out}.${process.pid}.tmp${path.extname(out)}`;
  await run('ffmpeg', ['-v', 'error', '-y', '-i', base, '-i', take, '-filter_complex', `${parts.join(';')};${names}concat=n=${parts.length}:v=0:a=1[o]`, '-map', '[o]', '-c:a', 'pcm_s16le', tmp]);
  fs.renameSync(tmp, out);
}
export const toMp3 = (from, to) => run('ffmpeg', ['-v', 'error', '-y', '-i', from, '-b:a', '192k', to]);
/** A cover as jpg, 1080 wide at most. */
export const toJpg = (from, to) => run('ffmpeg', ['-v', 'error', '-y', '-i', from, '-frames:v', '1', '-q:v', '2', to]);

const tiny = new Map();
/** A picture as 24 x 24 grey points, to see which of some pictures another one was made from. */
function points(file) {
  const key = keyOf(file, 'points'); if (tiny.has(key)) return tiny.get(key); if (tiny.size > 300) tiny.clear();
  const p = new Promise((ok) => execFile('ffmpeg', ['-v', 'error', '-i', file, '-frames:v', '1', '-vf', 'scale=24:24:flags=area,format=gray', '-f', 'rawvideo', '-'], { encoding: 'buffer', timeout: 20000 }, (e, out) => ok(!e && out.length === 576 ? out : null)));
  tiny.set(key, p); return p;
}
/** The one of `list` that shows the same picture as `file`, also when it was saved in another format. Null when none is clearly the same. */
export async function sameAs(file, list) {
  const a = await points(file); if (!a) return null; const l = [];
  for (const f of list) { const b = await points(f); if (b) l.push({ f, d: a.reduce((n, x, i) => n + Math.abs(x - b[i]), 0) / a.length }); }
  l.sort((x, y) => x.d - y.d); return l[0]?.d < 2.5 && (l.length < 2 || l[1].d > l[0].d * 2 + 0.5) ? l[0].f : null;
}

/** One part of a sound as a small mp3, kept in the cache. */
export function clip(file, start, end) {
  const key = keyOf(file, `clip${start}-${end}`); const out = path.join(CACHE, 'clips', `${key}.mp3`);
  if (fs.existsSync(out)) return Promise.resolve(out);
  return once(out, async () => {
    fs.mkdirSync(path.dirname(out), { recursive: true }); const tmp = `${out}.${process.pid}.mp3`;
    await run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-af', `atrim=${Math.max(0, start)}:${end},asetpts=PTS-STARTPTS`, '-b:a', '128k', tmp], { timeout: 60000 });
    fs.renameSync(tmp, out); return out;
  });
}
