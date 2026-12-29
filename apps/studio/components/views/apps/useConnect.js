'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { refreshApi } from '@/components/kit';
import { api } from '@/lib/api';

/** `say(text, tone, appId)` tells the person how it went. The app's own sign-in, in a new tab. Asks the engine every 2 seconds, for 5 minutes at most. One app at a time. */
export function useConnect(apps, onSay) {
  const [busy, setBusy] = useState(''); const timer = useRef(null); const say = useRef(onSay); say.current = onSay;
  const stop = useCallback(() => { clearInterval(timer.current); timer.current = null; setBusy(''); }, []);
  useEffect(() => () => clearInterval(timer.current), []);
  const connect = useCallback(async (app, way) => {
    const tab = way === 'account' ? null : window.open('about:blank', '_blank'); // before the wait, or the browser blocks it
    if (tab) { tab.opener = null; try { tab.document.title = `${app.name} sign-in`; tab.document.body.textContent = `Opening the ${app.name} sign-in page. This can take 10 seconds.`; tab.document.body.style.cssText = 'font:16px system-ui;padding:40px;color:#444'; } catch { /* it stays blank */ } }
    stop(); setBusy(app.id);
    try {
      const r = await api.post(`/api/apps/${app.id}/connect`, way ? { way } : undefined);
      if (r.connected) { tab?.close(); stop(); refreshApi('/api/apps'); say.current(`${app.name} is connected.`, 'ok', app.id); return; }
      if (!tab) { stop(); say.current('Your browser blocked the new tab. Allow pop-ups for this page and try again.', 'bad', app.id); return; }
      tab.location.href = r.authorizeUrl;
      const before = apps?.find((a) => a.id === app.id)?.connected ? app.connectedAt : null; const end = Date.now() + 5 * 60000; const failed = app.lastError;
      timer.current = setInterval(async () => {
        if (Date.now() > end) { stop(); say.current(`${app.name} did not finish signing in. Try again.`, 'bad', app.id); return; }
        const list = await api.get('/api/apps').catch(() => null); const now = list?.find((a) => a.id === app.id);
        if (!now) return;
        if (app.claudeRoute ? now.viaClaude && !(app.viaClaude && now.connectedAt === app.connectedAt) : now.connected && (!before || now.connectedAt !== before || !now.lastError)) { stop(); refreshApi('/api/apps'); say.current(`${app.name} is connected.`, 'ok', app.id); }
        else if (now.lastError && now.lastError !== failed) { stop(); refreshApi('/api/apps'); say.current(now.lastError, 'bad', app.id); }
      }, 2000);
    } catch (e) { tab?.close(); stop(); say.current(e.message, 'bad', app.id); refreshApi('/api/apps'); }
  }, [apps, stop]);
  return { busy, connect, stop };
}
