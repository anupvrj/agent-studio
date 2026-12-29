// The live connection: one per browser, let go when a page is left, back after a drop, sleep and the Back button. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { makeStream } from '../lib/stream.js';

const here = path.dirname(fileURLToPath(import.meta.url)); const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-stream-')));
Object.assign(process.env, { SUITE_ROOT: tmp, FAKE_DIR: tmp, CLAUDE_BIN: path.join(here, 'fake-agent.mjs'), CODEX_BIN: path.join(here, 'fake-agent.mjs'), STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault'), PORT: '0' });
const { handleApi } = await import('../server/api.js'); const { headers } = await import('./browser.mjs');
const srv = http.createServer((q, r) => handleApi(q, r)).listen(0); await new Promise((r) => srv.on('listening', r)); const base = `http://127.0.0.1:${srv.address().port}`;
test.after(() => { srv.closeAllConnections(); srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); setTimeout(() => process.exit(process.exitCode || 0), 200).unref?.(); });
const tick = () => new Promise((r) => setImmediate(() => setImmediate(r)));

/** One browser with tabs: the lock, the channel and the connections, small. */
function browser() {
  const open = new Set(); const buses = new Set(); let held = null; const line = []; const err = () => Object.assign(new Error('gone'), { name: 'AbortError' });
  const next = () => { while (!held && line.length) { const x = line.shift(); if (!x.dead) grant(x); } };
  const grant = (x) => { held = x; Promise.resolve(x.fn({})).then(() => { if (held === x) { held = null; next(); } x.ok(); }); };
  const request = (name, o, fn) => new Promise((ok, no) => {
    const x = { fn, ok, no }; o.signal?.addEventListener('abort', () => { if (held !== x) { x.dead = true; no(err()); } });
    queueMicrotask(() => { if (o.steal) { const old = held; held = null; old?.no(err()); grant(x); } else if (!held) grant(x); else if (o.ifAvailable) Promise.resolve(fn(null)).then(ok, no); else line.push(x); });
  });
  class ES extends EventTarget { constructor() { super(); this.readyState = 0; open.add(this); } up() { this.readyState = 1; this.onopen?.(); } say(t, d) { const e = new Event(t); e.data = JSON.stringify(d); this.dispatchEvent(e); } close() { this.readyState = 2; open.delete(this); } }
  class Bus { constructor() { buses.add(this); } postMessage(m) { for (const b of buses) if (b !== this) b.onmessage?.({ data: structuredClone(m) }); } close() { buses.delete(this); } }
  const tab = (extra) => { const w = Object.assign(new EventTarget(), { document: Object.assign(new EventTarget(), { hidden: false }), navigator: { locks: { request } }, BroadcastChannel: Bus, EventSource: ES }, extra); const got = []; const on = makeStream(w); on('run', (d) => got.push(d.id)); on('reconnect', () => got.push('again'));
    return { w, got, leave: () => w.dispatchEvent(new Event('pagehide')), back: () => w.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true })), hide: (h) => { w.document.hidden = h; w.document.dispatchEvent(new Event('visibilitychange')); } }; };
  return { open, tab, one: () => { assert.equal(open.size, 1); return [...open][0]; } };
}

test('seven tabs share one connection; when its tab goes, the next one takes over and all load again', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] }); const b = browser(); const tabs = Array.from({ length: 7 }, () => b.tab()); await tick();
  b.one().up(); b.one().say('run', { id: 1 }); for (const x of tabs) assert.deepEqual(x.got, [1]);
  tabs[0].leave(); await tick(); b.one().up(); for (const x of tabs.slice(1)) assert.deepEqual(x.got, [1, 'again']); assert.deepEqual(tabs[0].got, [1]);
  b.one().say('run', { id: 2 }); assert.deepEqual(tabs[6].got, [1, 'again', 2]); for (const x of tabs) x.leave(); await tick(); assert.equal(b.open.size, 0);
});

test('fifteen fast reloads: each page lets go of its connection, also in a browser without locks', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  for (const extra of [{}, { navigator: {} }, { BroadcastChannel: undefined }]) { const b = browser(); for (let i = 0; i < 15; i += 1) { const x = b.tab(extra); await tick(); b.one(); x.leave(); assert.equal(b.open.size, 0); await tick(); } }
});

test('a drop, sleep, a dead connection, the Back button and a hidden tab: it comes back and loads again', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1e12 }); const b = browser(); const x = b.tab(); await tick(); b.one().up(); assert.deepEqual(x.got, []);
  b.one().up(); assert.deepEqual(x.got.splice(0), ['again'], 'the browser connected again by itself');
  { const e = b.one(); e.readyState = 2; e.onerror(); assert.equal(b.open.size, 0); t.mock.timers.tick(3000); b.one().up(); assert.deepEqual(x.got.splice(0), ['again']); }
  { const e = b.one(); t.mock.timers.tick(40000); e.say('ping', {}); t.mock.timers.tick(40000); assert.equal(b.one(), e, 'pings keep it'); t.mock.timers.tick(30000); assert.notEqual(b.one(), e, 'silence: a new one'); b.one().up(); assert.deepEqual(x.got.splice(0), ['again']); }
  x.leave(); assert.equal(b.open.size, 0); x.back(); await tick(); b.one().up(); assert.deepEqual(x.got.splice(0), ['again']);
  x.hide(true); t.mock.timers.tick(15000); assert.equal(b.open.size, 0); x.hide(false); await tick(); b.one().up(); assert.deepEqual(x.got.splice(0), ['again']);
  x.hide(true); t.mock.timers.tick(5000); x.hide(false); t.mock.timers.tick(15000); b.one(); assert.deepEqual(x.got, []);
  x.leave();
});

test('a tab that holds the lock but is silent loses it to another one', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1e12 }); const b = browser(); const a = b.tab(); await tick(); b.one().up(); const c = b.tab(); await tick(); const dead = b.one();
  a.w.EventSource = class { close() {} addEventListener() {} }; // whatever this tab opens now stays silent
  for (let i = 0; i < 30 && [...b.open][0] !== undefined && [...b.open][0] === dead; i += 1) { t.mock.timers.tick(5000); await tick(); }
  for (let i = 0; i < 14 && !b.open.size; i += 1) { t.mock.timers.tick(5000); await tick(); }
  b.one().up(); assert.equal(c.got.at(-1), 'again'); b.one().say('run', { id: 9 }); assert.equal(c.got.at(-1), 9); assert.equal(a.got.at(-1), 9); a.leave(); c.leave(); await tick();
});

test('the Studio keeps three streams per browser and closes the oldest, with its connection', async () => {
  const open = () => new Promise((ok) => { const s = { text: '', ended: false, closed: false }; const q = http.get(`${base}/api/stream?logs=1`, { headers: headers(base), agent: false }, (r) => { s.r = r; r.on('data', (d) => { s.text += d; }); r.on('end', () => { s.ended = true; }); r.on('error', () => {}); r.socket.on('close', () => { s.closed = true; }); ok(s); }); s.q = q; q.on('error', () => {}); });
  const l = []; for (let i = 0; i < 8; i += 1) l.push(await open()); await new Promise((r) => setTimeout(r, 100));
  assert.deepEqual(l.map((s) => s.ended && s.closed), [true, true, true, true, true, false, false, false]); assert.match(l[0].text, /event: bye/); assert.ok(!/bye/.test(l[7].text)); for (const s of l) s.q.destroy();
});
