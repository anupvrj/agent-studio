'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { refreshApi, useApi } from '@/components/kit';
import { api } from '@/lib/api';

export const SERVICE_IDS = ['gmail', 'drive', 'calendar', 'sheets', 'youtube'];

/** Google's state and its sign-in. Google opens in a new tab; this asks the engine every 2 seconds until it is done. */
export function useGoogle() {
  const { data, error, loading, reload, setData } = useApi('/api/google');
  const [waiting, setWaiting] = useState(false); const [failed, setFailed] = useState('');
  const timer = useRef(null); const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; clearTimeout(timer.current); }; }, []);
  const changed = useCallback(() => { refreshApi('/api/google'); refreshApi('/api/apps'); }, []);

  const watch = useCallback((jobId, onDone) => {
    clearTimeout(timer.current); setWaiting(true); setFailed('');
    const tick = async () => {
      let j; try { j = await api.get(`/api/google/signin/${jobId}`); } catch (e) { j = { status: 'failed', message: e.message }; }
      if (!live.current) return;
      if (j.status === 'waiting') { timer.current = setTimeout(tick, 2000); return; }
      setWaiting(false); changed();
      if (j.status === 'done') { if (j.missing?.length) setFailed(`You are signed in, but Google did not allow everything. ${j.message || ''}`); onDone?.(); }
      else if (j.status !== 'cancelled') setFailed(j.message || 'The Google sign-in did not finish. Try again.');
    };
    tick();
  }, [changed]);

  /** Call it straight from a click: the browser blocks a new tab that opens later. `before` saves something first. */
  const signIn = useCallback(async ({ before, onDone } = {}) => {
    const tab = window.open('about:blank', '_blank'); if (tab) tab.opener = null;
    setFailed(''); setWaiting(true);
    try {
      await before?.();
      const r = await api.post('/api/google/signin');
      if (tab) tab.location.href = r.url; else setFailed('Your browser blocked the new tab. Allow pop-ups for this page and try again.');
      if (live.current) { watch(r.jobId, onDone); if (!tab) setWaiting(false); }
    } catch (e) { tab?.close(); if (live.current) { setWaiting(false); setFailed(e.message); } }
  }, [watch]);

  // A sign-in that was on its way before this page opened is picked up again.
  const job = data?.signinJob; const picked = useRef(null);
  useEffect(() => { if (job && picked.current !== job && !waiting) { picked.current = job; watch(job); } }, [job, waiting, watch]);

  return { data, error, loading, reload, setData, changed, signIn, waiting, failed };
}
