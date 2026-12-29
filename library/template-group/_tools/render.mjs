#!/usr/bin/env node
// node library/template-group/_tools/render.mjs [ids...] [--jobs 4] [--force]
// Renders each template once at 12 fps with the pinned HyperFrames CLI, then cuts frames/01..06.png and preview.gif from it.
// Finished folders have a render.json with ok:true and are skipped on the next run. No AI, no credits.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process';
import { nodeBin } from '../../../steps/lib/node.mjs';
const G = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const a = process.argv.slice(2);
const jobs = Math.min(4, +(a[a.indexOf('--jobs') + 1] || 4) || 4); const force = a.includes('--force'); const ids = a.filter((x, i) => !x.startsWith('--') && a[i - 1] !== '--jobs');
const PATH = `${nodeBin()}:${process.env.PATH}`; const env = { ...process.env, PATH, HYPERFRAMES_NO_TELEMETRY: '1', BROWSER: 'none', HF_NO_BROWSER: '1', HYPERFRAMES_RENDER_LOCK: 'off' };
const CSS = JSON.parse(fs.readFileSync(path.join(G, '_tools/preview-css.json'), 'utf8')); // backdrops for transparent overlays, used only in the preview
const J = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const run = (cmd, args, cwd, ms = 240000) => new Promise((res) => { const p = spawn(cmd, args, { cwd, env, detached: true }); let o = ''; const add = (d) => { o = (o + d).slice(-6000); }; p.stdout.on('data', add); p.stderr.on('data', add);
  const t = setTimeout(() => { o += '\nTIMEOUT'; try { process.kill(-p.pid, 'SIGKILL'); } catch {} }, ms); p.on('close', (code) => { clearTimeout(t); res({ code, o }); }); p.on('error', (e) => { clearTimeout(t); res({ code: 1, o: String(e) }); }); });
const all = fs.readdirSync(G).filter((d) => fs.existsSync(path.join(G, d, 'template.json')) && fs.existsSync(path.join(G, d, 'design.html')));
const todo = (ids.length ? ids : all).filter((id) => force || !J(path.join(G, id, 'render.json'))?.ok); const total = todo.length; let n = 0; const bad = []; const T0 = Date.now();
async function one(id) { const dir = path.join(G, id); const m = J(path.join(dir, 'template.json')); const mp4 = path.join(dir, '.r.mp4'); const t0 = Date.now(); const end = Math.min(m.duration, 24);
  fs.rmSync(mp4, { force: true }); const css = CSS[id.replace(/^hf-/, '')]; const page = css ? '_preview.html' : 'design.html';
  if (css) fs.writeFileSync(path.join(dir, page), fs.readFileSync(path.join(dir, 'design.html'), 'utf8').replace(/<\/head>/i, `<style>${css}</style></head>`));
  const args = ['-y', 'hyperframes@0.10.58', 'render', '-c', page, '--no-wait', '-w', '1', '--fps', '12', '-q', 'draft', '--quiet', '-o', '.r.mp4', ...(m.duration > 24 || m.tags?.includes('caption') || m.category === 'caption' && m.compile_id ? ['--end', String(end)] : [])];
  let r = await run('npx', args, dir); if (!fs.existsSync(mp4)) r = await run('npx', args, dir);
  fs.rmSync(path.join(dir, '_preview.html'), { force: true }); if (!fs.existsSync(mp4)) return { ok: false, error: r.o.replace(/\[WARN\][^\n]*\n/g, '').slice(-700) };
  const pr = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4], dir); const d = parseFloat(pr.o) || end;
  const W = m.width > m.height ? 960 : 540; fs.mkdirSync(path.join(dir, 'frames'), { recursive: true });
  for (const f of fs.readdirSync(path.join(dir, 'frames'))) if (/^\d\d\.png$/.test(f)) fs.rmSync(path.join(dir, 'frames', f));
  const at = [0.08, 0.25, 0.42, 0.6, 0.78, 0.94].map((k) => +(Math.min(d * k, d - 0.1)).toFixed(2));
  for (const [i, t] of at.entries()) await run('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(t), '-i', mp4, '-frames:v', '1', '-vf', `scale=${W}:-2`, `frames/0${i + 1}.png`], dir);
  const speed = +Math.min(2, Math.max(1, d / 3)).toFixed(2); const gw = m.width > m.height ? 480 : 360;
  // long scenes play at up to 2x; start late when the scene opens empty
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp4, '-t', String(Math.min(d / speed, 3.5)), '-vf', `setpts=PTS/${speed},fps=12,scale=${gw}:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, '-loop', '0', 'preview.gif'], dir);
  const st = await run('ffmpeg', ['-i', mp4, '-vf', 'fps=2,scale=160:-2,signalstats,metadata=print:key=lavfi.signalstats.YMAX:file=-,metadata=print:key=lavfi.signalstats.YMIN:file=-', '-f', 'null', '-'], dir);
  const v = (k) => [...st.o.matchAll(new RegExp(`${k}=([\\d.]+)`, 'g'))].map((x) => +x[1]); const hi = v('YMAX'), lo = v('YMIN'); const contrast = Math.max(0, ...hi.map((x, i) => x - (lo[i] ?? x)));
  fs.rmSync(mp4, { force: true }); fs.rmSync(path.join(dir, '.hyperframes'), { recursive: true, force: true }); fs.rmSync(path.join(dir, 'renders'), { recursive: true, force: true });
  const ok = fs.existsSync(path.join(dir, 'preview.gif')) && fs.existsSync(path.join(dir, 'frames/06.png'));
  return { ok, seconds: +((Date.now() - t0) / 1000).toFixed(1), frames_at: at, gif_speed: speed, contrast, ...(contrast < 25 ? { maybe_blank: true } : {}), ...(ok ? {} : { error: 'frames or gif missing' }) }; }
await Promise.all(Array.from({ length: jobs }, async () => { while (todo.length) { const id = todo.shift(); const r = await one(id); fs.writeFileSync(path.join(G, id, 'render.json'), JSON.stringify({ ...r, at: new Date().toISOString() }, null, 1)); n++; if (!r.ok) bad.push(id);
  console.log(`${n}/${total} ${r.ok ? 'ok' : 'FAIL'} ${id} ${r.seconds || ''}${r.maybe_blank ? ' MAYBE-BLANK' : ''}${r.ok ? '' : ' ' + r.error.replace(/\s+/g, ' ').slice(-200)}`); } }));
console.log(`done ${n - bad.length} ok, ${bad.length} failed, ${((Date.now() - T0) / 60000).toFixed(1)} min`, bad.join(' '));
