// Slack has one job here: tell the user, in the one place they chose, that something waits for them.
// The user makes their own Slack app from MANIFEST and pastes its bot token, which lives only in the vault.
// Agents get no Slack tool, and no words an agent wrote are ever sent: only the project's name and what kind of answer is needed.
import path from 'node:path';
import { P, HttpError, readJson, writeJson } from './util.js';
import * as vault from './vault.js';
import * as workspaces from './workspaces.js';

const over = process.env.STUDIO_SLACK_URL;
const BASE = over && /^http:\/\/127\.0\.0\.1:\d+$/.test(over) ? over : 'https://slack.com/api';
// { to, on, lastError, told } for each workspace, and never the token. The app itself is one for all: what is known of it
// ({ team, savedAt, ended }) is in the first file.
const fileOf = (id) => path.join(P.studio, `${workspaces.own('slack', id)}.json`); const SHARED = ['team', 'savedAt', 'ended'];
const PORT = Number(process.env.PORT || 4700);

/** chat:write is the only permission. It reaches the user's own direct messages, and channels they add the app to. */
export const MANIFEST = {
  display_information: { name: 'Agent Studio', description: 'Tells you when a project waits for you.' },
  features: { bot_user: { display_name: 'Agent Studio', always_online: false } },
  oauth_config: { scopes: { bot: ['chat:write'] } },
  settings: { org_deploy_enabled: false, socket_mode_enabled: false, token_rotation_enabled: false },
};
const createUrl = `https://api.slack.com/apps?new_app=1&manifest_json=${encodeURIComponent(JSON.stringify(MANIFEST))}`;

const read = (id) => readJson(fileOf(id), {}) || {};
const pick = (o, shared) => Object.fromEntries(Object.entries(o).filter(([k]) => SHARED.includes(k) === shared));
const prefs = () => { const id = workspaces.current(); return id === workspaces.FIRST ? read(id) : { ...pick(read(workspaces.FIRST), true), ...pick(read(id), false) }; };
const keep = (o) => {
  const id = workspaces.current(); if (id === workspaces.FIRST) writeJson(fileOf(id), { ...read(id), ...o });
  else { const all = pick(o, true); if (Object.keys(all).length) writeJson(fileOf(workspaces.FIRST), { ...read(workspaces.FIRST), ...all }); writeJson(fileOf(id), { ...read(id), ...pick(o, false) }); }
  return prefs();
};

const SAYS = {
  invalid_auth: 'Slack refused the token. Copy it again from your Slack app.', not_authed: 'Slack refused the token. Copy it again from your Slack app.',
  token_revoked: 'The token no longer works. Copy a new one from your Slack app.', account_inactive: 'The Slack app was removed from your workspace. Install it again.',
  missing_scope: 'Your Slack app may not write messages. Create it again with the button in step 1.', not_in_channel: 'Add your Slack app to that channel first, then try again.',
  channel_not_found: 'Slack can not find that place. Check the ID, and for a channel add your Slack app to it first.', is_archived: 'That channel is archived. Choose another one.',
  ratelimited: 'Slack asks to wait a moment. Try again in a minute.',
};
const ENDED = ['invalid_auth', 'not_authed', 'token_revoked', 'account_inactive'];

async function call(method, token, body) {
  let r;
  try {
    r = await fetch(`${BASE}/${method}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify(body || {}), redirect: 'error', signal: AbortSignal.timeout(15000) });
  } catch { throw new HttpError(502, 'Could not reach Slack.'); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 429) throw new HttpError(429, SAYS.ratelimited);
  if (!j.ok) { const e = new HttpError(400, SAYS[j.error] || `Slack answered: ${String(j.error || r.status).replace(/[^\w ]/g, '').slice(0, 60)}.`); e.slack = j.error; throw e; }
  return j;
}

/** A member ID, a channel ID, or a link to a channel -> the ID. */
export function placeId(v) {
  const t = String(v || '').trim();
  const id = /^https:\/\/[\w.-]+\.slack\.com\//.test(t) ? /\/(?:archives|client\/[A-Z0-9]+|team)\/([A-Z0-9]+)/.exec(t)?.[1] : t.replace(/^@|^#/, '');
  if (!/^[UWCG][A-Z0-9]{6,20}$/.test(id || '')) throw new HttpError(400, 'That is not a Slack ID. A member ID starts with U or W, a channel ID with C.');
  return id;
}

export function state() {
  const p = prefs(); const saved = !!vault.secret('slack');
  return { saved, team: saved ? p.team || null : null, to: p.to || null, kind: p.to ? (/^[UW]/.test(p.to) ? 'you' : 'channel') : null, on: saved && !!p.to && p.on === true, ended: saved && !!p.ended, lastError: p.lastError || null, createUrl, manifest: JSON.stringify(MANIFEST, null, 2) };
}
/** The shape apps.js uses for every app. */
export function appStatus() {
  const s = state(); const on = s.saved && !s.ended;
  return { id: 'slack', connected: on && !!s.to, method: s.saved ? 'apiKey' : null, hasApiKey: s.saved, viaClaude: false, connectedAt: (s.to && prefs().savedAt) || null, expiresAt: null, refreshable: false, tools: null, lastError: s.lastError };
}

export async function saveToken(token) {
  const t = String(token || '').trim();
  if (!/^xoxb-[\w-]{10,}$/.test(t)) throw new HttpError(400, 'That is not a bot token. It starts with xoxb-.');
  const who = await call('auth.test', t); // free, sends nothing to anyone
  vault.set('key.slack', { apiKey: t, savedAt: new Date().toISOString() });
  keep({ team: String(who.team || '').slice(0, 80), savedAt: new Date().toISOString(), ended: false, lastError: null });
  return state();
}

async function send(text) {
  const token = vault.secret('slack'); const { to } = prefs();
  if (!token) throw new HttpError(400, 'Slack is not connected.');
  if (!to) throw new HttpError(400, 'Choose where the messages go first.');
  try {
    await call('chat.postMessage', token, { channel: to, text, unfurl_links: false, unfurl_media: false });
    if (prefs().lastError || prefs().ended) keep({ lastError: null, ended: false });
  } catch (e) { keep({ lastError: e.message, ...(ENDED.includes(e.slack) ? { ended: true } : {}) }); throw e; }
}

/** Where the messages go, and whether they are sent. Turning them on does not send what already waited. */
export function choose({ to, on } = {}) {
  if (!vault.secret('slack')) throw new HttpError(400, 'Save the token first.');
  const next = {};
  if (to !== undefined) { next.to = placeId(to); next.lastError = null; }
  if (on !== undefined) { if (typeof on !== 'boolean') throw new HttpError(400, 'on must be true or false.'); next.on = on; }
  if (next.on && !(next.to || prefs().to)) throw new HttpError(400, 'Choose where the messages go first.');
  if (next.on && !prefs().on) next.told = waitingIds();
  keep(next);
  return state();
}
/** The Test button: one short message to the chosen place. */
export async function test() { await send('Agent Studio can reach you here. You get a message when a project waits for you.'); return state(); }
/** For this workspace. The token goes when no workspace uses it any more. */
export function disconnect() {
  const id = workspaces.current(); const used = workspaces.list().some((w) => w.id !== id && read(w.id).to);
  if (!used) { vault.del('key.slack'); for (const w of workspaces.list()) writeJson(fileOf(w.id), {}); } else writeJson(fileOf(id), id === workspaces.FIRST ? pick(read(id), true) : {});
  return state();
}

// ---------- "it is your turn" ----------
let waiting = () => []; // -> [{ id, title, kind }]
let timer = null; const busy = new Set();
const waitingIds = () => waiting().map((w) => w.id).slice(-500);
const clean = (t) => String(t || 'A project').replace(/[\u0000-\u001f‪-‮⁦-⁩`*_~]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const NEEDS = { approval: 'something waits for your approval', question: 'there is a question for you' };
const words = (l) => (l.length === 1 ? `It is your turn: ${clean(l[0].title)}. In the Studio, ${NEEDS[l[0].kind] || NEEDS.question}.`
  : `It is your turn: ${l.length} things wait for you in the Studio.\n${l.slice(0, 5).map((w) => `• ${clean(w.title)}`).join('\n')}${l.length > 5 ? `\nand ${l.length - 5} more` : ''}`);

/** Tell the user about what is new since the last message. One message for everything that came together; each thing once. */
export async function tell() {
  const w = workspaces.current(); if (busy.has(w) || !state().on || state().ended) return false;
  busy.add(w);
  try {
    const now = waiting(); const told = new Set(prefs().told || []);
    const fresh = now.filter((w) => !told.has(w.id));
    // What no longer waits is forgotten, so the same step can ask again later.
    const still = now.filter((w) => told.has(w.id)).map((w) => w.id);
    if (!fresh.length) { if (still.length !== told.size) keep({ told: still }); return false; }
    // Written down first: after a failure nothing is sent twice.
    keep({ told: [...still, ...fresh.map((w) => w.id)].slice(-500) });
    await send(`${workspaces.list().length > 1 ? `${clean(workspaces.get(w).name)}: ` : ''}${words(fresh)}\nOpen http://localhost:${PORT} on the computer the Studio runs on.`);
    return true;
  } catch (e) { console.error('Slack:', e.message); return false; } finally { busy.delete(w); }
}
/** `list` says what waits. Call the returned function whenever something may have changed. */
export function watch(list, ms = 4000) {
  waiting = list;
  const each = (fn) => workspaces.list().map((w) => workspaces.run(w.id, fn));
  return () => { if (timer || !each(() => state().on).some(Boolean)) return; timer = setTimeout(() => { timer = null; each(tell); }, ms); timer.unref?.(); };
}
