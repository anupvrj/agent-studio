'use client';
// What every step view shares: the step's data kept live, the actions, and small formatting.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onStream } from '@/lib/stream';
import { useApi } from '@/components/kit';
import { useProject } from '@/components/ProjectShell';

/** Like lib/api, plus PATCH, longer waits for work done on this computer, and the extra fields of an error (needsConfirm, spends). */
export async function call(method, url, body, { wait = 60000 } = {}) {
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), wait); let res;
  try { res = await fetch(url, { method, signal: ctl.signal, headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined }); }
  catch (e) { throw new Error(e.name === 'AbortError' ? 'The Studio did not answer in time. Look at the step before you try again.' : 'Could not reach the Studio. It may be restarting. Try again in a few seconds.'); }
  finally { clearTimeout(timer); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && data.signedOut) window.dispatchEvent(new CustomEvent('studio:signed-out', { detail: data }));
  if (!res.ok) throw Object.assign(new Error(data.error || `${res.status} ${res.statusText}`), { status: res.status, data });
  if (data.supported === false) throw Object.assign(new Error(data.reason || 'This is not possible here.'), { unsupported: true, data });
  return data;
}

/** One step's answer from the API, loaded again when the run or the chat says something changed (at most about once a second). */
export const useStep = (step) => useLive(`/api/projects/${encodeURIComponent(useProject().id)}/steps/${step}`);
export function useLive(url) {
  const { run, chat } = useProject(); const api = useApi(url);
  const now = useRef({}); now.current = { run: run?.id, chat: chat?.id, reload: api.reload };
  useEffect(() => {
    let timer = null;
    const soon = () => { if (!timer) timer = setTimeout(() => { timer = null; now.current.reload(); }, 900); };
    const offs = [
      onStream('run', (r) => { if (r.id === now.current.run) soon(); }),
      onStream('chat', (c) => { if (c.id === now.current.chat) soon(); }),
      onStream('reconnect', soon),
    ];
    return () => { clearTimeout(timer); offs.forEach((off) => off()); };
  }, []);
  return api;
}

const Ctx = createContext(null);
export const StepProvider = Ctx.Provider;
/** Inside a step frame: { data, run, base, reload, act, busy, change, goTo }. */
export const useStepCtx = () => useContext(Ctx);

/** act('key', () => call(...), 'Saved') runs one thing at a time, shows its error, and loads the step again. Returns the answer, or null. */
export function useAct(toast, reload) {
  const [busy, setBusy] = useState(''); const on = useRef('');
  const act = useCallback(async (key, fn, done) => {
    if (on.current) return null;
    on.current = key; setBusy(key);
    try { const out = await fn(); const words = typeof done === 'function' ? done(out) : done; if (words) toast(words); if (out?.warning) toast(out.warning); await reload(); return out || {}; }
    catch (e) { toast(e.message, 'error'); reload(); return null; }
    finally { on.current = ''; setBusy(''); }
  }, [toast, reload]);
  return [act, busy];
}

/** The current time, every second while `on`, for clocks and progress. */
export function useNow(on, every = 1000) {
  const [t, set] = useState(() => Date.now());
  useEffect(() => { if (!on) return undefined; set(Date.now()); const i = setInterval(() => set(Date.now()), every); return () => clearInterval(i); }, [on, every]);
  return t;
}

const TOOL = { Read: 'Reading a file', Write: 'Writing a file', Edit: 'Changing a file', Bash: 'Running a small program', Glob: 'Looking through the files', Grep: 'Looking through the files', WebSearch: 'Searching the web', WebFetch: 'Reading a web page', Skill: 'Reading its instructions', TodoWrite: 'Planning its work' };
/** One line of the log in plain words: never a command or a path. The whole line is on the Details page. */
export function plainly({ kind, tool, text }) {
  if (kind === 'tool') return TOOL[tool] || 'Using a connected app';
  const t = text.replace(/```[\s\S]*?(```|$)/g, ' ').replace(/`([^`]*)`/g, '$1').replace(/(?:~|\.{0,2})?(?:\/[\w.@+-]+){2,}\/?/g, (p) => p.replace(/\/$/, '').split('/').pop()).replace(/[*#_]{2,}/g, '').replace(/\s+/g, ' ').trim();
  return t.length > 140 ? `${t.slice(0, 139)}…` : t;
}

/** The last thing each running stage said, from the live log, in plain words. */
export function useActivity(runId, on) {
  const [said, set] = useState({});
  useEffect(() => {
    if (!on) return undefined;
    return onStream('log', ({ runId: id, entry }) => { if (id === runId && entry.stage && entry.text && ['text', 'tool'].includes(entry.kind)) { const t = plainly(entry); if (t) set((a) => ({ ...a, [entry.stage]: t })); } });
  }, [runId, on]);
  return said;
}

export function useMedia(query) {
  const [on, set] = useState(false);
  useEffect(() => { const m = window.matchMedia(query); const f = () => set(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [query]);
  return on;
}

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const cap = (t = '') => t.charAt(0).toUpperCase() + t.slice(1);
export const clock = (sec) => { const t = Math.max(0, Math.floor(sec || 0)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const one = (n) => String(Math.round(n * 10) / 10);
export const span = (a, b) => (a == null || b == null ? '' : `${one(a)} to ${one(b)} s`);
export const size = (n) => (n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n > 1e6 ? `${(n / 1e6).toFixed(n > 1e7 ? 0 : 1)} MB` : n > 1000 ? `${Math.round(n / 1000)} KB` : `${n || 0} B`);
export const minutes = (m) => (m == null ? '' : m < 1 ? 'less than 1 min' : `about ${Math.round(m)} min`);
export const when = (t) => (t ? new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
export const ago = (t) => { const m = Math.round((Date.now() - Date.parse(t)) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : when(t); };
export const BY = { agent: 'by the agent', tool: 'by a script', you: 'by you', before: 'from before the change', unfinished: 'not finished' };

export const DOING = {
  breakdown: 'Taking the reference video apart', hooks: 'Studying the hooks', style: 'Learning the look and style', research: 'Checking the facts', intake: 'Reading your footage', transcribe: 'Writing down what is said', cut: 'Cutting your footage',
  script: 'Writing the script', voice: 'Recording the voice', storyboard: 'Planning the scenes', overlays: 'Designing the overlays', assets: 'Finding pictures and footage', retime: 'Timing the scenes to the voice', sound: 'Choosing music and effects',
  mix: 'Mixing the sound', edit: 'Building the video', validate: 'Checking the video', render: 'Rendering the final video', publish: 'Writing the caption', thumbnails: 'Making the cover', look: 'Designing the look', custom: 'Building the custom scenes',
};
/** How far a running step is, from how long it usually takes: { percent, text, short }. An estimate. `short` is for one line: "2 min left". */
export function eta(r, t) {
  if (!r.startedAt) return { text: 'Starting', short: 'Starting' };
  const gone = (t - Date.parse(r.startedAt)) / 60000; const items = r.items?.total ? `${r.items.done} of ${r.items.total}` : '';
  if (!r.usualMinutes) return { text: [items && `${items} parts done`, `${clock(gone * 60)} so far`].filter(Boolean).join(', '), short: items || clock(gone * 60) };
  const left = r.usualMinutes - gone; const say = left > 1 ? `${Math.ceil(left)} min left` : left > 0 ? 'Almost done' : 'Taking longer';
  return { percent: Math.min(95, Math.round((gone / r.usualMinutes) * 100)), text: [items && `${items} parts done`, left > 1 ? `About ${Math.ceil(left)} min left` : left > 0 ? 'Less than a minute left' : `${clock(-left * 60)} longer than usual`].filter(Boolean).join(', '), short: say };
}

/** Opens the project in HyperFrames in its own tab. The tab has a fixed name, so a second press goes back to it with the newest version. */
export async function openHyperframes(runId, onLink) {
  const name = `hyperframes-${runId}`; const tab = window.open('', name); // during the click, so the browser allows it
  try {
    const r = await call('POST', `/api/runs/${encodeURIComponent(runId)}/hyperframes`, {}, { wait: 125000 });
    const u = new URL(r.url); u.searchParams.set('reload', String(Date.now()));
    if (tab && !tab.closed) { tab.location.href = u.toString(); tab.focus(); onLink?.({ url: u.toString(), name }); return ''; }
    onLink?.({ url: u.toString(), name }); return 'Your browser blocked the new tab. Use the link next to the button.';
  } catch (e) { if (tab && !tab.closed) try { if (tab.location.href === 'about:blank') tab.close(); } catch { /* it shows HyperFrames already */ } throw e; }
}
