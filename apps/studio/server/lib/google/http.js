// Calls to Google's APIs: adds the access token, renews it once when Google refuses it, caps sizes, and turns errors into plain words.
import { HttpError } from '../util.js';
import * as auth from './auth.js';
import * as cfg from './config.js';

export const MB = 1024 * 1024;
export const idOk = (v, what = 'id') => { const s = String(v ?? ''); if (!/^[\w-]{1,200}$/.test(s)) throw new HttpError(400, `That is not a valid ${what}.`); return s; };
const clean = (s) => String(s || '').replace(/[\x00-\x1f]+/g, ' ').replace(/ya29\.[\w.-]+|1\/\/[\w-]{20,}/g, '[hidden]').slice(0, 200);

async function explain(r, service) {
  let e = {}; try { e = JSON.parse((await readCapped(r, 64 * 1024, true)).toString('utf8')).error || {}; } catch { /* no details */ }
  const reason = [e.status, ...(e.errors || []).map((x) => x.reason), ...(e.details || []).map((x) => x.reason)].filter(Boolean).join(' ');
  const name = cfg.service(service).name;
  const fail = (status, m, code) => Object.assign(new HttpError(status, m), { extra: { code }, google: r.status });
  if (/accessNotConfigured|SERVICE_DISABLED/.test(reason)) return fail(502, `The ${name} API is off in your Google Cloud project. Turn it on there, wait a minute and try again.`, 'api-off');
  if (/insufficientPermissions|SCOPE_INSUFFICIENT/.test(reason)) return fail(403, `Sign in with Google again to allow ${name}.`, 'needs-signin');
  if (r.status === 429 || /rateLimitExceeded|RESOURCE_EXHAUSTED|quotaExceeded/i.test(reason)) return fail(429, `${name} asked us to slow down. Try again in a minute.`, 'slow-down');
  if (r.status === 404) return fail(404, `${name} did not find that.`, 'not-found');
  if (r.status === 401) return fail(401, 'Google did not accept the sign-in. Sign in again on the Apps page.', 'needs-signin');
  return fail(r.status < 500 ? 400 : 502, `${name} answered with an error (${r.status})${e.message ? `: ${clean(e.message)}` : ''}.`, 'google-error');
}

/** Reads at most `max` bytes. With `cut` a longer answer is shortened, otherwise it is an error. */
export async function readCapped(r, max, cut = false) {
  const out = []; let n = 0;
  if (r.body) for await (const c of r.body) {
    if (n + c.length > max) { if (!cut) throw new HttpError(413, 'That is too big to read here.'); out.push(Buffer.from(c.subarray(0, max - n))); n = max; break; }
    out.push(Buffer.from(c)); n += c.length;
  }
  return Buffer.concat(out);
}

/** One request. `okStatus` lists extra status codes to hand back instead of failing. */
export async function request(service, url, { method = 'GET', query, json, body, headers = {}, okStatus = [], timeoutMs = 60000 } = {}) {
  const u = new URL(url);
  for (const [k, v] of Object.entries(query || {})) for (const x of Array.isArray(v) ? v : [v]) if (x !== undefined && x !== null && x !== '') u.searchParams.append(k, String(x));
  let token = await auth.accessToken();
  for (let go = 0; ; go++) {
    let r;
    try {
      r = await fetch(u, { method, redirect: 'manual', headers: { ...headers, ...(json ? { 'content-type': 'application/json; charset=UTF-8' } : {}), authorization: `Bearer ${token}` }, body: json ? JSON.stringify(json) : body, signal: AbortSignal.timeout(timeoutMs) });
    } catch { throw Object.assign(new HttpError(502, 'Google could not be reached. Check your internet connection.'), { extra: { code: 'network' } }); }
    if (r.status === 401 && go === 0) { await r.body?.cancel(); token = await auth.accessToken(token); continue; }
    if (r.ok || okStatus.includes(r.status)) return r;
    throw await explain(r, service);
  }
}
export async function getJson(service, url, opts) {
  const b = await readCapped(await request(service, url, opts), 30 * MB);
  if (!b.length) return {};
  try { return JSON.parse(b.toString('utf8')); } catch { throw new HttpError(502, 'Google sent an answer that could not be read.'); }
}
/** Same work on each item, a few at a time. */
export async function each(items, fn, width = 5) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, async () => { while (i < items.length) { const n = i++; out[n] = await fn(items[n]); } }));
  return out;
}
