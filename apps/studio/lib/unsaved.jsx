'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Confirm } from '@/components/kit';

/**
 * Keeps unsaved work. A click on a link asks first, closing the tab asks first, and any other way out (the back button,
 * search) keeps the work in this browser tab: the page shows it again when you come back.
 * const { kept, forget, ask } = useUnsaved({ key: `agent:${name}`, dirty, value, what: 'this agent' });  … {ask}
 * `kept()` gives the work from last time, once. Call `forget()` after a save.
 */
export function useUnsaved({ key, dirty, value, what }) {
  const router = useRouter();
  const [to, setTo] = useState('');
  const left = useRef(false); const now = useRef({}); now.current = { dirty, value };
  const forget = useCallback(() => { try { sessionStorage.removeItem(`unsaved:${key}`); } catch { /* private window */ } }, [key]);
  const kept = useCallback(() => { try { return JSON.parse(sessionStorage.getItem(`unsaved:${key}`)); } catch { return null; } }, [key]);
  useEffect(() => () => {
    try { if (now.current.dirty && !left.current) sessionStorage.setItem(`unsaved:${key}`, JSON.stringify(now.current.value)); else sessionStorage.removeItem(`unsaved:${key}`); } catch { /* private window */ }
  }, [key]);
  useEffect(() => {
    if (!dirty) return undefined;
    const close = (e) => { e.preventDefault(); e.returnValue = ''; };
    const click = (e) => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest?.('a[href]'); if (!a || (a.target && a.target !== '_self') || a.origin !== location.origin || a.pathname === location.pathname || a.pathname.startsWith('/api/')) return;
      e.preventDefault(); e.stopPropagation(); setTo(a.pathname + a.search);
    };
    window.addEventListener('beforeunload', close); document.addEventListener('click', click, true);
    return () => { window.removeEventListener('beforeunload', close); document.removeEventListener('click', click, true); };
  }, [dirty]);
  const ask = to ? <Confirm title="Leave without saving?" text={`Your changes to ${what} are not saved yet.`} confirmLabel="Leave without saving" cancelLabel="Stay here" danger onClose={() => setTo('')} onConfirm={() => { left.current = true; router.push(to); }} /> : null;
  return { kept, forget, ask };
}
