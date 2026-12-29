// The owner's account on this computer: who can make it, sign in, change it and get back in. No internet.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)); const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-login-'))); const bin = path.join(here, 'fake-agent.mjs');
Object.assign(process.env, { SUITE_ROOT: tmp, FAKE_DIR: tmp, CLAUDE_BIN: bin, CODEX_BIN: bin, STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault'), PORT: '0' });
const said = []; for (const k of ['log', 'error', 'warn', 'info']) { const old = console[k]; console[k] = (...a) => { said.push(a.join(' ')); old(...a); }; }
const { handleApi } = await import('../server/api.js'); const guard = await import('../server/lib/guard.js'); const login = await import('../server/lib/login.js'); const vault = await import('../server/lib/vault.js');
const srv = http.createServer((q, s) => handleApi(q, s)); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); const base = `http://127.0.0.1:${srv.address().port}`;
after(() => { srv.close(); srv.closeAllConnections(); fs.rmSync(tmp, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });

const ask = async (method, p, body, b, origin = base) => { const r = await fetch(base + p, { method, headers: { 'content-type': 'application/json', ...(origin ? { origin } : {}), ...(b ? { cookie: b.cookie, 'x-studio-key': b.key } : {}) }, body: body && JSON.stringify(body) }); const json = await r.json(); return { status: r.status, json, b: json.key ? { cookie: r.headers.get('set-cookie').split(';')[0], key: json.key } : null }; };
let code = ''; let forReset = null; guard._setShow((c, name, reset) => { code = c; forReset = reset; return { how: 'window', close() {} }; });
const withCode = async (fields) => { const s = await ask('POST', '/api/guard/start', {}); return ask('POST', '/api/guard/confirm', { ...fields, id: s.json.id, code }); };
const signIn = (email, password) => ask('POST', '/api/guard/signin', { email, password });
const works = async (b) => (await ask('GET', '/api/settings', undefined, b)).status === 200;
const me = { name: 'Test  Owner ', email: 'Owner@Example.com', password: 'first test password' };

test('a browser from before there were accounts makes one without a code; nobody else can', async () => {
  const old = guard.letIn('Chrome'); const b = { cookie: `studio_browser=${old.cookie}`, key: old.key };
  assert.deepEqual((await ask('GET', '/api/login', undefined, b)).json, { account: null }); assert.deepEqual((await ask('GET', '/api/guard/state')).json, { account: false });
  assert.equal((await ask('POST', '/api/login', me)).status, 401); assert.equal((await ask('POST', '/api/login', me, { cookie: b.cookie, key: 'x' })).status, 401); assert.equal((await signIn(me.email, me.password)).status, 409);
  for (const [field, value] of [['name', ' '], ['email', 'nobody'], ['password', 'short'], ['password', 'aaaaaaaaaaaa'], ['password', undefined]]) { const r = await ask('POST', '/api/login', { ...me, [field]: value }, b); assert.equal(r.status, 400); assert.equal(r.json.field, field); }
  const r = await ask('POST', '/api/login', me, b); assert.equal(r.status, 200); assert.equal(r.json.account.name, 'Test Owner'); assert.equal(r.json.account.email, 'owner@example.com'); assert.ok(await works(b), 'it stays signed in');
  assert.equal((await ask('POST', '/api/login', { ...me, name: 'Other' }, b)).status, 409); assert.deepEqual((await ask('GET', '/api/guard/state')).json, { account: true });
  vault.del('login');
});

test('in a new browser the first account needs the code, and a mistake in the form does not use it up', async () => {
  const s = await ask('POST', '/api/guard/start', {}); assert.equal(forReset, false);
  for (let i = 0; i < 6; i++) assert.equal((await ask('POST', '/api/guard/confirm', { ...me, password: 'short', id: s.json.id, code })).json.field, 'password');
  const r = await ask('POST', '/api/guard/confirm', { ...me, id: s.json.id, code }); assert.equal(r.status, 200); assert.ok(await works(r.b)); assert.ok(login.exists());
});

test('sign in: right, wrong, from another page, and too many guesses', async () => {
  const r = await signIn(' OWNER@example.com', me.password); assert.equal(r.status, 200); assert.ok(await works(r.b));
  assert.equal((await ask('POST', '/api/guard/signin', me, null, 'http://127.0.0.1:9')).status, 403); assert.equal((await ask('POST', '/api/guard/signin', me, null, null)).status, 403);
  const a = await signIn('else@example.com', me.password); const b = await signIn(me.email, 'wrong password'); assert.equal(a.status, 400); assert.deepEqual(a.json, b.json, 'does not say which one was wrong');
  const many = await Promise.all(Array.from({ length: 12 }, () => signIn(me.email, 'wrong password'))); assert.equal(many.filter((x) => x.status === 400).length, 3, 'guesses at the same time count too');
  assert.equal((await signIn(me.email, me.password)).status, 429); assert.ok(await works(r.b), 'who is in stays in');
});

test('a forgotten password: the code sets a new one, ends the wait and signs all others out', async () => {
  const s = await ask('POST', '/api/guard/start', {}); assert.equal(forReset, true, 'the window says it is about the password'); login._forgetTries();
  const old = await signIn(me.email, me.password); assert.ok(await works(old.b));
  const r = await ask('POST', '/api/guard/confirm', { id: s.json.id, code, password: 'second test password', email: 'thief@example.com' }); assert.equal(r.status, 200);
  assert.ok(await works(r.b)); assert.ok(!(await works(old.b))); assert.equal(login.owner().email, 'owner@example.com', 'only the password changes');
  assert.equal((await signIn(me.email, me.password)).status, 400); assert.equal((await signIn(me.email, 'second test password')).status, 200);
});

test('the Account page: name, email and password', async () => {
  const b = (await signIn(me.email, 'second test password')).b; const other = (await signIn(me.email, 'second test password')).b; const set = (x) => ask('PATCH', '/api/login', x, b);
  assert.equal((await set({ name: 'New name' })).json.account.name, 'New name');
  assert.equal((await set({ email: 'new@example.com' })).json.field, 'password'); assert.equal((await set({ email: 'new@example.com', password: 'second test password' })).json.account.email, 'new@example.com');
  assert.equal((await set({ newPassword: 'short', password: 'second test password' })).json.field, 'newPassword'); assert.equal((await set({ newPassword: 'third test password' })).json.field, 'password'); assert.ok(await works(other));
  assert.equal((await set({ newPassword: 'third test password', password: 'second test password' })).status, 200); assert.ok(await works(b)); assert.ok(!(await works(other)));
  assert.equal((await signIn('new@example.com', 'third test password')).status, 200);
});

test('no password in an answer, a file or a log', async () => {
  const r = await withCode({ password: 'fourth test password' }); const words = ['first', 'second', 'third', 'fourth'].map((x) => `${x} test password`); const seen = JSON.stringify([(await ask('GET', '/api/login', undefined, r.b)).json, vault.get('login'), said]);
  assert.deepEqual(Object.keys((await ask('GET', '/api/login', undefined, r.b)).json.account).sort(), ['email', 'name', 'passwordAt', 'since']);
  for (const f of fs.readdirSync(tmp, { recursive: true, withFileTypes: true })) if (f.isFile()) { const t = fs.readFileSync(path.join(f.parentPath, f.name), 'utf8'); for (const w of words) assert.ok(!t.includes(w), f.name); }
  for (const w of words) assert.ok(!seen.includes(w));
});
