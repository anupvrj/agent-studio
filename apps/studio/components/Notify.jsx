'use client';
import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useApi, useToast } from '@/components/kit';

const KIND = { waiting: 'turn', fix: 'failed', delivered: 'finished' };
const SAY = { turn: (p) => [`${p.title} waits for you`, p.text], failed: (p) => [`${p.title} needs a fix`, p.text], finished: (p) => [`${p.title} is finished`, 'The video is ready.'] };
/**
 * Tells the user when a project changes: a short message in the page, and as a message of the system when they turned
 * that on in Settings and the Studio is not in front. `news` is the list from /api/status.
 */
export default function Notify({ news }) {
  const { data } = useApi('/api/settings'); const want = data?.notifications; const toast = useToast(); const router = useRouter(); const path = usePathname() || '';
  const was = useRef(null); const now = useRef({}); now.current = { want, path };
  useEffect(() => {
    if (!news) return;
    const before = was.current; was.current = new Map(news.map((p) => [p.id, `${p.status}|${p.text}`]));
    const { want: w, path: at } = now.current; if (!before || !w) return; // the first list is what was already there
    for (const p of news) {
      const kind = KIND[p.status]; if (!kind || !w[kind] || before.get(p.id) === `${p.status}|${p.text}`) continue;
      const [title, body] = SAY[kind](p); const here = document.visibilityState === 'visible' && document.hasFocus();
      if (here) { if (!at.startsWith(`/projects/${encodeURIComponent(p.id)}`)) toast(title, { tone: kind === 'failed' ? 'error' : 'ok', action: { label: 'Open', onClick: () => router.push(p.href) } }); continue; }
      if (!w.browser || typeof Notification === 'undefined' || Notification.permission !== 'granted') continue;
      try { const n = new Notification(title, { body: body || '', tag: `studio-${p.id}`, icon: '/icon.svg' }); n.onclick = () => { window.focus(); router.push(p.href); n.close(); }; } catch { /* some phones do not allow it from a page */ }
    }
  }, [news]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
