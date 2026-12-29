/** "just now", "5 min ago", "3 h ago", "2 days ago", then the date. */
export function ago(iso) {
  const t = Date.parse(iso || ''); if (!t) return '';
  const min = Math.floor((Date.now() - t) / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  if (min < 1440) return `${Math.floor(min / 60)} h ago`;
  const d = Math.floor(min / 1440);
  return d < 8 ? `${d} day${d > 1 ? 's' : ''} ago` : new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
/** "1 agent", "4 agents". */
export const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
