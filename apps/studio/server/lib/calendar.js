// The Calendar page of one workspace: posts that are planned or out, the times automations start, and what waits for the user.
// Only reading: it is put together from the records of the projects and from the automations each time.
import { Cron } from 'croner';
import { HttpError } from './util.js';
import * as workspaces from './workspaces.js';
import * as zernio from './zernio.js';
import { home } from './projects/home.js';
import { timeText } from './automations/index.js';

const DAY = 86400000; const LONGEST = 70 * DAY; const MANY = 3;
const at = (v) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v || ''); const d = m && new Date(+m[1], m[2] - 1, +m[3]); if (!d || Number.isNaN(+d)) throw new HttpError(400, 'Choose a first and a last day.'); return d; };

/** Every time between two moments. An automation that runs many times a day is one entry for each day. */
export function timesOf(cron, from, to) {
  const out = []; let c; try { c = new Cron(cron, { paused: true }); } catch { return out; }
  let d = new Date(from - 1000); let day = ''; let n = 0;
  for (let i = 0; i < 2000; i += 1) {
    d = c.nextRun(d); if (!d || +d >= to) break;
    if (d.toDateString() !== day) { day = d.toDateString(); n = 0; } n += 1;
    if (n <= MANY) out.push({ at: +d, day }); else { const l = out.filter((x) => x.day === day); if (!l[0].many) { l[0].many = true; for (const x of l.slice(1)) out.splice(out.indexOf(x), 1); } const next = new Date(d); next.setHours(23, 59, 59, 0); d = next; }
  }
  c.stop(); return out.map(({ day: _, ...x }) => x);
}

export async function calendar(ctx, scheduler, { from: a, to: b } = {}) {
  const from = +at(a); const last = at(b); const to = +new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1); if (!(from < to) || to - from > LONGEST) throw new HttpError(400, 'Choose at most ten weeks.');
  const w = workspaces.current(); const now = Date.now(); const items = []; const inside = (t) => t >= from && t < to;
  if (zernio.connected()) await ctx.poster.published().catch(() => {}); // asks how the planned ones are doing
  const titles = new Map(ctx.store.all().map((p) => [p.id, p.title])); const posts = new Map();
  for (const run of ctx.runner.runs.values()) for (const r of ctx.poster.records(run.id)) {
    if (workspaces.of(r) !== w || r.lost) continue; const t = Date.parse(r.status === 'posted' ? r.postedAt || r.at : r.scheduledFor || r.at); if (!inside(t)) continue;
    const status = r.status === 'posted' ? 'done' : r.status === 'failed' ? 'failed' : 'planned'; const key = `${run.id}|${status}|${Math.floor(t / 60000)}`; const e = posts.get(key);
    const mine = workspaces.of(run) === w; // a project that moved away is still named, without a link
    if (e) e.channels.push({ platform: r.platform, name: r.name }); else posts.set(key, { id: `post:${key}`, kind: 'post', at: new Date(t).toISOString(), title: titles.get(run.id) || 'Reel', status, channels: [{ platform: r.platform, name: r.name }], href: mine ? `/projects/${encodeURIComponent(run.id)}?step=deliver` : null });
  }
  items.push(...posts.values());
  for (const s of scheduler.items) {
    if (workspaces.of(s) !== w) continue; const cron = s.trigger ? s.trigger.type === 'time' && s.trigger.cron : s.cron; const base = { kind: 'automation', title: s.name, channels: [], href: `/automations/${encodeURIComponent(s.id)}` };
    for (const h of s.history || []) if (h.runId && !h.test && inside(Date.parse(h.at))) items.push({ ...base, id: `run:${s.id}:${h.at}`, at: h.at, status: 'done', href: ctx.runner.runs.has(h.runId) ? `/projects/${encodeURIComponent(h.runId)}` : base.href });
    if (cron && s.enabled && to > now) for (const x of timesOf(cron, Math.max(from, now), to)) items.push({ ...base, id: `time:${s.id}:${x.at}`, at: new Date(x.at).toISOString(), status: 'planned', ...(x.many ? { many: timeText(cron) } : {}) });
  }
  const waiting = home(ctx, { recent: 1, workspace: w }).waiting.map((x) => ({ id: `turn:${x.id}`, kind: 'turn', title: x.title, text: x.text, action: x.action, since: x.since, href: x.href }));
  return { from: a, to: b, items: items.sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0)), waiting };
}
