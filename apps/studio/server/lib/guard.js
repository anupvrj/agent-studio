// Only the user's own browser may use this Studio. Programs on the same computer (an agent's shell command, for example)
// can reach the port, so being local proves nothing, and an address or an Origin header can be made up.
//
// The owner signs in with an email and a password (lib/login.js). Making that account in a new browser, and setting a new
// password, needs a code: the Studio shows it in a window of the operating system and the user types it on the page, so a
// program can not claim the Studio first. A browser that was let in holds two halves of a secret:
//   - a cookie that scripts can not read (HttpOnly, SameSite=Strict). It goes with every request.
//   - a key in the page's own storage, sent as a header. Cookies are shared by all ports of "localhost", so a page that
//     an agent serves on another port would be sent the cookie too. This half never leaves the Studio's own address.
// Reading needs the cookie. Changing anything, answering an approval, and reading private data need both halves.
// The Studio keeps only fingerprints (SHA-256) of the halves, inside the encrypted vault. The secret itself is never
// written to a file or a log, and never put on a command line or in an environment variable.
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { HttpError } from './util.js';
import { WIN, isMac, isWsl, zenity } from './system.js';
import * as vault from './vault.js';
import * as login from './login.js';

const COOKIE = 'studio_browser';
export const HEADER = 'x-studio-key';
const LIVES = 90 * 86400000; const CODE_LIVES = 3 * 60000; const TRIES = 5; const PER_HOUR = 12;
const hash = (s) => crypto.createHash('sha256').update(String(s)).digest('base64url');
const same = (a, b) => { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const secret = () => crypto.randomBytes(32).toString('base64url');

// ---------- the browsers that were let in ----------
let known = null;
const load = () => (known ||= (vault.get('browsers')?.list || []));
const save = () => vault.set('browsers', { list: known });
const cookieOf = (req) => { for (const p of String(req.headers.cookie || '').split(';')) { const [k, ...v] = p.trim().split('='); if (k === COOKIE) return v.join('='); } return ''; };

/** A new secret for one browser: { cookie, key }. Only confirm() and signIn() below give it out, after the code or the password was right. */
export function letIn(name) {
  load(); const cookie = secret(); const key = secret(); const now = Date.now();
  known = known.filter((b) => b.seen + LIVES > now).slice(-19);
  known.push({ id: crypto.randomBytes(6).toString('hex'), name, cookie: hash(cookie), key: hash(key), since: now, seen: now }); save();
  return { cookie, key };
}
/** The browser this request comes from, or null. `full`: both halves are right. */
export function browserOf(req) {
  const c = cookieOf(req); if (!c) return null;
  const h = hash(c); const now = Date.now(); const b = load().find((x) => same(x.cookie, h) && x.seen + LIVES > now); if (!b) return null;
  if (now - b.seen > 86400000) { b.seen = now; save(); }
  const k = req.headers[HEADER]; return { id: b.id, full: !!k && same(b.key, hash(k)) };
}
export const browsers = (id) => load().map((b) => ({ id: b.id, name: b.name, since: b.since, seen: b.seen, here: b.id === id }));
export function forget(id) { load(); known = known.filter((b) => b.id !== id); save(); }
/** After a new password: every other browser has to sign in again. */
export function forgetOthers(id) { load(); known = known.filter((b) => b.id === id); save(); }

// ---------- where a request may come from ----------
/** This computer, under its own name and this Studio's port. Stops a website that points its own name at this computer. */
export function hostOk(req) {
  const m = /^(localhost|127\.0\.0\.1):(\d+)$/.exec(req.headers.host || ''); if (!m) return false;
  return Number(m[2]) === req.socket.localPort;
}
const originOk = (req) => { const o = req.headers.origin; return o === undefined ? null : o === `http://${req.headers.host}`; };

// Private even to look at: mail, connected apps and accounts, what waits for an answer, settings, automations.
const PRIVATE = /^\/api\/(approvals|google|slack|zernio|apps|connections|providers|settings|auth|account|automations|guard|login|lessons)(\/|$)/;
/** Throws unless this request may do what it asks. */
export function check(req, pathname) {
  if (!hostOk(req)) throw new HttpError(403, 'Forbidden host');
  const reads = ['GET', 'HEAD'].includes(req.method); const o = originOk(req);
  if (o === false || (!reads && o !== true)) throw new HttpError(403, 'Forbidden origin');
  const b = browserOf(req);
  if (!b || ((!reads || PRIVATE.test(pathname)) && !b.full)) throw new HttpError(401, 'Sign in to use the Studio.', { connectBrowser: true });
  return b;
}

// ---------- letting a browser in ----------
let waiting = null; // one at a time: { id, code, name, reset, until, tries, close }
let asked = [];
const NO_PLACE = 'The Studio has no window or terminal to show you a code. Run npm restart in a terminal, leave it open and try again.';
/** How the code reaches the user: a window of the system, or the terminal the Studio was started in. */
const via = () => {
  if (['terminal', 'window'].includes(process.env.STUDIO_CODE)) return process.env.STUDIO_CODE;
  if (process.platform === 'darwin' || isWsl || zenity()) return 'window';
  return process.stdout.isTTY || process.env.STUDIO_TERMINAL ? 'terminal' : 'none';
};
let show = (code, name, reset) => {
  const how = via(); const nice = `${code.slice(0, 3)} ${code.slice(3)}`; const wants = reset ? `Someone in ${name} wants to set a new password for Agent Studio.` : `${name} wants to create the account of Agent Studio.`;
  if (how === 'none') throw new HttpError(409, NO_PLACE);
  if (how === 'terminal') { const t = `\n  ${wants} Code: ${nice}\n  If that was not you, do nothing.\n\n`; try { if (process.env.STUDIO_TERMINAL) fs.writeSync(Number(process.env.STUDIO_TERMINAL), t); else process.stdout.write(t); } catch { throw new HttpError(409, NO_PLACE); } return { how, close() {} }; }
  // The text goes in on standard input: a command line can be read by other programs.
  const text = `${wants}\n\nType this code on the page:\n\n${nice}\n\nIf that was not you, close this window and do not type the code anywhere.`;
  const [cmd, args, input] = isWsl ? [`${WIN}/WindowsPowerShell/v1.0/powershell.exe`, ['-NoProfile', '-NonInteractive', '-Command', '-'], `Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.MessageBox]::Show(('${text.replace(/'/g, "''").replace(/\n/g, "' + [char]10 + '")}'), 'Agent Studio', 'OK', 'None', 'Button1', 'ServiceNotification')\n`]
    : isMac ? ['/usr/bin/osascript', ['-'], `display dialog ${JSON.stringify(text)} with title "Agent Studio" buttons {"Close"} default button 1 giving up after ${CODE_LIVES / 1000}`]
      : [zenity(), ['--text-info', '--title=Agent Studio', '--width=460', '--height=300', '--cancel-label=Close', `--timeout=${CODE_LIVES / 1000}`], text];
  const p = spawn(cmd, args, { stdio: ['pipe', 'ignore', 'ignore'], ...(isWsl ? { cwd: '/mnt/c' } : {}) });
  p.on('error', () => {}); p.stdin.on('error', () => {});
  p.stdin.end(input);
  return { how, close: () => p.kill() };
};
/** Tests only: catch the code instead of opening a window. */
export const _setShow = (fn) => { show = fn; asked = []; waiting = null; };

const nameOf = (ua = '') => {
  const b = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'A browser';
  return b;
};
/** True for the Studio's own page while there is no account yet. Another program could claim to be that page, so what it opens must be harmless. */
export const beforeAccount = (req) => !login.exists() && hostOk(req) && (req.method === 'GET' ? originOk(req) !== false : originOk(req) === true);
/** What a browser that is new here has to know: whether to sign in or to create the account. */
export const state = () => ({ account: login.exists() });
const ownPage = (req) => { if (!hostOk(req) || originOk(req) !== true) throw new HttpError(403, 'Forbidden origin'); };
/** Show a code to the user. The page gets only a number for this attempt, never the code. */
export function start(req) {
  ownPage(req);
  const now = Date.now(); asked = asked.filter((t) => t > now - 3600000);
  if (asked.length >= PER_HOUR) throw new HttpError(429, 'Too many codes were asked for. Try again in an hour, or restart the Studio.');
  waiting?.close(); waiting = null; asked.push(now);
  const code = String(crypto.randomInt(1000000)).padStart(6, '0'); const name = nameOf(req.headers['user-agent']);
  const reset = login.exists(); const s = show(code, name, reset);
  waiting = { id: secret(), code, name, reset, until: now + CODE_LIVES, tries: 0, close: s.close };
  return { id: waiting.id, where: s.how, seconds: CODE_LIVES / 1000 };
}
/** The code was typed, with the new account or, when there is one, its new password. Right: this browser is signed in. */
export async function confirm(req, res, body = {}) {
  ownPage(req);
  const w = waiting;
  if (!w || !same(w.id, body.id || '') || w.until < Date.now()) throw new HttpError(410, 'This code is no longer valid. Ask for a new one.');
  if (w.reset) login.checkPassword(body); else login.checkNew(body); // a mistake here costs no try
  if (!same(w.code, String(body.code || '').replace(/\D/g, ''))) {
    if (++w.tries >= TRIES) { w.close(); waiting = null; throw new HttpError(410, 'That was the wrong code too often. Ask for a new one.'); }
    throw new HttpError(400, 'That code is not right. Look at the window again.', { field: 'code' });
  }
  w.close(); waiting = null;
  if (w.reset) { await login.setPassword(body.password); forgetOthers(null); } else await login.create(body);
  return enter(res, w.name);
}
/** Email and password. Right: this browser is signed in. */
export async function signIn(req, res, body = {}) { ownPage(req); await login.signIn(body); return enter(res, nameOf(req.headers['user-agent'])); }
/** The answer carries the cookie, and the key for the page. */
function enter(res, name) {
  const { cookie, key } = letIn(name);
  res.setHeader('set-cookie', `${COOKIE}=${cookie}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${LIVES / 1000}`);
  res.setHeader('cache-control', 'no-store');
  return { key };
}
