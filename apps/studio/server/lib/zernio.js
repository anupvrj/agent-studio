// Zernio's REST API for the Studio's own screens: the channels, what the plan covers, adding a channel, the numbers of
// posts, and (for zernio-post.js alone) uploading a video and making a post. Nothing here is offered to agents: they only get
// the reading tools of Zernio's MCP server, through gateway.js. The key or sign-in is read from the vault for each call, goes
// to Zernio and nowhere else, and is never part of an answer to the page.
import fs from 'node:fs';
import path from 'node:path';
import { auth } from '@modelcontextprotocol/sdk/client/auth.js';
import { P, HttpError, sha } from './util.js';
import * as vault from './vault.js';
import * as apps from './apps.js';
import * as settings from './settings.js';
import * as workspaces from './workspaces.js';

const over = () => { const u = process.env.STUDIO_ZERNIO_URL; return u && /^http:\/\/127\.0\.0\.1:\d+$/.test(u) ? u : null; }; // tests: a stand-in on this computer
const base = () => over() || 'https://api.zernio.com';
/** An address Zernio gave us: only https, or the stand-in of a test. */
const safeUrl = (u) => { try { const x = new URL(u); if (x.protocol === 'https:' || (over() && x.origin === over())) return x.href; } catch { /* no address */ } throw new HttpError(502, 'Zernio gave an address the Studio does not open.'); };

/** Channels the Studio can post a reel to. The others show their numbers only. */
export const CHANNELS = {
  instagram: { name: 'Instagram', kind: 'Reel', limit: 2200 },
  linkedin: { name: 'LinkedIn', kind: 'Video', limit: 3000 },
  facebook: { name: 'Facebook', kind: 'Reel', limit: 2200 },
  threads: { name: 'Threads', kind: 'Video', limit: 500 },
};
const OTHER = { tiktok: 'TikTok', youtube: 'YouTube', twitter: 'X', pinterest: 'Pinterest', bluesky: 'Bluesky', reddit: 'Reddit', googlebusiness: 'Google Business', telegram: 'Telegram', snapchat: 'Snapchat' };
export const nameOf = (platform) => CHANNELS[platform]?.name || OTHER[platform] || String(platform || 'Channel').replace(/^./, (c) => c.toUpperCase());
const FREE = 2; const HOUR = 3600000;

// ---------- the sign-in ----------
// Each workspace signs in to Zernio by itself, with an account of its own or with the same one. Everything here works with the
// sign-in of the workspace the work is in (workspaces.js).
const entry = () => `app.${apps.keyName('zernio')}`;
/** Which connection this is. Another key or a new sign-in never sees what was kept for the last one. */
const who = () => `${entry()}|${apps.signMark('zernio')}`;
export const connected = () => apps.status('zernio').connected;
const ENDED = 'The Zernio sign-in has ended. Connect it again on the Apps page.';
const renewing = new Map();
async function renew() {
  const app = apps.find('zernio'); const w = entry();
  if (!renewing.has(w)) renewing.set(w, auth(new apps.VaultOAuthProvider('zernio'), { serverUrl: app.url, scope: app.scope }).then((r) => r === 'AUTHORIZED', () => false).finally(() => renewing.delete(w)));
  if (!(await renewing.get(w))) throw new HttpError(409, ENDED, { reconnect: true });
}
async function token() {
  const e = vault.get(entry());
  if (e?.tokens?.access_token) {
    const end = e.tokens.expires_in && e.tokenSavedAt ? e.tokenSavedAt + e.tokens.expires_in * 1000 : Infinity;
    if (end - 120000 < Date.now()) await renew();
    return vault.get(entry()).tokens.access_token;
  }
  const k = vault.secret(apps.keyName('zernio')); if (!k) throw new HttpError(409, 'Connect Zernio on the Apps page first.', { reconnect: true });
  return k;
}

// ---------- one call ----------
const SAYS = {
  insufficient_scope: 'This Zernio connection may only read. Disconnect it on the Apps page and connect it again.',
  duplicate_content: 'This channel already got the same video and text in the last 24 hours.',
  account_restricted: 'The channel refused the last posts. Look at the channel in Zernio, then try again.',
  insufficient_balance: 'Zernio needs a payment method first. Open Zernio to add one.', usage_limit_reached: 'Your Zernio plan has reached its limit. Open Zernio to change it.',
};
const plain = (t) => String(t || '').replace(/[<>\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220);
/**
 * `sure` on an error: Zernio refused, so nothing was made. Without it nobody knows. Only reading is ever tried a second time.
 */
async function call(method, path, { query, body, idem, ms = 20000, again = true } = {}) {
  const url = new URL(`${base()}/v2${path}`); for (const [k, v] of Object.entries(query || {})) if (v != null && v !== '') url.searchParams.set(k, v);
  let r;
  try {
    r = await fetch(url, { method, redirect: 'error', signal: AbortSignal.timeout(ms), body: body && JSON.stringify(body),
      headers: { Authorization: `Bearer ${await token()}`, ...(body ? { 'content-type': 'application/json' } : {}), ...(idem ? { 'Idempotency-Key': idem } : {}) } });
  } catch (e) { if (e instanceof HttpError) { e.sure = true; throw e; } throw new HttpError(502, 'Could not reach Zernio. Check your internet connection.'); }
  const j = await r.json().catch(() => null); if (r.ok && j) return j;
  if (r.status === 401 && method === 'GET' && again && vault.get(entry())?.tokens) { await renew(); return call(method, path, { query, ms, again: false }); }
  const code = j?.error?.code; const wait = Number(r.headers.get('retry-after')) || Number(j?.error?.details?.retryAfterSeconds) || 0;
  const text = r.ok ? 'Zernio gave an answer the Studio can not read.' : SAYS[code] || (r.status === 401 ? 'Zernio refused the key or sign-in. Connect it again on the Apps page.' : r.status === 403 ? SAYS.insufficient_scope : r.status === 402 ? SAYS.insufficient_balance
    : r.status === 429 ? 'Zernio asks to wait a little. Try again in a few minutes.' : r.status >= 500 ? 'Zernio has a problem right now. Try again later.' : `Zernio answered: ${plain(j?.error?.message) || r.status}`);
  const e = new HttpError(r.status === 404 ? 404 : r.status === 429 ? 429 : r.status >= 500 || r.ok ? 502 : 409, text, { ...([401, 403].includes(r.status) ? { reconnect: true } : {}) });
  // "In progress" and "this key was used before" both mean that an earlier call did arrive.
  e.code = code; e.wait = wait; e.sure = r.status >= 400 && r.status < 500 && r.status !== 408 && !(r.status === 409 && code !== 'duplicate_content') && code !== 'idempotency_key_reused'; throw e;
}

// ---------- what is kept for a while ----------
const kept = new Map(); // key -> { at, value, busy, hold }
/** The last answer while it is younger than `ttl`. When Zernio fails, the older answer stays, marked as old. */
async function keep(key, ttl, fn) {
  const k = `${who()}|${key}`; let e = kept.get(k); if (!e) { if (kept.size > 200) kept.clear(); e = {}; kept.set(k, e); }
  // `soon`: Zernio is still collecting a new channel's first numbers, so nothing at all is not kept for an hour.
  if (e.value && Date.now() - e.at < (e.value.soon ? Math.min(ttl, 300000) : ttl)) return { ...e.value, at: e.at };
  if (e.hold > Date.now()) { if (e.value) return { ...e.value, at: e.at, old: true }; throw e.error; }
  e.busy ||= fn().then((value) => { Object.assign(e, { value, at: Date.now(), error: null, hold: 0 }); }, (error) => { Object.assign(e, { error, hold: Date.now() + Math.max(error.wait * 1000 || 0, error.status === 429 ? 300000 : 5000) }); }).finally(() => { e.busy = null; });
  await e.busy;
  if (e.error) { if (e.value) return { ...e.value, at: e.at, old: true }; throw e.error; }
  return { ...e.value, at: e.at };
}
export const forget = () => kept.clear();
const forgetPosts = () => { for (const k of kept.keys()) if (/\|posts?:/.test(k)) kept.delete(k); };

// ---------- channels and plan ----------
async function all(path, query, max = 10) {
  const rows = []; let cursor; let more = false; const syncs = [];
  for (let i = 0; i < max; i += 1) { const r = await call('GET', path, { query: { ...query, cursor } }); rows.push(...(r.data || [])); syncs.push(...(r.meta?.syncRequestedAccountIds || [])); cursor = r.pagination?.nextCursor; more = !!(r.pagination?.hasMore && cursor); if (!more) break; }
  return { rows, more, syncs };
}
const channel = (a) => {
  const known = CHANNELS[a.platform]; const ended = a.needsReconnection || a.status === 'disconnected'; const off = a.status === 'parked' || a.isActive === false || a.isEnabled === false;
  const handle = a.username && ['instagram', 'threads', 'tiktok', 'twitter'].includes(a.platform) ? `@${String(a.username).replace(/^@/, '')}` : a.displayName || a.username || '';
  return { id: a.id, platform: a.platform, name: nameOf(a.platform), handle: plain(handle), kind: known?.kind || 'Video', limit: known?.limit || 2200, profileId: a.profileId || null, canPost: !!known && !ended && !off, ended: !!ended, personal: a.platform === 'linkedin' && /linkedin\.com\/in\//i.test(a.profileUrl || ''),
    reason: ended ? 'Sign in again' : off ? 'Switched off in Zernio' : known ? null : `Numbers only. Post to ${nameOf(a.platform)} in Zernio.` };
};
/** Every channel the sign-in of this workspace can see. */
async function seen({ fresh } = {}) { return (await keep('accounts', fresh ? 0 : 60000, async () => ({ list: (await all('/accounts', { limit: 100, category: 'social' })).rows.map(channel) }))).list; }

/**
 * Which of them belong to this workspace. A channel is in one workspace only. Two workspaces that use the same Zernio account
 * see the same channels: the one that had a channel first keeps it, until the user moves it.
 */
async function sorted(o) {
  const all = await seen(o); const w = workspaces.current(); const list = workspaces.list(); if (list.length < 2) return { mine: all, foreign: [] };
  const others = new Map(); // workspace -> what its sign-in sees, or null when that can not be read now
  for (const x of list) if (x.id !== w) await workspaces.run(x.id, async () => { if (connected()) others.set(x.id, await seen().then((l) => new Set(l.map((c) => c.id)), () => null)); });
  const take = []; const give = new Map(); const mine = []; const foreign = [];
  for (const c of all) {
    let owner = workspaces.channelOwner(c.id);
    if (owner && owner !== w && (!others.has(owner) || (others.get(owner) && !others.get(owner).has(c.id)))) owner = null; // it is signed in to another account now
    if (!owner) { owner = list.find((x) => x.id === w || others.get(x.id)?.has(c.id)).id; if (owner === w) take.push(c.id); else give.set(owner, [...(give.get(owner) || []), c.id]); }
    if (owner === w) mine.push(c); else foreign.push({ ...c, workspace: owner });
  }
  if (take.length) workspaces.giveChannels(take, w); for (const [id, l] of give) workspaces.giveChannels(l, id);
  if (take.length || give.size) forgetPosts();
  return { mine, foreign };
}
export const channels = async (o) => (await sorted(o)).mine;
/** Does this Zernio account also have channels of another workspace? When nobody can tell, yes. */
export async function shared() { if (workspaces.list().length < 2 || !connected()) return false; try { return (await sorted()).foreign.length > 0; } catch { return true; } }
/** A channel moves to a workspace that is signed in to the same Zernio account. Posts that are out or planned stay as they are. */
export async function moveChannel(id, to) {
  workspaces.get(to); const { mine, foreign } = await sorted({ fresh: true }); if (![...mine, ...foreign].some((c) => c.id === id)) throw new HttpError(404, 'This channel is not connected any more.');
  const there = await workspaces.run(to, async () => (connected() ? (await seen({ fresh: true })).some((c) => c.id === id) : false));
  if (!there) throw new HttpError(409, `"${workspaces.get(to).name}" is not signed in to this Zernio account, so it can not have this channel.`);
  workspaces.giveChannels([id], to); forgetPosts(); return state();
}
/** Before there is a second workspace, the channels that are connected are written down as belonging to the first. */
export async function settle() { for (const w of workspaces.list()) await workspaces.run(w.id, async () => { if (connected()) await channels({ fresh: true }).catch(() => {}); }); }

const open = ({ profileId, personal, ...c }) => c;
/** Everything the panel on the Apps page shows. */
export async function state({ fresh } = {}) {
  const st = apps.status('zernio'); const out = { connected: st.connected, method: st.method, settings: settings.get().zernio, channels: [], others: [], workspace: workspaces.view(workspaces.current()), plan: null, error: null, add: Object.entries(CHANNELS).map(([id, c]) => ({ id, name: c.name })) };
  if (!st.connected) return out;
  try {
    const { mine, foreign } = await sorted({ fresh }); out.channels = mine.map(open); out.others = foreign.map((c) => ({ ...open(c), workspace: workspaces.view(c.workspace) }));
    // The other workspaces on this same account: a channel can be given to them.
    out.sharedWith = (await Promise.all(workspaces.list().filter((w) => w.id !== out.workspace.id).map((w) => workspaces.run(w.id, async () => (connected() && (await seen().catch(() => [])).some((c) => [...mine, ...foreign].some((x) => x.id === c.id)) ? workspaces.view(w.id) : null))))).filter(Boolean);
    const u = await keep('usage', fresh ? 0 : 300000, async () => ({ usage: await call('GET', '/usage') })).catch(() => null); const used = u?.usage?.connectedAccounts ?? out.channels.length;
    out.plan = { name: plain(u?.usage?.planName) || null, used, free: FREE };
  } catch (e) { out.error = { text: e.message, reconnect: !!e.extra?.reconnect }; }
  return out;
}

/** Zernio's own sign-in for one more channel. The page opens the address in a new tab. */
export async function addChannel(platform) {
  if (!Object.hasOwn(CHANNELS, platform)) throw new HttpError(400, 'This channel can not be added from the Studio.');
  const { mine, foreign } = await sorted({ fresh: true }); const own = [...mine, ...foreign]; const profileId = own.find((c) => c.profileId)?.profileId || (await call('GET', '/profiles', { query: { limit: 1 } })).data?.[0]?.id;
  const r = await call('POST', '/connections', { body: { platform, ...(profileId ? { profileId } : {}) } });
  adding.set(r.id, { workspace: workspaces.current(), before: new Set(own.map((c) => c.id)) });
  if (r.status === 'connected') { await added(r.id); return { id: r.id, status: 'connected' }; }
  return { id: r.id, status: r.status, url: safeUrl(r.authUrl) };
}
const adding = new Map(); // a sign-in for one more channel -> the workspace it is for, and what was there before
async function added(id) {
  forget(); const a = adding.get(id); if (!a || !workspaces.has(a.workspace)) return; adding.delete(id);
  await workspaces.run(a.workspace, async () => workspaces.giveChannels((await seen({ fresh: true }).catch(() => [])).filter((c) => !a.before.has(c.id)).map((c) => c.id)));
}
export async function addStatus(id) {
  if (!/^[\w-]{1,120}$/.test(id)) throw new HttpError(404, 'Not found.');
  const r = await call('GET', `/connections/${id}`); if (r.status === 'connected') await added(id);
  return { id: r.id, status: r.status, error: r.status === 'failed' ? plain(r.error?.message || r.error) || 'The sign-in did not finish.' : null };
}

// ---------- for zernio-post.js ----------
/** Zernio's own upload: ask for a place, send the file there without the key, say that it is there. */
export async function upload(file, { name, type, idem }) {
  const size = fs.statSync(file).size; const u = await call('POST', '/media/uploads', { body: { filename: name, contentType: type, size }, idem });
  let r; try { r = await fetch(safeUrl(u.uploadUrl), { method: 'PUT', headers: { 'content-type': type }, body: await fs.openAsBlob(file, { type }), redirect: 'error', signal: AbortSignal.timeout(20 * 60000) }); } catch (e) { if (e instanceof HttpError) throw e; throw new HttpError(502, 'The video could not be uploaded. Check your internet connection.'); }
  if (!r.ok) throw new HttpError(502, 'The video could not be uploaded to Zernio.');
  const done = await call('POST', `/media/uploads/${encodeURIComponent(u.id)}/complete`, { ms: 60000 }); return safeUrl(done.url || u.url);
}
export const createPost = (body, idem) => call('POST', '/posts', { body, idem, ms: 60000 }).then((r) => r.post || r.data || r);
export const getPost = (id) => call('GET', `/posts/${encodeURIComponent(id)}`).then((r) => r.post || r.data || r);
/** The post that carries our own number for it, or null: how a call without an answer is cleared up, without sending it again. */
export const findPost = async (externalId) => (await call('GET', '/posts', { query: { externalId, limit: 1 } })).data?.find((p) => p.externalId === externalId) || null;

// ---------- numbers ----------
const N = ['views', 'likes', 'saves', 'shares', 'comments', 'reach', 'impressions', 'averageWatchTime', 'skipRate']; // skipRate: percent of viewers who left in the first 3 seconds (Instagram reels only)
const numbers = (m = {}, ms = null) => { const o = Object.fromEntries(N.map((k) => [k, Number.isFinite(m?.[k]) ? m[k] : null])); o.averageWatchTime = o.averageWatchTime == null || !ms ? null : o.averageWatchTime * ms; return o; };
/** Zernio's list of numbers says whether watch time is in seconds or milliseconds. Unknown: the time is not shown. */
const watchUnit = () => keep('units', 86400000, async () => { const m = (await call('GET', '/metrics/catalog', { query: { entity: 'posts' } })).data?.[0]?.metrics?.find((x) => x.name === 'averageWatchTime'); return { ms: { milliseconds: 1, seconds: 1000, minutes: 60000 }[m?.unit] || null }; }).then((r) => r.ms, () => null);
/** Numbers of posts made here: { [postId]: { views, likes, … } }. Asked for at most once an hour, or every 5 minutes while a post has none yet. */
export async function numbersOf(ids) {
  if (!ids.length) return {}; const l = [...ids].sort().slice(0, 100);
  return (await keep(`post:${l.join()}`, HOUR, async () => {
    const ms = await watchUnit(); const by = Object.fromEntries(((await call('GET', '/metrics/posts', { query: { postId: l.join(), limit: 100 } })).data || []).map((r) => [r.postId, numbers(r.metrics, ms)]));
    return { by, soon: l.some((id) => !by[id] || Object.values(by[id]).every((x) => x == null)) };
  })).by;
}

const DAY = 86400000; const iso = (t) => new Date(t).toISOString().slice(0, 10);
export const PERIODS = [7, 30, 90, 180]; const YEAR = 364; // Zernio keeps posts for 365 days and answers for at most 366 at once, counted in UTC
/** The user's own dates, as whole days on this computer: { from, to, start, end }. Null when none were asked for. */
function range(from, to) {
  if (!from && !to) return null; const at = (d, more = 0) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d || ''); const x = m && new Date(+m[1], m[2] - 1, +m[3] + more); return x && new Date(+m[1], m[2] - 1, +m[3]).getDate() === +m[3] ? x.getTime() : NaN; };
  const start = at(from); const end = at(to, 1) - 1; if (!(start <= end)) throw new HttpError(400, 'Choose a first and a last day, the first one before the last one.');
  const t = new Date(); if (start < new Date(t.getFullYear(), t.getMonth(), t.getDate() - YEAR).getTime()) throw new HttpError(400, 'Zernio keeps posts for one year. Choose a later first day.');
  return { from, to, start, end };
}
const batches = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, (i + 1) * n));
const sum = (rows, k) => { const l = rows.map((r) => r.numbers[k]).filter((x) => x != null); return l.length ? l.reduce((a, b) => a + b, 0) : null; };
const shift = (a, b) => (a == null || !b ? null : Math.round(((a - b) / Math.abs(b)) * 100));
const KIND = { video: 'video', reel: 'reel', carousel: 'carousel', image: 'photo', photo: 'photo', text: 'text' };
/** The first line of a caption that has words in it: the name of a post in "Your posts". */
const firstLine = (t) => plain(String(t || '').split('\n').find((x) => plain(x)));
/** Every post on the channels in this time, from Zernio at most once an hour. With a number of days also the same time before it. */
const load = (days, own) => keep(own ? `posts:${own.from}:${own.to}` : `posts:${days}`, HOUR, async () => {
  const list = await channels(); const ids = list.map((c) => c.id); const ms = await watchUnit(); const now = own ? Math.min(own.end, Date.now()) : Date.now(); const from = own ? own.start : now - (2 * days - 1) * DAY; const rows = []; let more = false; const syncs = [];
  for (const b of batches(ids, 25)) { const r = await all('/metrics/posts', { accountId: b.join(), fromDate: iso(from), toDate: iso(now), origin: 'all', sort: 'published-desc', include: 'post', limit: 100 }, 20); rows.push(...r.rows); more ||= r.more; syncs.push(...r.syncs); }
  // Followers are a part of Zernio's own that not every plan has. Without them the tile says "–".
  const grown = async (a, z) => { const by = {}; for (const b of batches(ids, 25)) for (const r of (await call('GET', '/metrics/accounts', { query: { accountId: b.join(), metrics: 'followersGrowth', groupBy: 'account', granularity: 'total', fromDate: iso(a), toDate: iso(z), limit: 100 } })).data || []) if (Number.isFinite(r.metrics?.followersGrowth)) by[r.accountId] = r.metrics.followersGrowth; return by; };
  const followers = ids.length && !own ? await Promise.all([grown(now - (days - 1) * DAY, now), grown(from, now - days * DAY)]).catch(() => null) : null;
  // A channel whose first posts are still being collected is asked for again soon. A personal LinkedIn profile may never have any: see `unlisted`.
  const first = syncs.some((id) => !rows.some((r) => r.accountId === id) && !list.find((c) => c.id === id)?.personal);
  return { more, soon: first, followers, split: own ? own.start : now - (days - 1) * DAY, rows: rows.filter((r) => r.publishedAt).map((r) => ({ id: `${r.accountId}:${r.platformPostId || r.externalPostId || r.postId}`, postId: r.postId || null, accountId: r.accountId, platform: r.platform, channel: nameOf(r.platform), at: r.publishedAt, url: /^https:\/\//.test(r.platformPostUrl || '') ? r.platformPostUrl : null,
    image: r.post?.thumbnailUrl || null, text: firstLine(r.post?.content), kind: r.platform === 'instagram' && r.post?.mediaType === 'video' ? 'reel' : KIND[r.post?.mediaType] || null, seconds: r.post?.videoDurationSeconds ?? null, numbers: numbers(r.metrics, ms) })) };
});
// The picture of a post. Its address ends after some days and the channel's servers refuse other pages, so the Studio fetches it
// once, only from the address Zernio gave for that post, and keeps it in .studio/post-covers. No key goes with it.
const COVERS = path.join(P.studio, 'post-covers'); const pictures = new Map(); const fetching = new Map(); const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const saved = (key) => Object.values(EXT).map((e) => path.join(COVERS, key + e)).find((f) => fs.existsSync(f));
const cover = (id, image) => { const key = sha(id); if (image) pictures.set(key, image); return image || saved(key) ? `/api/post-covers/${key}` : null; };
export async function coverFile(key) {
  const none = () => new HttpError(404, 'No picture for this post.'); if (!/^[0-9a-f]{16}$/.test(key)) throw none(); const have = saved(key); if (have) return have; if (!pictures.has(key)) throw none();
  if (!fetching.has(key)) fetching.set(key, (async () => {
    const r = await fetch(safeUrl(pictures.get(key)), { redirect: 'error', signal: AbortSignal.timeout(15000) }); const ext = EXT[(r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()];
    if (!r.ok || !ext || Number(r.headers.get('content-length')) > 8e6) { await r.body?.cancel(); throw none(); }
    const data = Buffer.from(await r.arrayBuffer()); if (!data.length || data.length > 8e6) throw none();
    const f = path.join(COVERS, key + ext); fs.mkdirSync(COVERS, { recursive: true }); fs.writeFileSync(`${f}.part`, data); fs.renameSync(`${f}.part`, f); return f;
  })().catch(() => { throw none(); }).finally(() => fetching.delete(key)));
  return fetching.get(key);
}
/**
 * The view "Your posts". `mine(postId)` tells which posts were made with a project of this Studio, `since` when the first one was.
 * `own`: the posts this Studio made. Zernio's list can leave them out (a new post, a personal LinkedIn profile), so they are added here.
 */
export async function posts({ channel: want, days: d, from: a, to: b, mine = () => null, since = null, own = [] } = {}) {
  const dates = range(a, b); const days = dates ? null : PERIODS.includes(Number(d)) ? Number(d) : 90; if (!connected()) return { connected: false, days, channels: [], rows: [], totals: null };
  const list = await channels(); const r = await load(days, dates); const one = list.some((c) => c.id === want) ? want : null;
  const start = dates ? dates.start : Date.parse(iso(r.split)); const from = dates ? start : start - days * DAY; const end = dates ? dates.end : Infinity; // the period before is only for comparing
  const has = new Set(r.rows.flatMap((x) => [x.postId, x.url]).filter(Boolean)); const missing = own.filter((x) => Date.parse(x.at) >= from && Date.parse(x.at) <= end && list.some((c) => c.id === x.accountId) && !has.has(x.postId) && !has.has(x.url));
  const by = await numbersOf(missing.map((x) => x.postId)).catch(() => ({}));
  const every = [...r.rows, ...missing.map((x) => ({ id: `${x.accountId}:${x.postId}`, postId: x.postId, accountId: x.accountId, platform: x.platform, channel: nameOf(x.platform), at: x.at, url: x.url, text: firstLine(x.content), kind: CHANNELS[x.platform]?.kind.toLowerCase() || null, seconds: null, numbers: by[x.postId] || numbers() }))];
  const said = new Map(own.map((x) => [x.postId, firstLine(x.content)])); // LinkedIn does not give the words of a post back
  const rows = every.filter((x) => !one || x.accountId === one);
  // LinkedIn gives nobody the list of a personal profile's posts. The page says so instead of just showing none.
  const unlisted = list.filter((c) => c.personal && (!one || c.id === one)).map((c) => c.id);
  const now = rows.filter((x) => Date.parse(x.at) >= start && Date.parse(x.at) <= end); const before = rows.filter((x) => Date.parse(x.at) < start);
  const tile = (k) => ({ value: sum(now, k), change: r.more || dates ? null : shift(sum(now, k), sum(before, k)) });
  const grown = (m) => { const l = Object.entries(m || {}).filter(([id]) => !one || id === one).map(([, v]) => v); return l.length ? l.reduce((a, b) => a + b, 0) : null; }; const f = grown(r.followers?.[0]);
  const madeIn = (x, p) => (p ? 'Studio' : since && Date.parse(x.at) >= Date.parse(since) ? 'Outside Studio' : 'Before Studio');
  return { connected: true, days, from: dates?.from || null, to: dates?.to || null, channel: one, channels: list.map((c) => ({ id: c.id, platform: c.platform, name: c.name, handle: c.handle })), at: r.at, old: !!r.old, more: r.more, unlisted,
    totals: { views: tile('views'), likes: tile('likes'), saves: tile('saves'), followers: { value: f, change: shift(f, grown(r.followers?.[1])) } },
    rows: now.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).map((x) => { const p = mine(x.postId); const { image, ...rest } = x; return { ...rest, cover: cover(x.id, image), title: x.text || said.get(x.postId) || p?.title || 'Untitled post', project: p?.projectId || null, madeIn: madeIn(x, p) }; }) };
}
