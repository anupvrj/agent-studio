// npm run setup: everything between "downloaded from GitHub" and the page in the browser. Safe to run again at any time.
// What needs the password of the computer happens here, in the terminal: Homebrew on a Mac, system packages on Linux.
// The page in the browser installs the rest (server/lib/install.js). Nothing is installed without a yes.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import { spawnSync } from 'node:child_process';
import { ADDRESS, APP, DATA, ROOT, browse, find, mac, out, windows, wsl } from './system.mjs';

const color = process.stdout.isTTY && !process.env.NO_COLOR; const c = (n, s) => (color ? `\x1b[${n}m${s}\x1b[0m` : s);
const ok = (s) => console.log(`  ${c(32, '✓')} ${s}`); const bad = (s) => console.log(`  ${c(33, '✗')} ${s}`); const more = (s) => console.log(`    ${s}`);
const end = (s) => { console.log(`\n  ${s}\n`); process.exit(1); };
const yes = process.argv.includes('--yes');
async function ask(q) {
  if (yes) { more(`${q} yes`); return true; }
  if (!process.stdin.isTTY) { more(`${q} Nobody can answer here, so no.`); return false; }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const a = (await rl.question(`    ${q} [Y/n] `)).trim().toLowerCase(); rl.close(); return a === '' || a === 'y' || a === 'yes';
}
/** Runs in this terminal, so a password question reaches the person. */
const live = (cmd, args) => spawnSync(cmd, args, { stdio: 'inherit' }).status === 0;

// ---------- Mac ----------
const BREW = 'https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh';
const brew = () => ['/opt/homebrew/bin/brew', '/usr/local/bin/brew'].find((f) => fs.existsSync(f));
async function onMac() {
  if (brew()) { ok('Homebrew'); return; }
  bad('Homebrew is missing. It installs the other tools.');
  if (await ask('Install it now with the official installer? It asks for your Mac password.')) live('/bin/bash', ['-c', `set -o pipefail; s="$(curl -fsSL ${BREW})" && /bin/bash -c "$s"`]);
  if (brew()) ok('Homebrew installed'); else more('Going on without it. The page in your browser shows what is still missing.');
}

// ---------- Linux, also inside Windows ----------
// The last group is what the hidden browser needs that turns scenes into video.
const PACKAGES = {
  'apt-get': { install: ['install', '-y'], names: () => { const snd = out('apt-cache', ['policy', 'libasound2t64']).text ? 'libasound2t64' : 'libasound2';
    return ['curl', 'ca-certificates', 'git', 'ffmpeg', 'python3', 'python3-venv', 'bubblewrap', 'socat', 'libnss3', 'libatk1.0-0', 'libatk-bridge2.0-0', 'libcups2', 'libdrm2', 'libxkbcommon0', 'libxcomposite1', 'libxdamage1', 'libxfixes3', 'libxrandr2', 'libgbm1', 'libpango-1.0-0', 'libcairo2', snd, 'fonts-liberation', 'fonts-noto-color-emoji']; } },
  dnf: { install: ['install', '-y'], names: () => ['curl', 'git', 'ffmpeg-free', 'python3', 'bubblewrap', 'socat', 'nss', 'atk', 'at-spi2-atk', 'cups-libs', 'libdrm', 'libxkbcommon', 'libXcomposite', 'libXdamage', 'libXfixes', 'libXrandr', 'mesa-libgbm', 'pango', 'cairo', 'alsa-lib', 'liberation-fonts'] },
  pacman: { install: ['-S', '--needed', '--noconfirm'], names: () => ['curl', 'git', 'ffmpeg', 'python', 'bubblewrap', 'socat', 'nss', 'at-spi2-core', 'libcups', 'libdrm', 'libxkbcommon', 'libxcomposite', 'libxdamage', 'libxfixes', 'libxrandr', 'mesa', 'pango', 'cairo', 'alsa-lib', 'ttf-liberation'] },
  zypper: { install: ['--non-interactive', 'install'], names: () => ['curl', 'git', 'ffmpeg', 'python3', 'bubblewrap', 'socat', 'mozilla-nss', 'libatk-1_0-0', 'libatk-bridge-2_0-0', 'libcups2', 'libdrm2', 'libxkbcommon0', 'libXcomposite1', 'libXdamage1', 'libXfixes3', 'libXrandr2', 'libgbm1', 'libpango-1_0-0', 'libcairo2', 'libasound2', 'liberation-fonts'] },
};
const NEED = [['FFmpeg', () => find('ffmpeg')], ['Python 3', () => find('python3') && out(find('python3'), ['-c', 'import venv, ensurepip']).ok], ['The sandbox for agents', () => find('bwrap') && find('socat')],
  ['The parts of the video browser', () => { const l = out(find('ldconfig') || 'ldconfig', ['-p']).text; return !l || (/libnss3\.so/.test(l) && /libgbm\.so/.test(l) && /libatk-bridge/.test(l)); }]];
const PROFILE = '/etc/apparmor.d/bwrap';
const fence = () => out(find('bwrap') || 'bwrap', ['--unshare-user', '--unshare-net', '--ro-bind', '/', '/', 'true']).ok;
async function onLinux() {
  if (wsl && !/WSL2|microsoft-standard/i.test(os.release())) end('This Linux runs on WSL 1, where agents have no sandbox. In PowerShell run: wsl --set-version YOUR-LINUX-NAME 2');
  let missing = NEED.filter(([, has]) => !has()).map(([n]) => n);
  if (missing.length) {
    bad(`Missing: ${missing.join(', ')}`); const m = Object.keys(PACKAGES).find((k) => find(k));
    if (!m) more('This Linux has no package tool that setup knows. Install FFmpeg, Python 3 with venv, bubblewrap and socat yourself.');
    else {
      const root = process.getuid() === 0; const args = [...PACKAGES[m].install, ...PACKAGES[m].names()]; more(`${root ? '' : 'sudo '}${m} ${args.join(' ')}`);
      if (await ask(`Run this now?${root ? '' : ' It asks for your password.'}`)) { const run = (a) => (root ? live(m, a) : live('sudo', [m, ...a])); if (m === 'apt-get') run(['update', '-qq']); run(args); }
    }
    missing = NEED.filter(([, has]) => !has()).map(([n]) => n);
    if (missing.length) more(`Still missing: ${missing.join(', ')}. You can go on, but videos will not work without FFmpeg and Python.`); else ok('System packages installed');
  } else ok('System packages');
  // Ubuntu lets no program make a sandbox, unless a rule names it.
  if (find('bwrap') && !fence() && fs.existsSync('/etc/apparmor.d') && !fs.existsSync(PROFILE)) {
    bad('This system does not let the sandbox for agents start.'); more(`One rule for the program ${find('bwrap')} changes that. It is saved in ${PROFILE} and needs your password.`);
    if (await ask('Add this rule?')) {
      const rule = `abi <abi/4.0>,\ninclude <tunables/global>\n\nprofile bwrap ${find('bwrap')} flags=(unconfined) {\n  userns,\n  include if exists <local/bwrap>\n}\n`; const sudo = process.getuid() === 0 ? [] : ['sudo'];
      const as = (a, input) => { const [x, ...rest] = [...sudo, ...a]; return spawnSync(x, rest, { input, stdio: [input ? 'pipe' : 'inherit', 'ignore', 'inherit'] }).status === 0; };
      if (as(['tee', PROFILE], rule)) as(['apparmor_parser', '-r', PROFILE]);
    }
  }
  if (fence()) ok('Agents work inside a sandbox'); else bad('No sandbox for agents. Agents that run commands will not get your connected apps.');
}

// ---------- the same everywhere ----------
/** Packages of the Studio itself, exactly the versions in package-lock.json. */
function packages() {
  const lock = path.join(APP, 'package-lock.json'); const mark = path.join(APP, 'node_modules', '.package-lock.json');
  if (fs.existsSync(mark) && fs.statSync(mark).mtimeMs >= fs.statSync(lock).mtimeMs) { ok('Studio packages'); return; }
  more('Getting the Studio packages. This takes a minute or two.');
  const log = path.join(DATA, 'setup.log'); const fd = fs.openSync(log, 'w'); const npm = process.env.npm_execpath;
  const [cmd, args] = npm && /\.c?js$/.test(npm) ? [process.execPath, [npm]] : ['npm', []];
  const r = spawnSync(cmd, [...args, 'ci', '--no-audit', '--no-fund'], { cwd: APP, stdio: ['ignore', fd, fd] }); fs.closeSync(fd);
  if (r.status !== 0) { console.log(fs.readFileSync(log, 'utf8').trim().split('\n').slice(-12).join('\n')); end('The Studio packages did not install. Check your internet connection and run npm run setup again.'); }
  ok('Studio packages installed');
}

if (windows) { const w = await import('./windows.mjs'); process.exit(await w.setup(process.argv.slice(2))); }
console.log(`\n  ${c(1, 'Agent Studio setup')}\n`); fs.mkdirSync(DATA, { recursive: true });
ok(`${mac ? 'Mac' : wsl ? 'Linux inside Windows' : 'Linux'} with ${Math.round(os.totalmem() / 2 ** 30)} GB memory`);
{
  const [a, b] = process.versions.node.split('.').map(Number); if (a < 22 || (a === 22 && b < (fs.existsSync(path.join(os.homedir(), '.nvm')) ? 13 : 19))) end(`Node.js ${process.versions.node} is too old. Install version 24 or newer from https://nodejs.org and run npm run setup again.`);
  ok(`Node.js ${process.versions.node}`);
}
if (mac) await onMac(); else await onLinux();
packages();
const studio = await import('./studio.mjs');
try { await studio.start(); } catch (e) { if (!(e instanceof studio.Stop)) throw e; end(`Stopped: ${e.message}`); }
const opened = !process.argv.includes('--no-browser') && browse(ADDRESS);
console.log(`\n  ${opened ? 'Your browser opens for the last steps.' : `Open ${ADDRESS} in your browser for the last steps.`}\n\n  ${c(2, `Next time, in ${wsl ? 'the folder on Windows or here' : path.basename(ROOT)}:  npm start   npm stop   npm restart`)}\n`);
process.exit(0);
