// npm start    starts the Studio when it is not running
// npm restart  builds the code that is in this folder, then restarts the Studio with it
// npm stop     closes the Studio
// npm run undo goes back to the version that ran before the last restart
// The same from the project root and from apps/studio, on Mac, Linux and Windows (there it runs inside WSL: windows.mjs).
// Nothing is stopped while a project is working, or when the build fails.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ADDRESS, APP, DATA, PATH, PORT, ROOT, find, mac, out, windows } from './system.mjs';

export class Stop extends Error {}
const stop = (m) => { throw new Stop(m); };
const say = (m) => console.log(m);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const at = (...p) => path.join(APP, ...p);
const rm = (p) => fs.rmSync(p, { recursive: true, force: true, maxRetries: 5 });

// ---------- the running Studio ----------
/** The process that listens on the port, or null. */
function pid() {
  const lsof = find('lsof') || (mac ? '/usr/sbin/lsof' : null);
  if (lsof) { const n = parseInt(out(lsof, ['-nP', `-iTCP:${PORT}`, '-sTCP:LISTEN', '-t']).text, 10); return n || null; }
  const ss = find('ss'); const m = ss && /pid=(\d+)/.exec(out(ss, ['-Hltnp', `sport = :${PORT}`]).text); return m ? Number(m[1]) : null;
}
const folderOf = (p) => { try { return fs.realpathSync(`/proc/${p}/cwd`); } catch { return (/^n(.*)$/m.exec(out(find('lsof') || '/usr/sbin/lsof', ['-a', '-p', String(p), '-d', 'cwd', '-Fn']).text) || [])[1] || ''; } };
const alive = (p) => { try { process.kill(p, 0); return true; } catch { return false; } };
const answers = async () => { try { await fetch(ADDRESS, { signal: AbortSignal.timeout(1000), redirect: 'manual' }); return true; } catch { return false; } };
/** Only the Studio of this folder may be closed, never another program that uses the port. */
async function mine() {
  const p = pid();
  if (!p) { if (await answers()) stop(`another program uses port ${PORT}. Close it first.`); return null; }
  if (folderOf(p) !== fs.realpathSync(APP)) stop(`another program uses port ${PORT} (${out('ps', ['-o', 'comm=', '-p', String(p)]).text}, process ${p}). Close it first.`);
  return p;
}
/** Throws while a project is working. */
async function free() {
  const p = await mine(); const dir = path.join(ROOT, 'projects');
  for (const d of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
    const f = path.join(dir, d, 'run.json'); if (!fs.existsSync(f)) continue; const r = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (['running', 'queued'].includes(r.status) || (r.stages || []).some((s) => s.status === 'running')) stop(`a project is working (${r.title || d}). Try again when it is done.`);
  }
  if (p && out('ps', ['-A', '-o', 'ppid=']).text.split('\n').some((x) => Number(x) === p)) stop('the Studio is still working on something. Try again in a minute.');
}
async function down() {
  const p = pid(); if (!p) return true; process.kill(p, 'SIGTERM');
  for (let i = 0; i < 60; i++) { if (!alive(p)) return true; await sleep(250); } return false;
}
async function up() {
  const keep = ['HOME', 'USER', 'LOGNAME', 'TMPDIR', 'DISPLAY', 'WAYLAND_DISPLAY', 'XAUTHORITY', 'XDG_RUNTIME_DIR', 'XDG_CURRENT_DESKTOP', 'DBUS_SESSION_BUS_ADDRESS', 'WSL_DISTRO_NAME', 'STUDIO_VAULT_NO_KEYCHAIN', 'STUDIO_CODE'];
  const env = { ...Object.fromEntries(keep.filter((k) => process.env[k]).map((k) => [k, process.env[k]])), SHELL: mac ? '/bin/zsh' : '/bin/bash', LANG: mac ? 'en_US.UTF-8' : 'C.UTF-8', PATH, NODE_ENV: 'production', PORT: String(PORT) };
  const log = fs.openSync(path.join(DATA, 'server.log'), 'a');
  // Where no window can be opened, the Studio shows its code in this terminal (server/lib/guard.js).
  const tty = !mac && process.stdout.isTTY; if (tty) env.STUDIO_TERMINAL = '3';
  const child = spawn(process.execPath, ['server.js'], { cwd: APP, env, detached: true, stdio: ['ignore', log, log, ...(tty ? [1] : [])] });
  let gone = false; child.on('error', () => { gone = true; }); child.on('exit', () => { gone = true; }); child.unref(); fs.closeSync(log);
  for (let i = 0; i < 120 && !gone; i++) { if (await answers()) { say(`The Studio is running: ${ADDRESS}`); return true; } await sleep(500); }
  return false;
}

// ---------- versions ----------
const NOW = path.join(DATA, 'live-commit'); const BEFORE = path.join(DATA, 'live-commit-before'); // what runs, and what ran before it
const was = (f) => { try { return fs.readFileSync(f, 'utf8').trim(); } catch { return ''; } };
const note = (f, v) => fs.writeFileSync(f, `${v}\n`);
const git = (...a) => out('git', a, { cwd: ROOT });
/** The version in this folder. A folder that was downloaded as a zip has none. */
const here = () => { const r = git('rev-parse', 'HEAD'); return r.ok ? r.text : 'no-git'; };
function build() {
  say('Building. This takes a moment.'); rm(at('.next-new')); const log = path.join(DATA, 'build.log'); const fd = fs.openSync(log, 'w');
  const r = spawnSync(process.execPath, [at('node_modules', 'next', 'dist', 'bin', 'next'), 'build'], { cwd: APP, stdio: ['ignore', fd, fd], env: { ...process.env, NEXT_DIST_DIR: '.next-new', NEXT_TELEMETRY_DISABLED: '1' } }); fs.closeSync(fd);
  if (r.status !== 0) { say(fs.readFileSync(log, 'utf8').trim().split('\n').slice(-15).join('\n')); stop('the build failed. Nothing was changed.'); }
}
const swap = (from, to) => { rm(at(to)); fs.renameSync(at(from), at(to)); };
/** Back to the version before: its code and its build. The version that is left stays findable under a tag. */
function back(old) {
  const t = new Date(); const n = (x) => String(x).padStart(2, '0'); const tag = `undone-${t.getFullYear()}${n(t.getMonth() + 1)}${n(t.getDate())}-${n(t.getHours())}${n(t.getMinutes())}${n(t.getSeconds())}`;
  if (!git('tag', tag).ok || !git('reset', '-q', '--keep', old).ok) return false;
  swap('.next-before', '.next'); note(NOW, old); rm(BEFORE); return true;
}
const NOT_STARTED = 'the Studio did not start. The reason is at the end of .studio/server.log.';

export const running = async () => !!(await mine());
export async function start() {
  if (await mine()) { say(`The Studio is running already: ${ADDRESS}. To load the newest code: npm restart`); return; }
  const v = here();
  if (!fs.existsSync(at('.next')) || was(NOW) !== v) { build(); swap('.next-new', '.next'); note(NOW, v); rm(at('.next-before')); rm(BEFORE); }
  if (!(await up())) stop(NOT_STARTED);
}
export async function close() {
  if (!(await mine())) { say('The Studio is not running.'); return; }
  await free(); if (!(await down())) stop('the Studio did not close.'); say('The Studio is closed. Start it with: npm start');
}
export async function undo() {
  const old = was(BEFORE); if (!old || !fs.existsSync(at('.next-before'))) stop('there is no earlier version to go back to.');
  if (was(NOW) !== here()) stop('there are newer changes that are not running yet. Going back would lose them.');
  await free(); if (!(await down())) stop('the Studio did not close. Nothing was changed.'); if (!back(old)) stop('could not go back.');
  if (!(await up())) stop(NOT_STARTED);
}
export async function restart() {
  await free(); build(); await free(); if (!(await down())) stop('the Studio did not close. Nothing was changed.');
  const v = here(); let old = was(NOW);
  if (old && old !== v && fs.existsSync(at('.next'))) { swap('.next', '.next-before'); note(BEFORE, old); } else { rm(at('.next')); old = ''; }
  swap('.next-new', '.next'); note(NOW, v); if (await up()) return;
  if (!old) stop(NOT_STARTED);
  say('The new version did not start. Going back.'); await down(); if (!back(old) || !(await up())) stop(NOT_STARTED);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const what = process.argv[2];
  try {
    if (windows) { const w = await import('./windows.mjs'); process.exit(await w.forward(what)); }
    fs.mkdirSync(DATA, { recursive: true });
    if (!fs.existsSync(at('node_modules', 'next'))) stop('the Studio is not set up yet. Run: npm run setup');
    const go = { start, restart, stop: close, undo }[what]; if (!go) stop('use npm start, npm restart, npm stop or npm run undo.');
    await go(); process.exit(0);
  } catch (e) { if (!(e instanceof Stop)) throw e; console.error(`Stopped: ${e.message}`); process.exit(1); }
}
