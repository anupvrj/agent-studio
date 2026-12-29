// Watches for a new email with a label, or a new row in a sheet, by asking Google now and then.
// Nothing runs until watch() is called. What was already seen is kept in .studio/google-watch/, so a restart gives no
// duplicates and nothing that was there before the first start is reported.
//   const w = watch({ type: 'gmail', label: 'Briefs' }, async (item) => { ... });
//   const w = watch({ type: 'sheet', sheet: '<id or address>', tab: 'Ideas' }, onItem);   w.stop();
// The first row of a sheet is taken as its headings.
// If onItem throws, the item comes again at the next check, five times at most.
import path from 'node:path';
import { P, HttpError, readJson, writeJson, sha } from '../util.js';
import * as auth from './auth.js';
import * as gmail from './gmail.js';
import * as sheets from './sheets.js';

const DIR = path.join(P.studio, 'google-watch');
const running = new Map(); // cursor file -> watcher
const SEEN = 5000; const TRIES = 5;

export function watch({ id, type, everyMs = 120000, settle = true, ...o }, onItem, { onError } = {}) {
  if (!['gmail', 'sheet'].includes(type)) throw new HttpError(400, 'A watcher needs the type "gmail" or "sheet".');
  if (typeof onItem !== 'function') throw new HttpError(400, 'A watcher needs something to do with each item.');
  if (type === 'gmail' && !o.label) throw new HttpError(400, 'Name the Gmail label to watch.');
  if (type === 'sheet' && !o.tab) throw new HttpError(400, 'Name the sheet tab to watch.');
  const what = type === 'gmail' ? [o.label] : [sheets.sheetId(o.sheet), o.tab];
  const file = path.join(DIR, `${sha(JSON.stringify([id || '', type, ...what]))}.json`);
  if (running.has(file)) throw new HttpError(409, 'This is already being watched.');
  let timer = null; let stopped = false; let busy = null; let fails = 0;
  const every = Math.max(30000, Number(everyMs) || 0);
  const mem = { before: null }; // the rows of the check before, to wait until a row is fully typed

  /** Gives one item to the caller. It is written down first, so a crash cannot lead to a second time. */
  async function give(cur, key, item) {
    if (cur.seen.includes(key)) return true;
    cur.seen.push(key); if (cur.seen.length > SEEN) cur.seen.splice(0, cur.seen.length - SEEN);
    writeJson(file, cur);
    try { await onItem(item); if (cur.tries) delete cur.tries[key]; return true; } catch (e) {
      cur.tries = cur.tries || {}; const n = cur.tries[key] = (cur.tries[key] || 0) + 1;
      if (n >= TRIES) { delete cur.tries[key]; onError?.(e); return true; }
      cur.seen = cur.seen.filter((x) => x !== key); writeJson(file, cur); onError?.(e);
      return false;
    }
  }
  const load = () => { const c = readJson(file); return c && c.account === auth.account().email ? c : null; };

  async function checkMail() {
    auth.need('gmail', 'read');
    const labelId = await gmail.labelId(o.label);
    let cur = load();
    if (!cur) {
      // First start: note where the mailbox is now, and which emails already have the label.
      const p = await gmail.profile(); const old = await gmail.list({ labelIds: labelId, maxResults: 500 });
      writeJson(file, { account: auth.account().email, historyId: String(p.historyId), checkedAt: Date.now(), seen: (old.messages || []).map((m) => m.id) }); return 0;
    }
    const started = Date.now(); const ids = []; let next = cur.historyId; let page;
    try {
      do {
        const h = await gmail.history({ startHistoryId: cur.historyId, labelId, historyTypes: ['messageAdded', 'labelAdded'], maxResults: 500, pageToken: page });
        for (const x of h.history || []) {
          for (const m of x.messagesAdded || []) if (m.message?.labelIds?.includes(labelId)) ids.push(m.message.id);
          for (const m of x.labelsAdded || []) if (m.labelIds?.includes(labelId)) ids.push(m.message.id);
        }
        next = String(h.historyId || next); page = h.nextPageToken;
      } while (page);
    } catch (e) {
      if (e.google !== 404) throw e;
      // Google keeps this list for about a week. After a longer break, look at the emails that came since the last check.
      next = String((await gmail.profile()).historyId); ids.length = 0; page = undefined;
      do {
        const r = await gmail.list({ labelIds: labelId, q: `after:${Math.floor(cur.checkedAt / 1000) - 60}`, maxResults: 500, pageToken: page });
        ids.push(...(r.messages || []).map((m) => m.id)); page = r.nextPageToken;
      } while (page && ids.length < SEEN);
      ids.reverse();
    }
    let n = 0; let all = true;
    for (const mid of new Set(ids)) {
      if (stopped) return n;
      if (cur.seen.includes(mid)) continue;
      let m; try { m = await gmail.summaryOf(mid); } catch (e) { if (e.google === 404) continue; throw e; } // deleted meanwhile
      if (await give(cur, mid, { type: 'gmail', label: o.label, ...m })) n++; else all = false;
    }
    if (all) { cur.historyId = next; cur.checkedAt = started; }
    writeJson(file, cur);
    return n;
  }

  async function checkSheet() {
    const rows = await sheets.allRows(o.sheet, o.tab); const hashes = rows.map((r) => sha(JSON.stringify(r)));
    const cur = load();
    if (!cur) { writeJson(file, { account: auth.account().email, rows: hashes, seen: [] }); mem.before = hashes; return 0; }
    // As many new rows as the sheet grew by, taken from the bottom. A changed row is not a new row.
    const left = new Map(); for (const h of cur.rows) left.set(h, (left.get(h) || 0) + 1);
    const fresh = []; hashes.forEach((h, i) => { if (left.get(h)) left.set(h, left.get(h) - 1); else fresh.push(i); });
    const grew = Math.max(0, hashes.length - cur.rows.length);
    const news = grew ? fresh.slice(-grew) : [];
    const waiting = new Set(news); let n = 0;
    const known = () => hashes.filter((_, i) => !waiting.has(i));
    for (const i of news) {
      if (stopped) return n;
      if (i === 0 || !rows[i].some((c) => String(c).trim())) { waiting.delete(i); continue; }
      if (settle && !mem.before?.includes(hashes[i])) continue; // still being typed: look again next time
      const head = rows[0];
      const item = { type: 'sheet', sheet: sheets.sheetId(o.sheet), tab: o.tab, row: i + 1, values: rows[i], fields: Object.fromEntries(rows[i].map((c, k) => [String(head[k] || `Column ${k + 1}`), c])) };
      const tries = `${hashes[i]}`;
      waiting.delete(i); cur.rows = known(); writeJson(file, cur); // written down before the work starts
      try { await onItem(item); n++; if (cur.tries) delete cur.tries[tries]; } catch (e) {
        cur.tries = cur.tries || {}; const k = cur.tries[tries] = (cur.tries[tries] || 0) + 1; onError?.(e);
        if (k >= TRIES) delete cur.tries[tries]; else waiting.add(i);
      }
    }
    cur.rows = known(); mem.before = hashes; writeJson(file, cur);
    return n;
  }

  /** One check now. Never two at the same time. Returns how many new items were handled. */
  const check = () => { busy = busy || (type === 'gmail' ? checkMail() : checkSheet()).finally(() => { busy = null; }); return busy; };
  const later = () => {
    if (stopped) return;
    timer = setTimeout(async () => { try { await check(); fails = 0; } catch (e) { fails++; onError?.(e); } later(); }, Math.min(every * 2 ** Math.min(fails, 5), 3600000));
    timer.unref();
  };
  const w = { check, stop: () => { stopped = true; clearTimeout(timer); running.delete(file); }, file };
  running.set(file, w); later();
  return w;
}
