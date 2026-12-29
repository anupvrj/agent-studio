// The Studio takes pictures of public web pages for agents. Checked here: which addresses are refused (also behind a name, a
// redirect, or a picture inside a page), the limits, who gets the tool, and one real picture of a page this test serves itself.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-web-'))); const realHome = os.userInfo().homedir;
Object.assign(process.env, { SUITE_ROOT: tmp, STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_VAULT_DIR: path.join(tmp, 'vault') });
process.env.HOME = realHome; const web = await import('../server/lib/web-pictures.js'); const bin = web.chrome(); process.env.HOME = tmp;
fs.mkdirSync(path.join(tmp, 'projects', 'one', 'assets'), { recursive: true }); fs.mkdirSync(path.join(tmp, '.claude', 'agents'), { recursive: true });
const agentFile = (n, tools) => fs.writeFileSync(path.join(tmp, '.claude', 'agents', `${n}.md`), `---\nname: ${n}\ndescription: Works.\ntools: ${tools}\n---\n\nWork.\n`);
agentFile('hunter', 'Read, Write, WebFetch'); agentFile('writer', 'Read, Write');
const gateway = await import('../server/lib/gateway.js'); const agents = await import('../server/lib/agents.js');
after(() => { fs.rmSync(tmp, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });
const by = (more) => ({ agent: 'hunter', project: 'one', step: 'assets', id: 'a', ...more });
const call = async (args, who = by()) => { const r = await gateway.callTool('web__page_picture', args, ['web'], null, who); return { error: !!r.isError, text: r.content[0].text }; };

test('only public addresses count', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '255.255.255.255', '::1', '::', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1', '::ffff:8.8.8.8', '64:ff9b::7f00:1', '2002:7f00:1::', '2001:db8::1', 'nonsense']) assert.equal(web.isPublic(ip), false, ip);
  for (const ip of ['8.8.8.8', '104.18.33.45', '2606:4700::6810:1']) assert.equal(web.isPublic(ip), true, ip);
  for (const u of ['http://localhost:4700/', 'https://127.0.0.1/', 'http://2130706433/', 'http://0x7f.1/', 'http://[::1]/', 'https://printer.local/', 'https://intranet/', 'https://example.com:8443/', 'file:///etc/passwd', 'ftp://example.com/', 'https://a:b@example.com/', 'about:blank', '']) assert.throws(() => web.address(u), (e) => e.status === 400, u);
  assert.equal(web.address('https://example.com/news?a=1').hostname, 'example.com');
});

test('the proxy checks every connection by the address behind the name', async () => {
  const site = net.createServer((s) => s.end('HTTP/1.1 200 OK\r\ncontent-length: 2\r\n\r\nok')); await new Promise((ok) => site.listen(0, '127.0.0.1', ok));
  const dialled = []; const names = { 'good.test': ['93.184.215.14'], 'mixed.test': ['93.184.215.14', '10.0.0.5'], 'inside.test': ['127.0.0.1'] };
  web._setNet({ lookup: async (h) => names[h] || [], dial: (ip, port) => { dialled.push(`${ip}:${port}`); return net.connect(site.address().port, '127.0.0.1'); } });
  const px = await web.proxy();
  const connect = (to) => new Promise((ok) => { const r = http.request({ port: px.port, host: '127.0.0.1', method: 'CONNECT', path: to }); r.on('connect', (x, s) => { s.destroy(); ok(x.statusCode); }); r.on('error', () => ok(0)); r.end(); });
  const plain = (to) => new Promise((ok) => { http.get({ port: px.port, host: '127.0.0.1', path: to }, (x) => { x.resume(); ok(x.statusCode); }).on('error', () => ok(0)); });
  assert.equal(await connect('good.test:443'), 200); assert.equal(await plain('http://good.test/'), 200);
  for (const t of ['inside.test:443', 'mixed.test:443', '127.0.0.1:443', '[::1]:443', 'good.test:4700', 'unknown.test:443']) assert.equal(await connect(t), 403, t);
  assert.equal(await plain('http://inside.test/'), 403); assert.equal(await plain('http://good.test:4700/'), 403);
  assert.deepEqual([...new Set(dialled)], ['93.184.215.14:443', '93.184.215.14:80'], 'it connects to the address it checked, and to nothing else');
  px.close(); site.close();
});

test('who gets the tool, where it saves, and how often', async () => {
  const hunter = agents.getAgent('hunter');
  assert.equal(web.offered(hunter, { project: 'one' }), true); assert.equal(web.offered(hunter, {}), false); assert.equal(web.offered(hunter, { project: 'one', test: true }), false);
  assert.equal(web.offered(agents.getAgent('writer'), { project: 'one' }), false);
  assert.deepEqual((await gateway.listTools(['web'], null, by())).tools.map((t) => t.name), ['web__page_picture']);
  assert.deepEqual((await gateway.listTools(['web'], null, by({ test: true }))).tools, []); assert.deepEqual((await gateway.listTools(['web'], null, by({ project: null }))).tools, []);
  let taken = 0; web._setTake(async (u) => { taken++; return { png: Buffer.from('png'), address: u.href, width: 1950, height: 900 }; });
  const ok = await call({ url: 'https://example.com/a?token=x', save_as: 'assets/a.png' });
  assert.equal(ok.error, false); assert.match(ok.text, /assets\/a\.png, 1950 x 900/); assert.doesNotMatch(ok.text, /token/); assert.equal(fs.readFileSync(path.join(tmp, 'projects/one/assets/a.png'), 'utf8'), 'png');
  for (const save_as of ['assets/a.png', '../two/b.png', '/tmp/b.png', 'run.json', 'logs/b.png', '.hidden/b.png', 'assets/b.html']) assert.equal((await call({ url: 'https://example.com/', save_as })).error, true, save_as);
  assert.equal((await call({ url: 'http://127.0.0.1:4700/', save_as: 'assets/c.png' })).error, true); assert.equal(taken, 1, 'nothing else was opened');
  for (let i = 0; i < web.LIMITS.perStep + 3; i++) await call({ url: 'https://example.com/', save_as: `assets/n${i}.png` }, by({ id: 'many' }));
  assert.equal(taken, 1 + web.LIMITS.perStep); assert.match((await call({ url: 'https://example.com/', save_as: 'assets/z.png' }, by({ id: 'many' }))).text, /already took/);
  web._setTake(null);
});

test('a real picture, and walls that hold inside the browser', { skip: !bin && 'no Chrome here' }, async () => {
  process.env.STUDIO_CHROME = bin; const hits = [];
  const site = http.createServer((q, s) => { hits.push(`${q.headers.host}${q.url}`);
    if (q.url === '/away') { s.writeHead(302, { location: 'http://127.0.0.1:4700/api/settings' }); return s.end(); }
    if (q.url === '/hop') { s.writeHead(302, { location: 'http://inside.test/secret' }); return s.end(); }
    if (q.url === '/no') { s.writeHead(403); return s.end('no'); }
    s.setHeader('content-type', 'text/html; charset=utf-8'); s.end('<title>Report</title><body style="margin:0"><h1>Report</h1><img src="http://inside.test/pixel"><div style="height:3000px"></div><p>The model’s score was 62.7% here.</p>'); });
  await new Promise((ok) => site.listen(0, '127.0.0.1', ok));
  web._setNet({ lookup: async (h) => ({ 'site.test': ['93.184.215.14'], 'inside.test': ['192.168.0.9'] }[h] || []), dial: () => net.connect(site.address().port, '127.0.0.1') });
  const r = await call({ url: 'http://site.test/report', save_as: 'assets/real.png', text: "model's score was 62.7%" }, by({ id: 'real' }));
  assert.equal(r.error, false, r.text); const png = fs.readFileSync(path.join(tmp, 'projects/one/assets/real.png'));
  assert.equal(png.subarray(1, 4).toString(), 'PNG'); assert.equal(png.readUInt32BE(16), 1950); assert.ok(png.readUInt32BE(20) < 600, 'framed on the passage, not the whole page');
  for (const p of ['away', 'hop', 'no']) assert.equal((await call({ url: `http://site.test/${p}`, save_as: `assets/${p}.png` }, by({ id: 'real' }))).error, true, p);
  assert.match((await call({ url: 'http://site.test/no', save_as: 'assets/no.png' }, by({ id: 'real' }))).text, /403.*Do not try another way/);
  assert.match((await call({ url: 'http://site.test/report', save_as: 'assets/w.png', text: 'words that are not there' }, by({ id: 'real' }))).text, /not on the page/);
  assert.ok(!hits.some((h) => h.startsWith('inside.test') || h.startsWith('127.')), hits.join()); assert.deepEqual(fs.readdirSync(path.join(tmp, 'projects/one/assets')).filter((n) => /away|hop|no\.png|w\.png|tmp/.test(n)), []);
  site.close(); site.closeAllConnections();
});

test('a helper of the browser that still writes never costs the picture, and nothing stays behind', async () => {
  // A stand-in for Chrome with one helper process that keeps writing in the browser's folder, as the real helpers do for a moment on a busy computer.
  const pids = path.join(tmp, 'helper.pid'); const fake = path.join(tmp, 'fake-chrome.mjs');
  fs.writeFileSync(fake, `#!${process.execPath}
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process';
const home = process.argv.find((a) => a.startsWith('--user-data-dir=')).slice(16);
if (process.argv.includes('--helper')) { let n = 0; for (;;) { const d = path.join(home, 'Default', 'd' + (n++ % 50)); try { fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'f' + n), 'x'); } catch { /* being deleted */ } } }
const helper = spawn(process.execPath, [process.argv[1], '--helper', '--user-data-dir=' + home], { stdio: 'ignore' }); fs.writeFileSync(${JSON.stringify(pids)}, JSON.stringify({ pid: helper.pid, home }));
const out = fs.createWriteStream(null, { fd: 4 }); const say = (m) => out.write(JSON.stringify(m) + '\\0'); let buf = '';
fs.createReadStream(null, { fd: 3 }).setEncoding('utf8').on('data', (c) => { buf += c; let i; while ((i = buf.indexOf('\\0')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); const e = m.params.expression || '';
  const value = e === 'location.href' ? 'http://site.test/' : e.includes('scrollHeight') ? 900 : e.startsWith('document.title') ? 'Report' : false;
  say({ id: m.id, result: { 'Target.createTarget': { targetId: 't' }, 'Target.attachToTarget': { sessionId: 's' }, 'Page.getFrameTree': { frameTree: { frame: { id: 'f' } } }, 'Runtime.evaluate': { result: { value } }, 'Page.captureScreenshot': { data: Buffer.from('png').toString('base64') } }[m.method] || {} });
  if (m.method === 'Page.navigate') say({ method: 'Page.loadEventFired', sessionId: 's', params: {} }); } });
`, { mode: 0o755 });
  const was = process.env.STUDIO_CHROME; process.env.STUDIO_CHROME = fake;
  try {
    const r = await call({ url: 'http://site.test/', save_as: 'assets/busy.png' }, by({ id: 'busy' })); const { pid, home } = JSON.parse(fs.readFileSync(pids, 'utf8'));
    let lives = true; try { process.kill(pid, 0); } catch { lives = false; } if (lives) process.kill(pid, 'SIGKILL');
    assert.equal(r.error, false, r.text); assert.equal(fs.readFileSync(path.join(tmp, 'projects/one/assets/busy.png'), 'utf8'), 'png');
    assert.equal(lives, false, 'the helper ended with the browser'); assert.equal(fs.existsSync(home), false, 'its folder is gone');
  } finally { if (was === undefined) delete process.env.STUDIO_CHROME; else process.env.STUDIO_CHROME = was; }
});
