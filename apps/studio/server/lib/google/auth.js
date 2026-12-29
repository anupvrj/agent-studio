// Google sign-in for a desktop app: the user's own key file, OAuth 2.0 with PKCE, and a one-time address on 127.0.0.1.
// Vault entries: google.key (client id and secret) and google.tokens (refresh token, account, granted scopes).
// Each workspace signs in with a Google account of its own (google.tokens.<workspace>); the key file is one for all.
// Access tokens stay in memory. Nothing here returns or logs a key or a token.
import http from 'node:http';
import crypto from 'node:crypto';
import { HttpError } from '../util.js';
import * as vault from '../vault.js';
import * as cfg from './config.js';
import * as workspaces from '../workspaces.js';

const KEY = 'google.key'; const TOKENS = () => workspaces.own('google.tokens');
const SIGNIN_MS = () => (process.env.STUDIO_GOOGLE_TEST === '1' && Number(process.env.STUDIO_GOOGLE_TEST_SIGNIN_MS)) || 5 * 60000;
const err = (status, message, code) => Object.assign(new HttpError(status, message), code ? { extra: { code } } : {});

// For each workspace: access { token, until }, refreshing, and epoch, which goes up when the key or the sign-in changes, so a
// late answer for the old one is dropped.
const memory = new Map();
const mem = () => { const w = workspaces.current(); if (!memory.has(w)) memory.set(w, { access: null, refreshing: null, epoch: 0 }); return memory.get(w); };
const reset = () => { const m = mem(); m.epoch++; m.access = null; m.refreshing = null; };
/** Another key ends the sign-in of every workspace. */
async function signoutAll() { const l = []; for (const w of workspaces.list()) l.push(await workspaces.run(w.id, signout)); return l.find((r) => !r.revoked) || l[0]; }

// ---------- key ----------
/** `input` is the text of the file from Google Cloud, or the same thing already parsed. */
export async function saveKey(input) {
  let j = input;
  if (typeof input === 'string') {
    if (input.length > 20000) throw err(400, 'That file is too big to be a Google key.', 'bad-key');
    try { j = JSON.parse(input.replace(/^\ufeff/, '')); } catch { throw err(400, 'That file is not a Google key. Download the JSON file from Google Cloud and add it as it is.', 'bad-key'); }
  }
  if (!j || typeof j !== 'object' || Array.isArray(j)) throw err(400, 'That file is not a Google key.', 'bad-key');
  if (j.type === 'service_account') throw err(400, 'That is a service account key. Create an OAuth client of the type "Desktop app" instead.', 'bad-key');
  if (j.web) throw err(400, 'That key is for a web app. Create one of the type "Desktop app" instead.', 'bad-key');
  const k = j.installed;
  if (!k || typeof k !== 'object') throw err(400, 'That is not a "Desktop app" key. In Google Cloud, create an OAuth client, choose "Desktop app" and download its file.', 'bad-key');
  const id = String(k.client_id || ''); const secret = String(k.client_secret || '');
  if (!/^[\w.-]{5,200}\.apps\.googleusercontent\.com$/.test(id)) throw err(400, 'The client ID is missing from that file. Download it again from Google Cloud.', 'bad-key');
  if (!/^[\x21-\x7e]{8,200}$/.test(secret)) throw err(400, 'The client secret is missing from that file. Create a new key and download it right away.', 'bad-key');
  // The addresses inside the file are ignored on purpose: the Studio only talks to Google's own.
  const old = vault.get(KEY);
  if (old && old.clientId !== id) await signoutAll();
  cancelSignin();
  vault.set(KEY, { clientId: id, clientSecret: secret, savedAt: new Date().toISOString() });
  for (const m of memory.values()) m.epoch++;
}
export async function deleteKey() { cancelSignin(); const r = await signoutAll(); vault.del(KEY); return r; }
export const keyInfo = () => { const k = vault.get(KEY); return { saved: !!k, savedAt: k?.savedAt || null }; };

// ---------- sign-in ----------
const jobs = new Map(); // id -> { id, status, message, missing, at, close }
let current = null;
const publicJob = (j) => ({ jobId: j.id, status: j.status, message: j.message || null, missing: j.missing || [] });
export function job(id) { const j = jobs.get(id); if (!j) throw new HttpError(404, 'That sign-in is not known here. Start again.'); return publicJob(j); }
export const signingIn = () => (current?.status === 'waiting' && current.workspace === workspaces.current() ? current.id : null);
function finish(j, status, message, extra = {}) {
  if (j.status !== 'waiting') return;
  Object.assign(j, { status, message, ...extra });
  clearTimeout(j.timer); if (current === j) current = null;
  j.server.close(); setTimeout(() => j.server.closeAllConnections(), 500).unref();
}
export function cancelSignin(message = 'This sign-in was replaced by a newer one.') { if (current) finish(current, 'cancelled', message); }

const page = (title, text) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><body style="font:16px/24px system-ui;margin:20vh auto;max-width:420px;padding:0 24px;color:#121826"><h1 style="font-size:24px">${title}</h1><p>${text}</p></body></html>`;
const same = (a, b) => { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

/** Opens a one-time address on this computer and returns Google's sign-in page for it. */
export async function signin() {
  const key = vault.get(KEY);
  if (!key) throw err(400, 'Add your Google key first.', 'no-key');
  if (Object.values(cfg.choices().levels).every((l) => l === 'off')) throw err(400, 'Turn on at least one Google service first.', 'nothing-on');
  cancelSignin();
  const verifier = crypto.randomBytes(48).toString('base64url');
  const state = crypto.randomBytes(24).toString('base64url');
  const j = { id: crypto.randomBytes(9).toString('base64url'), status: 'waiting', at: Date.now(), workspace: workspaces.current() };
  let taken = false; let redirect;
  j.server = http.createServer(async (req, res) => {
    const say = (status, title, text) => { res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'", connection: 'close' }); res.end(page(title, text)); };
    let u; try { u = new URL(req.url, redirect); } catch { return say(400, 'Not found', ''); }
    if (req.method !== 'GET' || u.pathname !== '/' || req.headers.host !== new URL(redirect).host) return say(404, 'Not found', '');
    // A call without the right state did not come from this sign-in. It is refused, and the real one can still finish.
    if (taken || j.status !== 'waiting' || !same(u.searchParams.get('state') || '', state)) return say(400, 'This sign-in link is not valid', 'Go back to Agent Studio and press Sign in with Google again.');
    taken = true;
    const refused = u.searchParams.get('error'); const code = u.searchParams.get('code');
    if (refused || !code) {
      const m = refused === 'access_denied' ? 'You did not allow access, so nothing was connected.' : 'Google did not finish the sign-in. Try again.';
      say(200, 'Not connected', m); return finish(j, 'failed', m);
    }
    try {
      const missing = await workspaces.run(j.workspace, () => exchange({ key, code, verifier, redirect, stillWanted: () => j.status === 'waiting' && workspaces.has(j.workspace) }));
      const names = missing.map((id) => cfg.service(id).name).join(', ');
      const m = names ? `Signed in, but ${names} was not allowed. Sign in again and tick every box.` : 'Google is connected.';
      say(200, 'Google is connected', `${names ? `${m} ` : ''}You can close this tab and go back to Agent Studio.`);
      finish(j, 'done', m, { missing });
    } catch (e) { const m = e instanceof HttpError ? e.message : 'The sign-in could not be finished. Try again.'; say(200, 'Not connected', 'Go back to Agent Studio to see what went wrong.'); finish(j, 'failed', m); }
  });
  await new Promise((resolve, reject) => { j.server.once('error', reject); j.server.listen(0, '127.0.0.1', resolve); });
  if (current) cancelSignin(); // two presses at the same moment: the last one wins
  redirect = `http://127.0.0.1:${j.server.address().port}`;
  j.timer = setTimeout(() => finish(j, 'expired', 'The sign-in took too long. Start again.'), SIGNIN_MS()); j.timer.unref();
  for (const [id, x] of jobs) if (x.status !== 'waiting' && Date.now() - x.at > 3600000) jobs.delete(id);
  jobs.set(j.id, j); current = j;
  const u = new URL(cfg.endpoints().auth);
  const email = vault.get(TOKENS())?.email;
  for (const [k, v] of Object.entries({
    client_id: key.clientId, redirect_uri: redirect, response_type: 'code', scope: cfg.wantedScopes().join(' '), state,
    code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', prompt: 'consent', ...(email ? { login_hint: email } : {}),
  })) u.searchParams.set(k, v);
  return { jobId: j.id, url: u.href };
}

async function tokenCall(params) {
  let r; let t;
  try {
    r = await fetch(cfg.endpoints().token, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params), redirect: 'error', signal: AbortSignal.timeout(20000) });
    t = await r.json().catch(() => ({}));
  } catch { throw err(502, 'Google could not be reached. Check your internet connection.', 'network'); }
  if (r.ok && t.access_token) return t;
  // Only Google's short error name is used. The rest of the answer is never shown or logged.
  const name = /^[a-z_]{1,40}$/.test(t.error || '') ? t.error : `error ${r.status}`;
  if (name === 'invalid_client' || name === 'unauthorized_client') throw err(400, 'Google refused your key. It may have been deleted. Add a new key file.', 'bad-key');
  throw Object.assign(err(502, `Google refused the sign-in (${name}).`, name), { google: name });
}
const remember = (t) => { mem().access = { token: t.access_token, until: Date.now() + Math.max(30, (Number(t.expires_in) || 3600) - 60) * 1000 }; };

async function exchange({ key, code, verifier, redirect, stillWanted }) {
  const asked = cfg.choices().levels;
  const t = await tokenCall({ client_id: key.clientId, client_secret: key.clientSecret, code, code_verifier: verifier, grant_type: 'authorization_code', redirect_uri: redirect });
  if (!stillWanted()) throw err(409, 'This sign-in was stopped.');
  if (!t.refresh_token) throw err(502, 'Google did not give a lasting sign-in. Try again.');
  // The ID token comes straight from Google over HTTPS, so its text can be read as it is (Google's OpenID guide).
  let email = null;
  try { email = String(JSON.parse(Buffer.from(String(t.id_token).split('.')[1], 'base64url')).email || '') || null; } catch { /* shown as "connected" without a name */ }
  const scopes = String(t.scope || '').split(' ').filter(Boolean);
  reset();
  const now = new Date();
  vault.set(TOKENS(), { refresh: t.refresh_token, email, scopes, signedInAt: now.toISOString(), endsAt: Number(t.refresh_token_expires_in) ? new Date(+now + t.refresh_token_expires_in * 1000).toISOString() : null });
  remember(t);
  return cfg.SERVICES.filter((s) => !cfg.scopesFor(s.id, asked).every((x) => scopes.includes(x))).map((s) => s.id);
}

/** A working access token. `stale` is a token Google just refused. */
export async function accessToken(stale) {
  const m = mem();
  if (m.access && m.access.token !== stale && m.access.until > Date.now()) return m.access.token;
  if (m.refreshing) return m.refreshing;
  const key = vault.get(KEY); const t = vault.get(TOKENS());
  if (!key || !t) throw err(401, 'Sign in with Google first.', 'signed-out');
  if (!t.refresh) throw err(401, ENDED, 'ended');
  const mine = m.epoch;
  const p = (async () => {
    try {
      const n = await tokenCall({ client_id: key.clientId, client_secret: key.clientSecret, refresh_token: t.refresh, grant_type: 'refresh_token' });
      if (mine !== m.epoch) throw err(409, 'The Google sign-in just changed. Try again.');
      remember(n);
      if (n.refresh_token && n.refresh_token !== t.refresh) vault.update(TOKENS(), (e) => ({ ...e, refresh: n.refresh_token }));
      return n.access_token;
    } catch (e) {
      if (e.google === 'invalid_grant' && mine === m.epoch) { ended(); throw err(401, ENDED, 'ended'); }
      throw e;
    } finally { if (m.refreshing === p) m.refreshing = null; }
  })();
  m.refreshing = p;
  return p;
}
const ENDED = 'Your Google sign-in ended. Sign in again on the Apps page.';
function ended() { mem().access = null; vault.update(TOKENS(), (e) => { delete e.refresh; e.endedAt = new Date().toISOString(); return e; }); }

/** Takes the access back at Google and forgets it here. Local tokens go even when Google cannot be reached. */
export async function signout() {
  if (current?.workspace === workspaces.current()) cancelSignin('You signed out.');
  const t = vault.get(TOKENS()); const token = t?.refresh;
  vault.del(TOKENS()); reset();
  if (!token) return { revoked: true };
  let ok = false;
  try { const r = await fetch(cfg.endpoints().revoke, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token }), redirect: 'error', signal: AbortSignal.timeout(10000) }); ok = r.ok || r.status === 400; } catch { /* told below */ }
  return ok ? { revoked: true } : { revoked: false, message: 'Signed out here, but Google could not be told. Remove the access at myaccount.google.com/permissions.' };
}

// ---------- state ----------
export function account() {
  const t = vault.get(TOKENS());
  const state = !vault.has(KEY) ? 'no-key' : !t ? (signingIn() ? 'signing-in' : 'signed-out') : t.refresh ? 'ready' : 'ended';
  return { state, email: t?.email || null, scopes: t?.scopes || [], signedInAt: t?.signedInAt || null, endedAt: t?.endedAt || null, endsAt: t?.endsAt || null };
}
/** True when the last sign-in covers what this service needs at its current level. */
export const granted = (id, a = account()) => cfg.scopesFor(id).every((s) => a.scopes.includes(s));
/** Stops with a plain message unless the service is on at this level, allowed by Google and signed in. */
export function need(id, level) {
  const s = cfg.service(id);
  if (!cfg.allows(id, level)) throw err(403, `${s.name} is off, or its access level does not allow this. Change it on the Apps page.`, 'not-allowed');
  if (!s.api) return;
  const a = account();
  if (a.state === 'ended') throw err(401, ENDED, 'ended');
  if (a.state !== 'ready') throw err(401, 'Sign in with Google first.', 'signed-out');
  if (!granted(id, a)) throw err(403, `Sign in with Google again to allow ${s.name}.`, 'needs-signin');
}
