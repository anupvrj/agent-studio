'use client';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { api } from '@/lib/api';

// One small store per URL, so ten pickers on a page make one request and a page you come back to shows at once.
const store = new Map();
const EMPTY = { data: null, error: null, loading: true };
function entry(url) {
  let e = store.get(url);
  if (!e) { e = { state: EMPTY, at: 0, busy: null, again: false, subs: new Set() }; store.set(url, e); }
  return e;
}
const set = (e, patch) => { e.state = { ...e.state, ...patch }; e.subs.forEach((f) => f()); };
function load(url, force) {
  const e = entry(url);
  // A reload asked for while one is on its way runs after it, so it never returns the answer from before a save.
  if (e.busy) { if (force) e.again = true; return e.busy; }
  if (!force && Date.now() - e.at < 2000) return Promise.resolve(e.state.data);
  e.busy = (async () => {
    do {
      e.again = false;
      try { const data = await api.get(url); set(e, { data, error: null, loading: false }); }
      catch (error) { set(e, { error, loading: false }); }
    } while (e.again);
    e.at = Date.now(); e.busy = null;
    return e.state.data;
  })();
  return e.busy;
}

/**
 * const { data, error, loading, reload, setData } = useApi('/api/agents');
 * Loads when shown and shares the answer between components. A null url waits. `error` is an Error; the last good data stays.
 * After a save, call reload(). It does not poll: pair it with onStream('run', reload) for live pages.
 */
export function useApi(url) {
  const sub = useCallback((f) => { if (!url) return () => {}; const e = entry(url); e.subs.add(f); return () => e.subs.delete(f); }, [url]);
  const snap = useCallback(() => (url ? entry(url).state : EMPTY), [url]);
  const state = useSyncExternalStore(sub, snap, () => EMPTY);
  useEffect(() => { if (url) load(url); }, [url]);
  const reload = useCallback(() => (url ? load(url, true) : Promise.resolve(null)), [url]);
  const setData = useCallback((d) => { if (url) { const e = entry(url); set(e, { data: typeof d === 'function' ? d(e.state.data) : d }); } }, [url]);
  return { ...state, reload, setData };
}

/** Reload every open useApi whose URL starts with `prefix`, for example after a sign-in: refreshApi('/api/model-options'). */
export function refreshApi(prefix) {
  for (const [url, e] of store) if (url.startsWith(prefix)) { if (e.subs.size) load(url, true); else store.delete(url); }
}
