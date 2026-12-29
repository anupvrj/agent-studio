'use client';
/**
 * The workspace this tab shows. It is fixed when the page loads and goes with every request (lib/guard.js), so what is on the
 * screen and what the Studio does always mean the same one. Another workspace is another page load: useApi keeps answers by
 * address. Each tab has its own; a new tab starts in the one used last.
 */
const KEY = 'studio:workspace'; const OK = /^(personal|ws-[a-z0-9]{6,12})$/; const FIRST = 'personal';
const read = (s) => { try { const v = window[s].getItem(KEY); return OK.test(v || '') ? v : null; } catch { return null; } };
const said = () => { const v = new URLSearchParams(window.location.search).get('ws'); return OK.test(v || '') ? v : null; };
const web = typeof window !== 'undefined';
export const workspaceId = web ? said() || read('sessionStorage') || read('localStorage') || FIRST : FIRST;
if (web) for (const s of ['sessionStorage', 'localStorage']) try { window[s].setItem(KEY, workspaceId); } catch { /* private window: the address says it */ }

/** The address with ?ws=, which the next page load reads. */
export function addressIn(id, href) { const u = new URL(href, window.location.href); u.searchParams.set('ws', id); return `${u.pathname}${u.search}${u.hash}`; }
/** The same page in another workspace. A page about one project or automation goes to its list. */
export function openWorkspace(id, href) {
  const p = window.location.pathname; const list = /^\/(projects|automations)\/./.exec(p); window.location.assign(addressIn(id, href || (list ? `/${list[1]}` : p)));
}
/** ?ws= is only for the page load. */
export function tidyAddress() { const u = new URL(window.location.href); if (!u.searchParams.has('ws')) return; u.searchParams.delete('ws'); window.history.replaceState(null, '', `${u.pathname}${u.search}${u.hash}`); }

/** An answer that belongs to another workspace: when this page is about exactly that project, chat, automation or draft (a link from somewhere), the tab goes to its workspace. */
export function follow(owner, apiPath) {
  if (!OK.test(owner || '') || owner === workspaceId) return; const { pathname, search, hash } = window.location;
  const id = /^\/(?:projects|automations)\/([^/]+)/.exec(pathname)?.[1] || new URLSearchParams(search).get('draft'); if (!id || apiPath.split('/')[3] !== id) return;
  window.location.replace(addressIn(owner, `${pathname}${search}${hash}`));
}
/** The workspace of this tab was deleted. */
export function gone() { if (workspaceId !== FIRST) window.location.replace(addressIn(FIRST, '/')); }
/** Where words typed on Home wait, for each workspace apart. */
export const BRIEF = `studio:brief${workspaceId === FIRST ? '' : `:${workspaceId}`}`;
