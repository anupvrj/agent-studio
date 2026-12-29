// Installing the tools from the page: only the fixed commands run, only for the Studio's own page before there is an
// account and only for a signed-in browser after that. The commands here are made up; nothing is really installed.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)); const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-install-'))); const bin = path.join(here, 'fake-agent.mjs');
Object.assign(process.env, { SUITE_ROOT: tmp, FAKE_DIR: tmp, CLAUDE_BIN: bin, CODEX_BIN: bin, STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault') });
const { handleApi } = await import('../server/api.js'); const guard = await import('../server/lib/guard.js'); const install = await import('../server/lib/install.js'); const { pick } = await import('../scripts/windows.mjs');
const srv = http.createServer(async (q, s) => { if (!(await handleApi(q, s))) { s.writeHead(404); s.end(); } }); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); const port = srv.address().port; const base = `http://127.0.0.1:${port}`;
after(() => { srv.close(); srv.closeAllConnections(); fs.rmSync(tmp, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });
const call = async (m, p, headers = {}, body) => { const r = await fetch(base + p, { method: m, headers: { 'content-type': 'application/json', ...headers }, body: m === 'POST' ? JSON.stringify(body || {}) : undefined }); return { status: r.status, body: await r.json().catch(() => ({})), headers: r.headers }; };
const page = { origin: base }; const ended = async () => { for (let i = 0; i < 400; i++) { const j = install.state(); if (j && !j.running) return j; await new Promise((r) => setTimeout(r, 50)); } throw new Error('still running'); };
const sh = (text) => [['/bin/sh', ['-c', text]]]; const own = path.join(tmp, '.studio', 'tools', 'ytdlp', 'bin');

test('before the account: the Studio’s own page may install, another page may not, and only what is on the list', async () => {
  const s = (await call('GET', '/api/install')).body; assert.deepEqual(s.tools.map((t) => t.id), ['node', 'ffmpeg', 'python', 'claude', 'codex', 'ytdlp', 'footage']); assert.equal(s.job, null);
  for (const t of s.tools) assert.equal(!!t.install, !t.installed, t.id);
  for (const h of [{}, { origin: 'http://localhost:9999' }, { origin: 'https://example.com' }]) assert.ok([401, 403].includes((await call('POST', '/api/install', h, { ids: ['ytdlp'] })).status));
  for (const ids of [undefined, [], 'ytdlp', ['rm -rf /'], ['ytdlp', 'x'], ['constructor'], ['__proto__']]) assert.equal((await call('POST', '/api/install', page, { ids })).status, 400);
  assert.equal(install.state(), null, 'nothing was started');
});

test('tools install one after another, one that fails says why, and the others go on', async () => {
  install._how({ ffmpeg: () => ({ show: 'fake ffmpeg', steps: sh('echo getting it; echo "Error: no space left on device" >&2; exit 1') }), ytdlp: () => ({ show: 'fake yt-dlp', steps: sh(`mkdir -p '${own}'; printf '#!/bin/sh\\necho 2026.12.01\\n' > '${own}/yt-dlp'; chmod +x '${own}/yt-dlp'`) }), python: () => ({ terminal: true, show: 'npm run setup' }) });
  process.env.PATH = '/usr/bin:/bin'; // no real ffmpeg in reach
  const r = await call('POST', '/api/install', page, { ids: ['ytdlp', 'ffmpeg', 'python'] }); assert.equal(r.status, 200); assert.equal((await call('POST', '/api/install', page, { ids: ['ytdlp'] })).status, 409);
  const j = await ended(); const x = (id) => j.items.find((i) => i.id === id);
  assert.deepEqual(j.items.map((i) => i.id), ['ffmpeg', 'python', 'ytdlp']); assert.equal(x('ytdlp').state, 'done'); assert.equal(x('ytdlp').version, '2026.12.01'); assert.equal(x('python').state, 'failed');
  if (x('ffmpeg').state !== 'done') assert.match(x('ffmpeg').says, /no space left/);
  assert.ok(j.log.includes('$ fake yt-dlp'));
});

test('a program that ends well without the tool being there counts as failed, and Stop ends what runs', async () => {
  install._how({ footage: () => ({ show: 'fake', steps: sh('sleep 30') }) });
  await call('POST', '/api/install', page, { ids: ['footage'] }); await new Promise((r) => setTimeout(r, 200)); const at = Date.now(); await call('POST', '/api/install/stop', page);
  const j = await ended(); assert.equal(j.items[0].state, 'stopped'); assert.ok(Date.now() - at < 5000);
});

test('after the account: only a browser that is signed in', async () => {
  let code = ''; guard._setShow((c) => { code = c; return { how: 'window', close() {} }; });
  const s = await call('POST', '/api/guard/start', page); const r = await call('POST', '/api/guard/confirm', page, { id: s.body.id, code, name: 'Test Owner', email: 'owner@example.com', password: 'a long test password' }); assert.equal(r.status, 200);
  for (const [m, p] of [['GET', '/api/install'], ['GET', '/api/install/job'], ['POST', '/api/install'], ['POST', '/api/install/stop']]) assert.equal((await call(m, p, page, { ids: ['ytdlp'] })).status, 401, p);
  const mine = { ...page, cookie: r.headers.get('set-cookie').split(';')[0], 'x-studio-key': r.body.key }; assert.equal((await call('GET', '/api/install', mine)).status, 200); assert.equal((await call('POST', '/api/install', mine, { ids: ['nothing'] })).status, 400);
});

test('Windows: the default Linux is used, never the private one of Docker', () => {
  assert.deepEqual(pick('  NAME              STATE           VERSION\n* docker-desktop    Running         2\n  Ubuntu            Stopped         2\n'), { star: false, name: 'Ubuntu', version: 2 });
  assert.equal(pick('  NAME      STATE    VERSION\n* Debian    Running  1\r\n  Ubuntu    Running  2\n').name, 'Debian'); assert.equal(pick(''), null); assert.equal(pick('Windows Subsystem for Linux has no installed distributions.'), null);
});
