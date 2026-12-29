// When something the agents need is away for a while: the internet, room in the plan, or the computer itself (asleep).
// Steps wait on hold and carry on by themselves (runner.js, hold and lookAgain). Here: is it back, and until when to wait.
import net from 'node:net';

const num = (k, d) => (process.env[k] !== undefined && Number(process.env[k]) >= 0 ? Number(process.env[k]) : d);
/** How often a waiting project looks if it can go on. */
export const CHECK_MS = num('STUDIO_NET_CHECK_MS', 15000);
/** With the internet there but the connection failing anyway: wait this long, then longer each round. */
export const ROUND_MS = num('STUDIO_NET_ROUND_MS', 120000);
/** After this many times by itself, the user presses Continue. */
export const ROUNDS = 5;
/** No sign of life for this long means that the computer was asleep. */
export const ASLEEP_MS = num('STUDIO_ASLEEP_MS', 60000);
/** A limit that does not say when it ends is looked at again after this. */
const LIMIT_MS = num('STUDIO_LIMIT_MS', 1800000);

const reach = (host, port) => new Promise((resolve) => {
  const s = net.connect({ host, port }); const end = (ok) => { clearTimeout(t); s.destroy(); resolve(ok); };
  const t = setTimeout(() => end(false), 4000); s.once('connect', () => end(true)); s.once('error', () => end(false));
});
/** Is there internet? It only opens a connection and closes it; nothing is sent. STUDIO_NET_PROBE names other places, or "on" (tests). */
export async function online() {
  const p = process.env.STUDIO_NET_PROBE; if (p === 'on') return true;
  let list = (p || 'api.anthropic.com:443,www.apple.com:443').split(',');
  const proxy = !p && (process.env.HTTPS_PROXY || process.env.https_proxy); // behind a proxy only the proxy can be reached
  if (proxy) { try { const u = new URL(proxy); list = [`${u.hostname}:${u.port || 80}`]; } catch { return true; } }
  return (await Promise.all(list.map((x) => { const i = x.lastIndexOf(':'); return reach(x.slice(0, i), Number(x.slice(i + 1))); }))).some(Boolean);
}

const LIMIT = /hit your (?:[\w-]+ ){0,3}limit|(?:usage|session|weekly|5-hour) limit (?:reached|hit)|reached your (?:[\w-]+ ){0,2}usage limit|usage limit reached|out of (?:extra )?usage/i;
/** The plan has no room left for now. Money limits are something else: they do not end by waiting. */
export const isLimit = (text) => LIMIT.test(text || '') && !/credit balance|budget|spend(?:ing)? limit/i.test(text || '');
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** When the limit ends, in ms, from the words of the message: "resets 3pm", "resets Jan 5, 10:30am", "in 2 hours 5 minutes", "|1767000000". */
export function limitEnds(text, now = Date.now()) {
  const t = String(text || ''); const after = now + 60000; let m = /limit reached\|(\d{10,13})/.exec(t);
  if (m) { const at = Number(m[1]) * (m[1].length > 11 ? 1 : 1000); return Math.max(after, at + 60000); }
  m = /(?:again|resets?) in ((?:\d+\s*(?:days?|hours?|hrs?|h|minutes?|mins?|m)\b[\s,and]*)+)/i.exec(t);
  if (m) { let ms = 0; for (const [, n, u] of m[1].matchAll(/(\d+)\s*(d|h|m)/gi)) ms += Number(n) * { d: 86400000, h: 3600000, m: 60000 }[u.toLowerCase()]; return now + ms + 60000; }
  m = /resets?(?: at| on)?\s+(?:([a-z]{3})[a-z]*\.? (\d{1,2})(?:,| at)*\s+)?(\d{1,2})(?::(\d\d))?\s*(am|pm)/i.exec(t);
  if (m) {
    const d = new Date(now); const mon = MONTHS.indexOf((m[1] || '').toLowerCase()); if (mon >= 0) d.setMonth(mon, Number(m[2]));
    d.setHours((Number(m[3]) % 12) + (/pm/i.test(m[5]) ? 12 : 0), Number(m[4] || 0), 0, 0);
    if (d.getTime() < now - 60000) { if (mon >= 0) { if (now - d.getTime() > 86400000 * 30) d.setFullYear(d.getFullYear() + 1); } else d.setDate(d.getDate() + 1); }
    return Math.max(after, d.getTime() + 60000);
  }
  return now + LIMIT_MS;
}

/** Like setTimeout, but time in which the computer slept does not count: a step is not over its time limit because the lid was closed. */
export function awakeTimeout(fn, ms, every = 5000) {
  const step = Math.max(5, Math.min(every, ms / 10)); let left = ms; let last = Date.now();
  const t = setInterval(() => { const n = Date.now(); left -= Math.min(Math.max(0, n - last), step * 2); last = n; if (left <= 0) { clearInterval(t); fn(); } }, step);
  t.unref?.(); return t;
}
