// The days of the Calendar page. No page code here, so it is tested. All in the time of this computer.
export const WEEKS = 3;
const two = (n) => String(n).padStart(2, '0');
export const dayKey = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
/** The Monday of a day's week. Not a real day: the Monday of this week. */
export function monday(d) { const x = Number.isNaN(+d) ? new Date() : d; return new Date(x.getFullYear(), x.getMonth(), x.getDate() - ((x.getDay() + 6) % 7)); }
export const daysFrom = (d, n) => Array.from({ length: n }, (_, i) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + i));
/** { "2026-12-29": [items] }. What waits for the user is not on a day of its own: it stands first on today. */
export function spread(items, waiting, now) {
  const by = {}; if (waiting.length) by[dayKey(now)] = waiting.map((w) => ({ channels: [], ...w }));
  for (const i of items) (by[dayKey(new Date(i.at))] ||= []).push(i); return by;
}
