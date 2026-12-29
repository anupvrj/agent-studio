// Windows: the Studio runs inside WSL 2, the Linux that is part of Windows. Only there do agents get a sandbox, which the
// Studio needs before it gives them connected apps. The commands stay the same: they are passed on to the copy in WSL.
import path from 'node:path';
import readline from 'node:readline/promises';
import { spawn, spawnSync } from 'node:child_process';
import { ADDRESS, ROOT, browse } from './system.mjs';

const env = { ...process.env, WSL_UTF8: '1' }; const HOME = 'agent-studio';
const quiet = (args) => { const r = spawnSync('wsl.exe', args, { encoding: 'utf8', env, windowsHide: true }); return { ok: r.status === 0, text: String(r.stdout || '').replace(/\0/g, '').trim() }; };
const live = (args) => spawnSync('wsl.exe', args, { stdio: 'inherit', env }).status ?? 1;
/** The Linux to use: the default one, but never the private ones of Docker and others. "* Ubuntu Running 2" → { name, version }. */
export function pick(text) {
  const l = text.split(/\r?\n/).map((x) => /^(\*?)\s*(\S+)\s+\S+\s+([12])\s*$/.exec(x.trim())).filter(Boolean).map(([, star, name, v]) => ({ star: !!star, name, version: Number(v) }))
    .filter((x) => !/^(docker|rancher|podman)/i.test(x.name));
  return l.find((x) => x.star) || l[0] || null;
}
const linux = () => pick(quiet(['--list', '--verbose']).text);
/** WSL closes Linux when no window uses it. One silent program keeps it, and the Studio in it, running. */
const keep = (name) => spawn('wsl.exe', ['-d', name, '--exec', 'flock', '-n', '/tmp/agent-studio-awake', 'sleep', 'infinity'], { detached: true, stdio: 'ignore', windowsHide: true, env }).unref();

export async function setup(args) {
  console.log('\n  Agent Studio setup\n'); const l = linux();
  if (!l) {
    console.log('  Agent Studio runs in WSL, the Linux that is part of Windows. It is not set up on this computer yet.');
    let yes = args.includes('--yes');
    if (!yes && process.stdin.isTTY) { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); yes = /^(y|yes|)$/i.test((await rl.question('  Set it up now with Ubuntu? Windows asks for permission. [Y/n] ')).trim()); rl.close(); }
    if (yes) live(['--install', '-d', 'Ubuntu']);
    console.log(`\n  ${yes ? 'When it is done:' : 'To do it yourself, run in PowerShell: wsl --install -d Ubuntu'}\n  1. Restart Windows if it asks for it.\n  2. Open Ubuntu once from the Start menu and choose a name and a password.\n  3. Run npm run setup here again.\n`); return 1;
  }
  if (l.version !== 2) { console.log(`  ${l.name} runs on WSL 1. Run in PowerShell: wsl --set-version ${l.name} 2\n  Then run npm run setup here again.\n`); return 1; }
  console.log(`  Using ${l.name} in WSL.\n`);
  // The copy in Linux is made from this one, so nothing is downloaded twice and a private repository works too.
  const at = quiet(['-d', l.name, '--exec', 'wslpath', '-a', ROOT.split(path.sep).join('/')]).text; const origin = (spawnSync('git', ['remote', 'get-url', 'origin'], { cwd: ROOT, encoding: 'utf8' }).stdout || '').trim();
  const script = `set -e; cd ~; if [ ! -d ${HOME}/.git ]; then
    command -v git >/dev/null || { sudo apt-get update -qq && sudo apt-get install -y git; }
    GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=safe.directory GIT_CONFIG_VALUE_0='*' git clone -q "$1" ${HOME}; [ -z "$2" ] || git -C ${HOME} remote set-url origin "$2"; fi
    cd ${HOME}; shift 2; exec sh ./setup.sh --no-browser "$@"`;
  const code = live(['-d', l.name, '--exec', 'bash', '-lc', script, 'setup', at, origin, ...args.filter((a) => a === '--yes')]); if (code) return code;
  keep(l.name); browse(ADDRESS); console.log(`  Your projects are in ${l.name}, in the folder ${HOME}. In Explorer: \\\\wsl.localhost\\${l.name}\\home\n`); return 0;
}
/** npm start, stop, restart and undo. */
export async function forward(what) {
  const l = linux(); if (!['start', 'stop', 'restart', 'undo'].includes(what)) { console.error('Use npm start, npm restart, npm stop or npm run undo.'); return 1; }
  if (!l || !quiet(['-d', l.name, '--exec', 'bash', '-lc', `test -d ~/${HOME}/apps/studio/node_modules`]).ok) { console.error('The Studio is not set up yet. Run: npm run setup'); return 1; }
  const code = live(['-d', l.name, '--exec', 'bash', '-lc', `PATH="$HOME/.local/bin:$PATH"; cd ~/${HOME} && exec npm run --silent ${what}`]); if (!code && what !== 'stop') keep(l.name); return code;
}
