// Pictures of public web pages for agents. A browser can not start inside an agent's sandbox, and it should not: so the
// agent names an address and the Studio takes the picture itself, with an empty browser that has no sign-ins.
//
// The browser reaches the internet only through the small proxy below. The proxy looks up every name itself, refuses this
// computer and private networks, and connects to exactly the address it checked. So redirects, scripts and pictures inside
// a page, and names that change their address halfway, meet the same wall as the first address.
import dns from 'node:dns/promises';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { HttpError } from './util.js';
import { projectDir, fresh, place } from './google/files.js';

export const LIMITS = { perStep: 12, bytes: 12e6, ms: 45000, traffic: 80e6, high: 2400 };

// ---------- which addresses are public ----------
const closed = new net.BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]]) closed.addSubnet(a, n, 'ipv4');
// Of IPv6 only 2000::/3 is the public internet; the parts of it that wrap an IPv4 address or are set aside stay closed.
const open6 = new net.BlockList(); open6.addSubnet('2000::', 3, 'ipv6');
const closed6 = new net.BlockList(); for (const [a, n] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]]) closed6.addSubnet(a, n, 'ipv6');
export function isPublic(ip) {
  const v = net.isIP(ip);
  if (v === 4) return !closed.check(ip, 'ipv4');
  return v === 6 && open6.check(ip, 'ipv6') && !closed6.check(ip, 'ipv6');
}
const refused = () => new HttpError(400, 'Only public web pages can be pictured, not this computer or a private network.');

/** The web address when it may be opened at all, as a URL. */
export function address(text) {
  let u; try { u = new URL(String(text || '').trim()); } catch { throw new HttpError(400, 'Give the full web address, for example https://example.com/news.'); }
  if (!['http:', 'https:'].includes(u.protocol)) throw new HttpError(400, 'Only http and https addresses can be pictured.');
  if (u.username || u.password) throw new HttpError(400, 'Leave names and passwords out of the address.');
  if (u.port && !['80', '443'].includes(u.port)) throw refused();
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host) ? !isPublic(host) : !host.includes('.') || /(^|\.)(localhost|local|internal|lan|home|arpa)\.?$/i.test(host)) throw refused();
  return u;
}

// Tests give other answers here, to reach a page they serve themselves.
let lookup = (host) => dns.lookup(host, { all: true }).then((l) => l.map((x) => x.address));
let dial = (ip, port) => net.connect({ host: ip, port });
export const _setNet = (n) => { lookup = n.lookup || lookup; dial = n.dial || dial; };

/** The address behind a name, checked: one private answer among them is enough to refuse. */
export async function resolve(host, port) {
  const h = String(host).replace(/^\[|\]$/g, '');
  if (![80, 443].includes(Number(port))) throw refused();
  const list = net.isIP(h) ? [h] : await lookup(h);
  if (!list.length || !list.every(isPublic)) throw refused();
  return list[0];
}

/** The proxy of one picture. `state.blocked` lists the hosts it refused. */
export async function proxy() {
  const state = { blocked: new Set(), bytes: 0 }; const socks = new Set();
  const track = (s) => { socks.add(s); s.on('close', () => socks.delete(s)); s.on('error', () => s.destroy()); return s; };
  const meter = (s) => s.on('data', (c) => { state.bytes += c.length; if (state.bytes > LIMITS.traffic) for (const x of socks) x.destroy(); });
  const srv = http.createServer(async (req, res) => { // plain http
    let u; try { u = new URL(req.url); if (u.protocol !== 'http:') throw refused(); const ip = await resolve(u.hostname, u.port || 80);
      const headers = { ...req.headers, host: u.host }; delete headers['proxy-connection']; delete headers['proxy-authorization'];
      // No `agent` here: with one, Node would open its own connection and skip the checked address.
      const out = http.request({ method: req.method, path: u.pathname + u.search, headers, createConnection: () => meter(track(dial(ip, 80))) }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
      out.on('error', () => res.destroy()); req.pipe(out);
    } catch { if (u) state.blocked.add(u.hostname); res.writeHead(403); res.end(); }
  });
  srv.on('connect', async (req, sock, head) => { // https
    track(sock); const m = /^(.+):(\d+)$/.exec(req.url || '');
    try {
      const ip = await resolve(m[1], m[2]); const up = meter(track(dial(ip, Number(m[2]))));
      up.on('connect', () => { sock.write('HTTP/1.1 200 OK\r\n\r\n'); if (head.length) up.write(head); up.pipe(sock); sock.pipe(up); });
      up.on('close', () => sock.destroy()); sock.on('close', () => up.destroy());
    } catch { state.blocked.add(m?.[1] || ''); sock.end('HTTP/1.1 403 Forbidden\r\n\r\n'); }
  });
  srv.on('upgrade', (req, sock) => sock.destroy()); srv.on('connection', track); srv.on('clientError', (e, s) => s.destroy());
  await new Promise((ok, bad) => { srv.once('error', bad); srv.listen(0, '127.0.0.1', ok); });
  return { port: srv.address().port, state, close: () => { srv.close(); for (const s of socks) s.destroy(); } };
}

// ---------- the browser ----------
/** A Chrome on this computer, or null. The small one without windows is preferred. */
export function chrome() {
  if (process.env.STUDIO_CHROME) return fs.existsSync(process.env.STUDIO_CHROME) ? process.env.STUDIO_CHROME : null;
  const list = (d) => { try { return fs.readdirSync(d).map((n) => path.join(d, n)); } catch { return []; } };
  const num = (d) => (/(\d+)\.(\d+)\.(\d+)\.(\d+)/.exec(d) || []).slice(1).reduce((n, x) => n * 1e4 + Number(x), 0);
  const small = list(path.join(os.homedir(), '.cache', 'puppeteer', 'chrome-headless-shell')).sort((a, b) => num(b) - num(a)).flatMap(list).map((d) => path.join(d, 'chrome-headless-shell'));
  const big = process.platform === 'darwin' ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium']
    : (process.env.PATH || '').split(':').filter(Boolean).flatMap((d) => ['google-chrome', 'chromium', 'chromium-browser'].map((n) => path.join(d, n)));
  return [...small, ...big].find((f) => { try { fs.accessSync(f, fs.constants.X_OK); return fs.statSync(f).isFile(); } catch { return false; } }) || null;
}

/** Talks to Chrome over two pipes, so no port is opened that another program could use. It gets a process group of its own, see stop(). */
function start(bin, home, port) {
  const child = spawn(bin, ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${home}`, `--proxy-server=http://127.0.0.1:${port}`, '--proxy-bypass-list=<-loopback>',
    '--disable-quic', '--force-webrtc-ip-handling-policy=disable_non_proxied_udp', '--use-mock-keychain', '--password-store=basic', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-gpu', '--mute-audio', '--hide-scrollbars', 'about:blank'],
  { detached: true, stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], env: { PATH: process.env.PATH, HOME: home, TMPDIR: home, LANG: 'en_US.UTF-8' } });
  const [, , , to, from] = child.stdio; let n = 0; let buf = ''; const wait = new Map(); const hear = new Set(); let gone = false;
  const end = () => { gone = true; for (const w of wait.values()) w.bad(new Error('The browser stopped.')); wait.clear(); };
  child.on('error', end); child.on('exit', end); to.on('error', () => {}); from.on('error', () => {});
  from.setEncoding('utf8');
  from.on('data', (c) => {
    buf += c; let i;
    while ((i = buf.indexOf('\0')) >= 0) {
      const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
      if (m.id) { const w = wait.get(m.id); wait.delete(m.id); if (m.error) w?.bad(new Error(m.error.message)); else w?.ok(m.result); } else for (const f of hear) f(m);
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((ok, bad) => { if (gone) return bad(new Error('The browser stopped.')); const id = ++n; wait.set(id, { ok, bad }); to.write(`${JSON.stringify({ id, method, params, sessionId })}\0`); });
  return { child, send, on: (f) => hear.add(f) };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Ends Chrome with all its helpers and waits until they are gone. Ending only the first process is not enough: the helpers live
 * on for a moment, longer on a busy computer, and still write in its folder while that is being deleted.
 */
async function stop(child) {
  if (!child.pid) return; // it never started
  const group = (sig) => { try { process.kill(-child.pid, sig); return true; } catch { return false; } }; // false: nobody is left
  if (!group('SIGKILL')) child.kill('SIGKILL');
  for (let i = 0; i < 200 && group(0); i++) await sleep(25);
}
/** Deletes the folder of one browser. The picture is already taken, so a folder that stays behind is only written in the log. */
async function clean(dir) {
  try { await fs.promises.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch (e) { console.error('A folder of the page browser was not deleted:', e.message); }
}
// Runs in the page. Presses a button that declines cookies, if there is one; it never accepts anything.
const DECLINE = `(() => { const b = [...document.querySelectorAll('button,[role=button]')].find((e) => e.offsetParent !== null && /^(reject|decline|refuse|only (necessary|essential)|necessary only|essential only)( all| non-essential| optional| additional| cookies)*$/i.test((e.innerText || '').trim())); if (b) b.click(); return !!b; })()`;
// Runs in the page. The smallest part that holds the words, brought into view.
const FIND = (t) => `(() => { const n = (s) => (s || '').replace(/[\\u2010-\\u2015]/g, '-').replace(/[\\u2018\\u2019]/g, "'").replace(/[\\u201c\\u201d]/g, '"').replace(/\\s+/g, ' ').toLowerCase(); const w = n(${JSON.stringify(t)}).trim();
  let e = [...document.body.querySelectorAll('*')].filter((x) => !/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(x.tagName) && n(x.innerText).includes(w) && x.getBoundingClientRect().height > 0).pop(); if (!e) return null;
  e = e.closest('tr') ? e.closest('table') || e : e.closest('p,li,h1,h2,h3,blockquote,figure') || e; const r = e.getBoundingClientRect(); return { y: r.y + scrollY, h: r.height }; })()`;

async function shoot(url, { text, width }) {
  const bin = chrome(); if (!bin) throw new HttpError(409, 'There is no Chrome on this computer, so the Studio can not take pictures of pages. Go on without it, and say so in your summary.');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-page-')); const px = await proxy(); let b; let timer;
  const work = async () => {
    b = start(bin, home, px.port);
    await b.send('Browser.setDownloadBehavior', { behavior: 'deny' });
    const { targetId } = await b.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await b.send('Target.attachToTarget', { targetId, flatten: true }); const s = (m, p) => b.send(m, p, sessionId);
    let status = null; let loaded = false; let main = null;
    b.on((m) => {
      if (m.sessionId !== sessionId) return;
      if (m.method === 'Page.loadEventFired') loaded = true;
      if (m.method === 'Network.responseReceived' && m.params.type === 'Document' && m.params.frameId === main) status = m.params.response.status;
      if (m.method === 'Page.javascriptDialogOpening') s('Page.handleJavaScriptDialog', { accept: false }).catch(() => {});
    });
    await s('Page.enable'); await s('Network.enable'); main = (await s('Page.getFrameTree')).frameTree.frame.id;
    await s('Emulation.setDeviceMetricsOverride', { width, height: 1100, deviceScaleFactor: Math.max(2, 1950 / width), mobile: false });
    const nav = await s('Page.navigate', { url: url.href });
    if (nav.errorText) throw px.state.blocked.has(url.hostname) ? refused() : new HttpError(502, 'The page did not open.');
    for (let i = 0; i < 60 && !loaded; i++) await sleep(250);
    await sleep(1500);
    const run = async (expression) => (await s('Runtime.evaluate', { expression, returnByValue: true })).result?.value;
    const said = String(await run('document.title + " " + (document.body ? document.body.innerText.slice(0, 1500) : "")') || '');
    // A page that turns programs away is left alone.
    if (status >= 400 || /verify (that )?you are (a )?human|just a moment\.\.\.|checking your browser|unusual traffic/i.test(said)) throw new HttpError(409, `The site does not let the Studio take this picture${status >= 400 ? ` (it answered ${status})` : ''}. Do not try another way in. Ask the user for a screenshot, or go on without it.`);
    if (await run(DECLINE)) await sleep(700);
    const now = String(await run('location.href')); address(now);
    const all = await run('document.documentElement.scrollHeight') || 1100; let y = 0; let h = Math.min(all, 1100); let found = null;
    if (text) {
      found = await run(FIND(text));
      if (!found) throw new HttpError(404, 'These words are not on the page. Check them, or leave them out to picture the top of the page.');
      y = Math.max(0, found.y - 40); h = Math.min(LIMITS.high, found.h + 80, Math.max(all, found.y + found.h) - y);
      await run(`scrollTo(0, ${Math.round(Math.max(0, y - 200))})`); await sleep(500);
    }
    const { data } = await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y, width, height: Math.max(1, h), scale: 1 } });
    const png = Buffer.from(data, 'base64'); if (png.length > LIMITS.bytes) throw new HttpError(413, 'The picture is too large. Name the words to show, so it covers less of the page.');
    const scale = Math.max(2, 1950 / width); return { png, address: now, width: Math.round(width * scale), height: Math.round(h * scale) };
  };
  try {
    return await Promise.race([work(), new Promise((ok, bad) => { timer = setTimeout(() => bad(new HttpError(504, 'The page took too long.')), LIMITS.ms); })]);
  } finally {
    clearTimeout(timer); px.close();
    if (b) await stop(b.child);
    await clean(home);
  }
}
let take = shoot;
/** Tests only: a picture without a browser. */
export const _setTake = (fn) => { take = fn || shoot; };

// ---------- the tool ----------
const TOOL = {
  name: 'page_picture', title: 'Picture of a web page',
  description: 'Take a sharp picture of a public web page and save it as a PNG in the project. Use this for proof shots of real pages: a browser does not start in your own commands. No sign-in. Give `text` to frame the passage or table that holds these exact words, otherwise you get the top of the page.',
  inputSchema: { type: 'object', required: ['url', 'save_as'], properties: {
    url: { type: 'string', description: 'The full public address, https://…' }, save_as: { type: 'string', description: 'New file in the project, ending in .png, for example assets/shot-report.png. Never replaces a file.' },
    text: { type: 'string', description: 'Words on the page to frame, copied exactly' }, width: { type: 'number', description: 'Width of the page in the browser, 480-1400. Default 780: large letters, good for vertical video.' } } },
  annotations: { readOnlyHint: true },
};
const used = new Map(); let last = Promise.resolve();

/** May this session use it? Agents that may read web pages and write files, in a project, and not in a test run. */
export const offered = (agent, { project, test } = {}) => !!project && !test && ['WebFetch', 'Write'].every((t) => agent.tools.includes(t) && !(agent.disallowedTools || []).includes(t));
export const HINT = 'Pictures of real web pages: use the tool mcp__studio__web__page_picture. Chrome does not start in your own commands.';

async function picture(a, by) {
  const url = address(a.url); const dir = projectDir(by.project); const name = String(a.save_as || '');
  if (!/\.png$/i.test(name)) throw new HttpError(400, 'save_as must end in .png.');
  if (/^(logs|run\.json|ledger\.jsonl)(\/|$)/i.test(name.replace(/^(\.\/)+/, ''))) throw new HttpError(400, 'Save it in assets/ or in the folder of your step.');
  const text = String(a.text || '').trim().slice(0, 300); const width = Math.round(Math.min(1400, Math.max(480, Number(a.width) || 780)));
  const key = by.id || `${by.project}/${by.step}`; const n = used.get(key) || 0;
  if (n >= LIMITS.perStep) throw new HttpError(429, `This step already took ${LIMITS.perStep} pictures. Go on with those.`);
  used.set(key, n + 1); if (used.size > 500) used.delete(used.keys().next().value);
  const dest = fresh(dir, name);
  const turn = last.then(() => take(url, { text, width })); last = turn.catch(() => {}); // one browser at a time
  const r = await turn; const tmp = path.join(path.dirname(dest), `.${path.basename(dest)}.${process.pid}.tmp`);
  fs.writeFileSync(tmp, r.png, { flag: 'wx' }); place(tmp, dest);
  return `Saved ${path.relative(dir, dest)}, ${r.width} x ${r.height} pixels, from ${new URL(r.address).origin}${new URL(r.address).pathname}. Look at it with Read and check that the words and numbers match before you use it.`;
}

/** Speaks the same small client language the gateway uses for every app. `by` is the running session. */
export function client(by) {
  return {
    listTools: async () => ({ tools: by?.project ? [TOOL] : [] }),
    callTool: async ({ name, arguments: a }) => {
      const say = (text, isError) => ({ ...(isError ? { isError: true } : {}), content: [{ type: 'text', text }] });
      if (name !== TOOL.name || !by?.project) return say('This tool is not available to this agent.', true);
      try { return say(await picture(a && typeof a === 'object' ? a : {}, by)); } catch (e) {
        if (!(e instanceof HttpError)) console.error('A page picture failed:', e.message);
        return say(e instanceof HttpError ? e.message : 'The picture could not be taken.', true);
      }
    },
    close: async () => {},
  };
}
export const tools = [TOOL];
