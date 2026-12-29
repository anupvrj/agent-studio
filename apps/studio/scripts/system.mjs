// What the start and setup commands know about this computer. Only Node's own parts: it runs before anything is installed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const APP = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
export const ROOT = path.resolve(APP, '..', '..');
export const DATA = path.join(ROOT, '.studio');
export const PORT = Number(process.env.STUDIO_PORT || 4700);
export const ADDRESS = `http://localhost:${PORT}`;
export const mac = process.platform === 'darwin'; export const windows = process.platform === 'win32';
/** Linux inside Windows. */
export const wsl = process.platform === 'linux' && /microsoft/i.test(os.release());

export const out = (cmd, args = [], opts = {}) => { const r = spawnSync(cmd, args, { encoding: 'utf8', windowsHide: true, ...opts }); return { ok: r.status === 0, text: `${r.stdout || ''}`.trim(), err: `${r.stderr || r.error?.message || ''}`.trim() }; };

/** Where the tools live. A program started from an icon, or by another program, does not get the PATH of a terminal. */
export const BINS = [path.join(os.homedir(), '.local', 'bin'), '/opt/homebrew/bin', '/home/linuxbrew/.linuxbrew/bin', '/usr/local/bin', '/usr/bin', '/bin', '/usr/sbin', '/sbin'];
export const PATH = [path.dirname(process.execPath), ...BINS].join(':');
export const find = (name) => { for (const d of PATH.split(':')) { const f = path.join(d, name); try { fs.accessSync(f, fs.constants.X_OK); return f; } catch { /* next */ } } return null; };

/** Open the Studio in the user's own browser. */
export function browse(url) {
  const [cmd, args] = windows ? ['cmd', ['/c', 'start', '', url]] : wsl ? ['/mnt/c/Windows/System32/cmd.exe', ['/c', 'start', '', url]] : mac ? ['/usr/bin/open', [url]] : ['xdg-open', [url]];
  const r = spawnSync(cmd, args, { stdio: 'ignore', timeout: 10000, cwd: wsl ? '/mnt/c' : undefined }); return r.status === 0;
}
