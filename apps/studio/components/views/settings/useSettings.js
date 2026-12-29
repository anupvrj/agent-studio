'use client';
import { useCallback, useRef } from 'react';
import { refreshApi, useApi, useToast } from '@/components/kit';
import { api } from '@/lib/api';

// What a setting is before anyone chose it, for the parts an older engine does not send.
const NEW = { seconds: 90, shape: '9:16', mode: 'ask', checkpoints: null };
const TELL = { turn: true, failed: true, finished: false, browser: false };
const full = (d) => ({ ...d, newProjects: { ...NEW, ...d.newProjects }, notifications: { ...TELL, ...d.notifications } });
const isGroup = (v) => v && typeof v === 'object' && !Array.isArray(v);
const merge = (d, patch) => ({ ...d, ...Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, isGroup(v) ? { ...d[k], ...v } : v])) });
/** The same places in the settings as `patch`, with what they are now: that undoes the patch. */
const before = (d, patch) => Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, isGroup(v) && d[k] ? Object.fromEntries(Object.keys(v).map((x) => [x, d[k]?.[x]])) : d[k]]));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const holds = (d, patch) => Object.entries(patch).every(([k, v]) => (v === null || k === 'reelsDir' || k === 'folders' ? k in d || v === null : isGroup(v) ? Object.entries(v).every(([x, y]) => same(d[k]?.[x], y)) : same(d[k], v)));

/**
 * const { data, error, reload, save } = useSettings();
 * save({ plansFirst: false }, 'Plans first is off.') shows the change at once, keeps it, and offers Undo. When the engine
 * refuses it, the old value comes back and a message says why. Resolves true when it was kept.
 */
export function useSettings() {
  const { data, error, reload, setData } = useApi('/api/settings'); const toast = useToast(); const now = useRef(null); now.current = data; const line = useRef(Promise.resolve());
  const send = useCallback((patch, text, undo) => {
    // One after the other, so two quick changes never bring back an old value.
    const go = line.current.then(async () => {
      const was = before(full(now.current), patch); setData((d) => merge(d, patch));
      try {
        const d = await api.put('/api/settings', patch);
        if (!holds(d, patch)) throw new Error('This Studio engine does not know this setting yet. Restart the Studio after an update.');
        now.current = d; setData(d); refreshApi('/api/connections'); refreshApi('/api/model-options');
        if (text) toast(text, undo ? { action: { label: 'Undo', onClick: () => send(was, 'It is as it was.') } } : 'ok');
        return true;
      } catch (e) { setData((d) => merge(d, was)); toast(`Not saved. ${e.message}`, 'error'); return false; }
    });
    line.current = go; return go;
  }, [setData, toast]);
  const save = useCallback((patch, text = 'Saved.') => send(patch, text, true), [send]);
  return { data: data && full(data), error, reload, save };
}
