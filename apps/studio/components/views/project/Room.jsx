'use client';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { StepTrack, useProject, useProjectActions } from '@/components/ProjectShell';
import { Skeleton } from '@/components/kit';
import { ShareDialog } from './Dialogs';
import { Provide } from './StepView';
import StepChat from './StepChat';
import { working } from './Banners';
import { call, useLive, useStepCtx } from './use';
import s from './Room.module.css';

/** For what is open on the right: { say(chat), close(), wide, setWide(on) }. `say` tells the chat what the next message is about. */
const RoomCtx = createContext({ say() {}, close() {}, wide: false, setWide() {} });
export const useRoom = () => useContext(RoomCtx);

const SAVED = 'studio.chat.wide'; const START = 580; const MIN = 380; const OTHER = 460;
/** The width of the chat that fits: never narrower than MIN, and always room for the result. */
export const fitWidth = (want, total) => Math.round(Math.max(MIN, Math.min(want, Math.max(MIN, total - OTHER))));

/** The line between the chat and the open result. Drag it, or use the arrow keys; a double click puts it back. */
function Divider({ width, setWidth, frame }) {
  const total = () => frame.current?.getBoundingClientRect().width || 1200; const [drag, setDrag] = useState(false);
  const move = (w, keep) => { const n = fitWidth(w, total()); setWidth(n); if (keep) { try { window.localStorage.setItem(SAVED, String(n)); } catch { /* private window: it is only not remembered */ } } };
  const at = (e) => e.clientX - frame.current.getBoundingClientRect().left;
  const keys = (e) => { const step = e.shiftKey ? 64 : 16; const to = { ArrowRight: width + step, ArrowLeft: width - step, Home: MIN, End: 1e5, Enter: START }[e.key]; if (to !== undefined) { e.preventDefault(); move(to, true); } };
  return (
    <div role="separator" aria-orientation="vertical" aria-label="Width of the chat" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((width / total()) * 100)} tabIndex={0} title="Drag to make the chat wider or narrower. Double-click to put it back."
      className={`${s.divider} ${drag ? s.dragging : ''}`} onKeyDown={keys} onDoubleClick={() => move(START, true)}
      onPointerDown={(e) => { if (e.button) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.focus(); setDrag(true); }}
      onPointerMove={(e) => { if (drag) move(at(e)); }} onPointerUp={(e) => { if (drag) { setDrag(false); move(at(e), true); } }} onPointerCancel={() => setDrag(false)} />
  );
}

/** Undo, Redo and Share for the step that is open, or the one the project is at. */
function Actions({ step }) {
  const { data, run, base, act } = useStepCtx(); const [share, setShare] = useState(false); const live = working(run);
  const mine = (run?.stages || []).filter((x) => data.steps[step]?.stages.some((y) => y.id === x.id)); const has = (k) => mine.some((x) => x.vers?.[k]?.length || (k === 'undo' && x.status !== 'done' && x.vers?.current));
  const move = (way) => act(way, () => call('POST', `${base}/steps/${step}/${way}`, {}), (r) => `${way === 'undo' ? 'Went back' : 'Went forward'}: ${r.name}${r.version ? `, version ${r.version}` : ''}`);
  useProjectActions({ undo: !live && has('undo') ? () => move('undo') : null, redo: !live && has('redo') ? () => move('redo') : null, share: run ? () => setShare(true) : null });
  return share && run ? <ShareDialog run={run} onClose={() => setShare(false)} /> : null;
}

/**
 * A project: one chat for all six steps, and next to it the result that was opened, like a page of its own (`children`).
 * /projects/ID is the chat alone, /projects/ID/script the chat with the script open, /projects/ID/results the list of everything made.
 * The chat stays the same one while results open and close. The details keep the whole page.
 */
export default function Room({ children }) {
  const at = usePathname().split('/')[3] || ''; const [up, setUp] = useState(false); useEffect(() => setUp(true), []);
  // The project can be loaded before this part wakes up in the browser, so it draws nothing until then: the two would not match.
  if (!up) return null;
  return at === 'details' ? children : <TheRoom open={at}>{children}</TheRoom>;
}
function TheRoom({ open, children }) {
  const { id, href } = useProject(); const router = useRouter(); const asked = useSearchParams().get('step');
  const live = useLive(`/api/projects/${encodeURIComponent(id)}/chat`); const { data } = live;
  const [link, setLink] = useState(null); const [wide, setWide] = useState(false); const [width, setWidth] = useState(START); const frame = useRef(null);
  useEffect(() => { let w = 0; try { w = Number(window.localStorage.getItem(SAVED)); } catch { /* not remembered */ } if (w > 0) setWidth(w); }, []);
  useEffect(() => { if (!open) setWide(false); if (!open || open === 'results') setLink(null); }, [open]);
  const close = useCallback(() => router.push(href(''), { scroll: false }), [router, href]);
  // Opened by a press: the keyboard goes to the result, and back to what was pressed when it closes. Escape closes it.
  const panel = useRef(null); const was = useRef(open); const from = useRef(null);
  useEffect(() => {
    if (open && !was.current) { from.current = document.activeElement; panel.current?.focus({ preventScroll: true }); }
    if (!open && was.current) { if (from.current?.isConnected) from.current.focus({ preventScroll: true }); from.current = null; }
    was.current = open;
  }, [open]);
  useEffect(() => {
    if (!open) return undefined; let busy = false;
    const look = (e) => { if (e.key === 'Escape') busy = !!document.querySelector('[role="dialog"], [role="menu"], [role="listbox"], [data-overlay]') || !!e.target.closest?.('input, textarea, [contenteditable="true"]'); };
    const end = (e) => { if (e.key === 'Escape' && !busy && !e.defaultPrevented) close(); };
    window.addEventListener('keydown', look, true); window.addEventListener('keydown', end); return () => { window.removeEventListener('keydown', look, true); window.removeEventListener('keydown', end); };
  }, [open, close]);
  const room = useMemo(() => ({ say: setLink, close, wide, setWide }), [close, wide]);
  const view = open && open !== 'results' ? open : null; const here = view || (data?.steps[asked] ? asked : null) || data?.now || 'brief';
  const made = useMemo(() => data && new Set(['brief', ...data.results.map((r) => r.step)]), [data]); const by = useMemo(() => data && Object.fromEntries(data.stages.map((x) => [x.id, x.step])), [data]); const turns = useMemo(() => data?.waits.filter((x) => x.kind === 'approval').map((x) => x.step), [data]);
  return (
    <RoomCtx.Provider value={room}>
      <div className={`${s.room} ${open ? s.split : ''} ${open === 'results' ? s.list : ''} ${wide && view ? s.wide : ''}`} ref={frame} style={{ '--chat': `${width}px`, '--min': `${MIN}px`, '--other': `${OTHER}px` }}>
        <section className={s.chat} aria-label="Project chat">
          <div className={s.track}><StepTrack at={here} made={made} by={by} turns={turns} /></div>
          <div className={s.talk}><Provide data={data} step={view} live={live} waiting={<div className={s.load}><Skeleton rows={4} /></div>}>
            {data && <><Actions step={here} /><StepChat {...link} view={view} prefer={asked} /></>}
          </Provide></div>
        </section>
        {view && <Divider width={width} setWidth={setWidth} frame={frame} />}
        {open && <aside ref={panel} tabIndex={-1} className={s.panel} aria-label="Opened result">{children}</aside>}
      </div>
    </RoomCtx.Provider>
  );
}
