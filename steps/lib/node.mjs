// HyperFrames needs Node 22.19 or newer. Gives the folder of the newest Node of nvm that is new enough, when the Node that
// runs this is too old; else the folder of this one.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const parts = (v) => v.replace(/^v/, '').split('.').map(Number);
const enough = (v) => { const [a, b] = parts(v); return a > 22 || (a === 22 && b >= 19); };
export function nodeBin() {
  if (enough(process.version)) return path.dirname(process.execPath);
  const base = path.join(os.homedir(), '.nvm/versions/node'); let all = [];
  try { all = fs.readdirSync(base).filter((v) => /^v\d/.test(v) && enough(v)); } catch { /* no nvm */ }
  all.sort((x, y) => { const a = parts(x), b = parts(y); return b[0] - a[0] || b[1] - a[1] || b[2] - a[2]; });
  return all.length ? path.join(base, all[0], 'bin') : path.dirname(process.execPath);
}
