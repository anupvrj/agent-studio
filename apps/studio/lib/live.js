'use client';
import { useCallback, useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { useApi } from '@/components/kit';
import { onStream } from './stream';

/** Calls `fn` after live events, at most once in `wait` ms. A busy project sends many events, so the last one always counts. */
export function useLive(fn, events = ['run', 'chat', 'approval'], wait = 900) {
  const cb = useRef(fn); cb.current = fn; const key = events.join();
  useEffect(() => {
    let t = null; const soon = () => { t ||= setTimeout(() => { t = null; cb.current(); }, wait); };
    const offs = [...key.split(','), 'reconnect'].map((e) => onStream(e, soon));
    return () => { clearTimeout(t); offs.forEach((off) => off()); };
  }, [key, wait]);
}

/** useApi that reloads on live events and, when the address changes (a new filter), keeps the old answer on screen until the new one is here. */
export function useLiveApi(url, events, wait) {
  const now = useApi(url); const last = useRef(null);
  if (now.data) last.current = now.data;
  useLive(now.reload, events, wait);
  return { ...now, data: now.data || last.current, loading: now.loading && !last.current, stale: !now.data && !!last.current && !now.error };
}

/**
 * Filters that live in the address: const [q, set] = useQuery({ filter: 'all', page: '1' }); set({ filter: 'working' }).
 * A value that is the default leaves the address. `push` adds a step to the browser's history (for tabs).
 */
export function useQuery(defaults) {
  const params = useSearchParams(); const base = useRef(defaults).current;
  const q = Object.fromEntries(Object.keys(base).map((k) => [k, params.get(k) ?? base[k]]));
  const set = useCallback((patch, { push } = {}) => {
    const p = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) if (v == null || v === '' || String(v) === base[k]) p.delete(k); else p.set(k, v);
    const s = p.toString(); window.history[push ? 'pushState' : 'replaceState'](null, '', `${window.location.pathname}${s ? `?${s}` : ''}`);
  }, [base]);
  return [q, set];
}
