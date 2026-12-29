// The tools the Studio needs, and installing them from the page. Only the fixed commands below ever run, never text that
// came from a page, and only after the person pressed Install in the window that shows these very commands. What needs the
// password of the computer (Homebrew, packages of a Linux system) can not run here: `npm run setup` does that in a terminal.
import fs from 'node:fs';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { HttpError, P, subscriptionEnv } from './util.js';
import { NODE_PATH, newPath } from './runner.js';
import * as connections from './connections.js';
import { isMac } from './system.js';

const TOOLS = path.join(P.studio, 'tools');
const env = () => subscriptionEnv({ PATH: NODE_PATH });
const run = (cmd, args, find) => new Promise((resolve) => execFile(cmd, args, { timeout: 20000, env: env() }, (e, out) => resolve({ installed: !e, version: e ? null : find.exec(out)?.[1] || null })));
const which = (name) => NODE_PATH.split(path.delimiter).filter(Boolean).map((d) => path.join(d, name)).find((f) => fs.existsSync(f)) || null;

// ---------- what is there ----------
// A Mac without the Command Line Tools has a python3 that only opens a window asking to install them, so look before running it.
const python = async () => {
  if (isMac && which('python3') === '/usr/bin/python3' && !(await run('/usr/bin/xcode-select', ['-p'], /(.+)/)).installed) return { installed: false, version: null };
  return run('python3', ['--version'], /Python (\S+)/);
};
// The Studio's own copy first, as in the skills. One that is there but can not start counts as missing.
const ytdlp = async () => { const own = path.join(TOOLS, 'ytdlp', 'bin', 'yt-dlp'); const r = fs.existsSync(own) ? await run(own, ['--version'], /(\S+)/) : null; return r?.installed ? r : run('yt-dlp', ['--version'], /(\S+)/); };
const PACKAGES = ['numpy', 'opencv-python-headless', 'pillow', 'imageio-ffmpeg', 'ai-edge-litert', 'faster-whisper']; const MODULES = ['numpy', 'cv2', 'PIL', 'imageio_ffmpeg', 'ai_edge_litert', 'faster_whisper'];
const footage = async (py) => (py.installed ? { ...(await run('python3', ['-c', `import sys\nfrom importlib.util import find_spec\nsys.exit(0 if all(find_spec(m) for m in ${JSON.stringify(MODULES)}) else 1)`], /(.+)/)), version: null } : { installed: false, version: null });

// ---------- how each one is installed ----------
const brew = () => ['/opt/homebrew/bin/brew', '/usr/local/bin/brew'].find((f) => fs.existsSync(f)) || null;
// These packages come later than a new Python does, so not every version will do.
const FITS = ['python3.13', 'python3.12', 'python3.14', 'python3.11'];
const fitting = async () => { for (const n of FITS) if (which(n)) return n; const r = await run('python3', ['--version'], /Python 3\.(\d+)/); return r.version >= 11 && r.version <= 14 ? 'python3' : null; };
const venv = (py, dir, packages) => [[py, ['-m', 'venv', '--clear', dir]], [path.join(dir, 'bin', 'python'), ['-m', 'pip', 'install', '--disable-pip-version-check', '--no-input', '--progress-bar', 'off', ...packages]]];
const script = (url, sh) => [['/bin/bash', ['-c', `set -o pipefail; curl -fsSL ${url} | ${sh}`]]];
const TERMINAL = { terminal: true, show: 'npm run setup' };
/** { show: the command as the person reads it, steps: the programs that run }, or { terminal, show } when it can not run here. */
const HOW = {
  ffmpeg: () => (brew() ? { show: 'brew install ffmpeg', steps: [[brew(), ['install', 'ffmpeg']]] } : TERMINAL),
  python: () => (brew() ? { show: 'brew install python@3.13 python', steps: [[brew(), ['install', 'python@3.13', 'python']]] } : TERMINAL),
  ytdlp: () => (brew() ? { show: 'brew install yt-dlp', steps: [[brew(), ['install', 'yt-dlp']]] }
    : { show: 'pip install yt-dlp, in the Studio’s own folder', steps: async () => venv((await fitting()) || 'python3', path.join(TOOLS, 'ytdlp'), ['yt-dlp']) }),
  claude: () => ({ show: 'curl -fsSL https://claude.ai/install.sh | bash', steps: script('https://claude.ai/install.sh', 'bash') }),
  codex: () => ({ show: 'curl -fsSL https://chatgpt.com/codex/install.sh | sh', steps: script('https://chatgpt.com/codex/install.sh', 'sh') }),
  footage: () => ({ show: `pip install ${PACKAGES.join(' ')}, in the Studio’s own folder`, steps: async () => {
    const py = await fitting(); if (!py && !brew()) throw new Error('These packages need Python 3.11 to 3.14.');
    return [...(py ? [] : [[brew(), ['install', 'python@3.13']]]), ...venv(py || path.join(path.dirname(brew()), 'python3.13'), path.join(TOOLS, 'python'), PACKAGES)];
  } }),
};
const LIST = [ // in the order they are installed: Python before what is made with it
  ['ffmpeg', 'FFmpeg', 'required', 'https://ffmpeg.org/download.html'], ['python', 'Python 3', 'required', 'https://www.python.org/downloads/'],
  ['claude', 'Claude Code', 'ai', 'https://code.claude.com/docs/en/setup'], ['codex', 'Codex', 'ai', 'https://learn.chatgpt.com/docs/codex/cli'],
  ['ytdlp', 'yt-dlp', 'extra', 'https://github.com/yt-dlp/yt-dlp/wiki/Installation'], ['footage', 'Talking-head tools', 'extra', null],
];

/** Every tool: { id, name, need: required | ai | extra, installed, version, install: { command, terminal, url } | null }. */
export async function tools() {
  newPath(); const py = await python();
  const [ffmpeg, yt, fo, claude, codex] = await Promise.all([run('ffmpeg', ['-version'], /version (\S+)/), ytdlp(), footage(py), connections.program(connections.CLAUDE), connections.program(connections.CODEX)]);
  const got = { ffmpeg, python: py, ytdlp: yt, footage: fo, claude, codex };
  return [{ id: 'node', name: 'Node.js', need: 'required', installed: true, version: process.version, install: null },
    ...LIST.map(([id, name, need, url]) => { const h = got[id].installed ? null : HOW[id](); return { id, name, need, installed: got[id].installed, version: got[id].version, install: h && { command: h.show, terminal: !!h.terminal, url } }; })];
}

// ---------- installing ----------
let job = null; // { items: [{ id, name, state: next | working | done | failed | stopped, says }], log, running, at }
let child = null;
export const state = () => (job ? { ...job, log: job.log.slice(-60) } : null);
const LIMIT = 30 * 60000; const clean = (s) => String(s).replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '');
const add = (text) => { for (const l of clean(text).split(/[\r\n]+/)) if (l.trim()) job.log.push(l.trimEnd().slice(0, 300)); if (job.log.length > 400) job.log.splice(0, job.log.length - 400); };
const end = (sig) => { try { process.kill(-child.pid, sig); } catch { child?.kill(sig); } };
const one = ([cmd, args]) => new Promise((resolve) => {
  child = spawn(cmd, args, { cwd: P.studio, env: { ...env(), HOMEBREW_NO_AUTO_UPDATE: '1', HOMEBREW_NO_ENV_HINTS: '1', NONINTERACTIVE: '1', CI: '1' }, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  const t = setTimeout(() => { add('Stopped: it took longer than 30 minutes.'); end('SIGTERM'); }, LIMIT); const done = (ok) => { clearTimeout(t); child = null; resolve(ok); };
  child.stdout.on('data', add); child.stderr.on('data', add); child.on('error', (e) => { add(e.message); done(false); }); child.on('close', (code) => done(code === 0));
});
/** The last line that says what went wrong, for a person. */
const reason = (from) => { const l = job.log.slice(from).filter((x) => !x.startsWith('$ ')); return /could not resolve host|network is unreachable|timed out|connection (was )?(lost|reset|refused)|name resolution/i.test(l.join(' ')) ? 'The download stopped. Check your internet connection' : l.filter((x) => /error|failed|denied|no space/i.test(x)).at(-1) || l.at(-1) || 'The installer stopped without a reason'; };

async function work() {
  const mine = job;
  for (const x of mine.items) {
    if (mine.stopping) break;
    x.state = 'working'; const from = mine.log.length;
    try {
      const h = HOW[x.id](); if (h.terminal) throw new Error('Run npm run setup in a terminal for this one');
      add(`$ ${h.show}`); const steps = typeof h.steps === 'function' ? await h.steps() : h.steps; let ok = true;
      for (const s of steps) if (!mine.stopping && ok) ok = await one(s);
      if (mine.stopping) { x.state = 'stopped'; break; }
      // What the installer says is not enough: the Studio has to be able to start the tool.
      const now = (await tools()).find((t) => t.id === x.id);
      if (now.installed) { x.state = 'done'; x.version = now.version; } else { x.state = 'failed'; x.says = ok ? 'It was installed, but the Studio can not find it. Restart the Studio with npm restart' : reason(from); }
    } catch (e) { x.state = 'failed'; x.says = e.message; add(e.message); }
  }
  for (const x of mine.items) if (x.state === 'next' || x.state === 'working') x.state = 'stopped';
  mine.running = false; connections.list({ fresh: true }).catch(() => {});
}
export async function start(ids) {
  if (job?.running) throw new HttpError(409, 'An installation is running already.');
  if (!Array.isArray(ids) || !ids.length || ids.some((x) => !Object.hasOwn(HOW, x))) throw new HttpError(400, 'Choose what to install.');
  const items = LIST.filter(([id]) => ids.includes(id)).map(([id, name]) => ({ id, name, state: 'next', says: null, version: null }));
  fs.mkdirSync(TOOLS, { recursive: true }); job = { items, log: [], running: true, stopping: false, at: Date.now() }; work(); return state();
}
/** The installation counts as running until its program has really ended, so two never run at once. */
export function stop() { if (job?.running && !job.stopping) { job.stopping = true; add('Stopped.'); if (child) { const c = child; end('SIGTERM'); setTimeout(() => { if (child === c) end('SIGKILL'); }, 5000).unref(); } } return state(); }
/** Tests only: other commands in place of the real ones. */
export const _how = (x) => { Object.assign(HOW, x); };
