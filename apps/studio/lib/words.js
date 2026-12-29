// Times, lengths and file sizes in plain words, the same on every page.
const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "Now", "4 min ago", "2 hours ago", "Yesterday", "22 Dec", "22 Dec 2025" */
export function ago(at) {
  const d = new Date(at); if (!at || Number.isNaN(+d)) return '';
  const min = Math.floor((Date.now() - d) / 60000); const days = Math.round((day(new Date()) - day(d)) / 86400000);
  if (min < 1) return 'Now';
  if (min < 60) return `${min} min ago`;
  if (days === 0 || min < 360) { const h = Math.floor(min / 60); return `${h} hour${h > 1 ? 's' : ''} ago`; }
  if (days === 1) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
}
/** "22 Dec, 14:05" */
export const moment = (at) => (at ? new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
/** 30 -> "30 seconds", 120 -> "2 minutes", 200 -> "3 min 20 s" */
export function lengthWords(sec) {
  if (!sec) return '';
  if (sec <= 90) return `${sec} second${sec === 1 ? '' : 's'}`;
  const m = Math.floor(sec / 60); const s = sec % 60; return s ? `${m} min ${s} s` : `${m} minutes`;
}
/** 18000 -> "18 s", 200000 -> "3 min", 11400000 -> "3 h 10 min" */
export function took(ms) {
  if (ms == null) return '';
  const s = Math.round(ms / 1000); if (s < 1) return '1 s'; if (s < 60) return `${s} s`;
  const m = Math.round(s / 60); if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}
export const shapeWords = (x) => ({ '9:16': 'vertical', '16:9': 'wide', '1:1': 'square' })[x] || '';
export const fileSize = (n) => (n == null ? '' : n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(n < 10485760 ? 1 : 0)} MB` : `${(n / 1073741824).toFixed(1)} GB`);
export const upper = (t) => String(t || '').replace(/^./, (c) => c.toUpperCase());
/** "https://www.instagram.com/reel/abc/?x=1" -> "instagram.com/reel/abc" */
export const linkWords = (u) => { try { const x = new URL(u); const p = (x.host.replace(/^www\./, '') + x.pathname).replace(/\/$/, ''); return p.length > 38 ? `${p.slice(0, 37)}…` : p; } catch { return String(u).slice(0, 38); } };
