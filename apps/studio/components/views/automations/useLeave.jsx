'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Confirm, useToast } from '@/components/kit';

const KEY = 'studio:automation';
/** The form the person left without saving, once. */
export function takeKept(id) { try { const k = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); return k?.id === id ? k.form : null; } catch { return null; } }

/**
 * Asks before unsaved changes are lost: on links of the Studio, and when the tab closes. The browser's Back button and the
 * search window can not be stopped, so there the form is kept and a message offers the way back.
 */
export function useLeave({ id, form, dirty, name }) {
  const router = useRouter(); const toast = useToast(); const [to, setTo] = useState(null);
  const now = useRef({}); now.current = { id, form, dirty, name }; const done = useRef(false); const gone = useRef(null);
  useEffect(() => {
    if (!dirty) return undefined;
    const close = (e) => { e.preventDefault(); e.returnValue = ''; };
    const click = (e) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest?.('a[href]'); if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const u = new URL(a.href); if (u.origin !== window.location.origin || u.pathname === window.location.pathname) return;
      e.preventDefault(); e.stopPropagation(); setTo(u.pathname + u.search + u.hash);
    };
    window.addEventListener('beforeunload', close); document.addEventListener('click', click, true);
    return () => { window.removeEventListener('beforeunload', close); document.removeEventListener('click', click, true); };
  }, [dirty]);
  useEffect(() => {
    clearTimeout(gone.current);
    return () => {
      gone.current = setTimeout(() => {
        const n = now.current; if (!n.dirty || done.current) return;
        try { sessionStorage.setItem(KEY, JSON.stringify({ id: n.id, form: n.form })); } catch { return; }
        toast(`Your changes to “${n.name || 'the new automation'}” are not saved.`, { action: { label: 'Go back to them', onClick: () => router.push(`/automations/${n.id}?kept=1`) } });
      });
    };
  }, [router, toast]);
  const go = useCallback((href) => { if (now.current.dirty && !done.current) setTo(href); else router.push(href); }, [router]);
  const release = useCallback(() => { done.current = true; }, []);
  const ask = to && <Confirm danger title="Leave without saving?" text={`Your changes to “${name || 'the new automation'}” are lost.`} confirmLabel="Leave" cancelLabel="Stay here" onClose={() => setTo(null)} onConfirm={() => { release(); setTo(null); router.push(to); }} />;
  return { go, release, ask };
}
