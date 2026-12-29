// Calendar: the events of the user's main calendar, and adding one. No guests, so Google never emails anybody.
import { HttpError } from '../util.js';
import * as auth from './auth.js';
import { endpoints } from './config.js';
import { getJson } from './http.js';

const url = () => `${endpoints().calendar}/calendars/primary/events`;
const DAY = /^\d{4}-\d{2}-\d{2}$/; const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?$/;
const shape = (e) => ({ id: e.id, title: String(e.summary || '').slice(0, 300), start: e.start?.dateTime || e.start?.date || null, end: e.end?.dateTime || e.end?.date || null, description: String(e.description || '').slice(0, 1000), link: e.htmlLink || null });
const moment = (v, what) => { const s = String(v || ''); const d = new Date(s); if (!(DAY.test(s) || TIME.test(s)) || Number.isNaN(+d)) throw new HttpError(400, `The ${what} must look like 2027-01-31 or 2027-01-31T18:00.`); return d; };

// Keeps a time without an offset as it is written, so it still means the time in the event's own zone.
const halfHourLater = (s) => { const own = /(Z|[+-]\d{2}:\d{2})$/.test(s); const d = new Date(+new Date(own ? s : `${s}Z`) + 30 * 60000).toISOString(); return own ? d : d.slice(0, 19); };

export async function events({ from, to, max } = {}) {
  auth.need('calendar', 'read');
  const a = from ? moment(from, 'start') : new Date(); const b = to ? moment(to, 'end') : new Date(+a + 30 * 86400000);
  if (b <= a) throw new HttpError(400, 'The end must be after the start.');
  const r = await getJson('calendar', url(), { query: { timeMin: a.toISOString(), timeMax: b.toISOString(), singleEvents: true, orderBy: 'startTime', maxResults: Math.min(Math.max(parseInt(max, 10) || 25, 1), 100) } });
  return (r.items || []).map(shape);
}
export async function addEvent({ title, start, end, description, timeZone }) {
  auth.need('calendar', 'add');
  const summary = String(title || '').trim();
  if (!summary || summary.length > 300) throw new HttpError(400, 'An event needs a short title.');
  const a = moment(start, 'start'); const allDay = DAY.test(start);
  const b = end ? moment(end, 'end') : new Date(+a + (allDay ? 86400000 : 30 * 60000));
  if (end && DAY.test(end) !== allDay) throw new HttpError(400, 'Give both start and end a time, or neither.');
  if (b <= a) throw new HttpError(400, 'The end must be after the start. For whole days the end is the day after the last one.');
  let zone; try { const own = new Intl.DateTimeFormat('en', timeZone ? { timeZone } : {}).resolvedOptions().timeZone; zone = timeZone || own; } catch { throw new HttpError(400, 'That time zone is not known.'); }
  const at = (s) => (/(Z|[+-]\d{2}:\d{2})$/.test(s) ? { dateTime: s, timeZone: zone } : { dateTime: /T\d{2}:\d{2}$/.test(s) ? `${s}:00` : s, timeZone: zone });
  const body = allDay ? { start: { date: start }, end: { date: b.toISOString().slice(0, 10) } } : { start: at(start), end: at(end || halfHourLater(start)) };
  return shape(await getJson('calendar', url(), { method: 'POST', query: { sendUpdates: 'none' }, json: { summary, description: String(description || '').slice(0, 5000), ...body } }));
}
