'use client';
import { useMemo } from 'react';
import { useApi, connectionLabel } from '@/components/kit';

const FROM_PROVIDER = { claude: 'claude-plan', openai: 'codex-plan', openrouter: 'openrouter-key', gemini: 'gemini' };

/**
 * Every AI connection and its state, from /api/connections. An engine without that route still works: the list is then
 * built from today's /api/providers, which only knows signed in or not.
 */
export function useConnections() {
  const now = useApi('/api/connections');
  const old = useApi(now.error && !now.data ? '/api/providers' : null);
  const list = useMemo(() => {
    if (Array.isArray(now.data)) return now.data;
    if (!Array.isArray(old.data)) return null;
    return old.data.map((p) => { const id = FROM_PROVIDER[p.id] || p.id; const l = connectionLabel(id); return { id, provider: p.id, name: l.name, letter: l.letter, status: p.status?.signedIn ? 'ready' : p.status?.expired ? 'expired' : 'off', old: true }; });
  }, [now.data, old.data]);
  return { list, error: list ? null : old.error || null, reload: () => (now.data ? now.reload() : old.reload()) };
}

/** "Claude, Codex and OpenRouter". Two connections of one maker count once. */
export function andList(names) {
  const l = [...new Set(names)];
  return l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`;
}
