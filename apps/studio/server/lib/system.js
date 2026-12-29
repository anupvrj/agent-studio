// What differs between Mac, Linux and Linux inside Windows (WSL): opening a page or a folder, and reading a document.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, execFileSync } from 'node:child_process';

export const isMac = process.platform === 'darwin';
export const isWsl = process.platform === 'linux' && /microsoft/i.test(os.release());
export const WIN = '/mnt/c/Windows/System32';
/** The program that shows a folder. */
export const opener = () => (isMac ? 'open' : isWsl ? '/mnt/c/Windows/explorer.exe' : 'xdg-open');
/** The command that opens a web page, for a shell script: words, not one path. */
export const pageOpener = () => (isMac ? '/usr/bin/open' : isWsl ? `${WIN}/rundll32.exe url.dll,FileProtocolHandler` : 'xdg-open');
/** /home/me/x → \\wsl.localhost\Ubuntu\home\me\x */
export const windowsPath = (p) => { try { return execFileSync('wslpath', ['-w', p], { encoding: 'utf8' }).trim(); } catch { return p; } };
/** On a Linux desktop: the program that shows a small window with text it reads from standard input. */
export function zenity() {
  if (process.platform !== 'linux' || !(process.env.DISPLAY || process.env.WAYLAND_DISPLAY)) return null;
  return (process.env.PATH || '').split(':').filter(Boolean).map((d) => path.join(d, 'zenity')).find((f) => fs.existsSync(f)) || null;
}

// Word files hold their text as XML. A Mac has a program for every kind of document; elsewhere Python reads .docx and .odt.
const READ = `import re,sys,zipfile,html
z=zipfile.ZipFile(sys.argv[1]);n='word/document.xml' if 'word/document.xml' in z.namelist() else 'content.xml'
x=z.read(n).decode('utf8');x=re.sub(r'</(w:p|text:p|text:h)>|<(w:br|text:line-break)[^>]*/>','\\n',x)
open(sys.argv[2],'w',encoding='utf8').write(html.unescape(re.sub(r'<[^>]+>','',x)).strip())`;
/** Writes the plain text of a document to `txt`. When that is not possible, there is no file. */
export const toText = (doc, txt) => new Promise((resolve) => {
  const [cmd, args] = isMac ? ['textutil', ['-convert', 'txt', '-output', txt, doc]] : ['python3', ['-I', '-c', READ, doc, txt]];
  execFile(cmd, args, { timeout: 30000 }, () => resolve());
});
