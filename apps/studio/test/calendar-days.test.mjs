import test from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, daysFrom, monday, spread } from '../components/views/calendar/days.js';

test('the calendar starts on a Monday and goes over the end of a year', () => {
  assert.equal(dayKey(monday(new Date(2026, 11, 29))), '2026-12-28'); assert.equal(dayKey(monday(new Date(2027, 0, 3))), '2026-12-28', 'a Sunday belongs to the week before it'); assert.equal(dayKey(monday(new Date(2026, 11, 28))), '2026-12-28');
  const l = daysFrom(new Date(2026, 11, 28), 21).map(dayKey); assert.equal(l.length, 21); assert.equal(l[4], '2027-01-01'); assert.equal(l.at(-1), '2027-01-17');
  assert.equal(monday(new Date('nonsense')).getDay(), 1);
});
test('what waits for the user stands first on today, the rest on its own day', () => {
  const now = new Date(2026, 11, 29, 15); const by = spread([{ id: 'a', at: new Date(2026, 11, 29, 21).toISOString() }, { id: 'b', at: new Date(2026, 11, 31, 9).toISOString() }], [{ id: 'w' }], now);
  assert.deepEqual(by['2026-12-29'].map((x) => x.id), ['w', 'a']); assert.deepEqual(by['2026-12-31'].map((x) => x.id), ['b']);
});
