'use client';
/**
 * This browser's half of the secret that lets it use the Studio (server/lib/guard.js). It is added to every request to
 * the Studio, wherever the request is made, together with the workspace of this tab. Another page, also one on another port of this computer, can not read it.
 */
import { follow, gone, workspaceId } from './workspace';

const KEY = 'studio:browser';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const keepKey = (k) => localStorage.setItem(KEY, k);

if (typeof window !== 'undefined' && !window.fetch.studio) {
  const real = window.fetch.bind(window);
  const ours = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, window.location.href);
    if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/')) return real(input, init);
    const headers = new Headers(init.headers || (input instanceof Request ? input.headers : undefined)); const k = read(); if (k) headers.set('x-studio-key', k);
    headers.set('x-studio-workspace', workspaceId);
    const res = await real(input, { ...init, headers });
    follow(res.headers.get('x-studio-in'), url.pathname); if (res.status === 409) res.clone().json().then((d) => { if (d.workspaceGone) gone(); }).catch(() => {});
    if (res.status === 401 && !url.pathname.startsWith('/api/guard/')) res.clone().json().then((d) => { if (d.connectBrowser) window.dispatchEvent(new Event('studio:connect-browser')); }).catch(() => {});
    return res;
  };
  ours.studio = true; window.fetch = ours;
}
