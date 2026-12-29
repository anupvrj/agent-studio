'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ImageOff, Lock, LockOpen, Maximize2, MessageSquare, RefreshCw, TriangleAlert } from 'lucide-react';
import { Button, Dialog, IconButton, Textarea } from '@/components/kit';
import { openFile } from '@/components/FileViewer';
import { Comments, isOpen, useFix } from './Comments';
import { Frame, Missing } from './StepFrame';
import { working } from './Banners';
import { call, cap, plural, useStepCtx } from './use';
import s from './Storyboard.module.css';

const PAGE = 60;
const LOOK = { locked: ['ok', 'Locked'], redrawing: ['work', 'Redrawing'], waiting: ['off', 'Stays as it is'], ready: ['off', 'Ready'] };

/** A scene without words on screen carries its template's id ("photo-stack (custom)"): show it as words. */
const titled = (x) => (/^[a-z0-9]+(-[a-z0-9]+)+( \(custom\))?$/.test(x || '') ? cap(x.replace(' (custom)', '').replace(/-/g, ' ')) : cap(x || ''));

export default function Storyboard() {
  const { data, base, act, change, run, toast } = useStepCtx(); const c = data.content; const live = working(run);
  // The server marks every scene while the step runs; when it works on comments, only their scenes are redrawn.
  const fixing = new Set((c.scenes || []).filter((x) => x.comments?.some((k) => k.status === 'fixing')).map((x) => x.id));
  const scenes = (c.scenes || []).map((x) => ({ ...x, title: titled(x.title) })).map((x) => (x.locked && ['redrawing', 'waiting'].includes(x.state) ? { ...x, state: 'locked' } : x.state === 'redrawing' && fixing.size && !fixing.has(x.id) ? { ...x, state: 'waiting' } : x));
  const [on, setOn] = useState(null); const [open, setOpen] = useState(null); const [many, setMany] = useState(PAGE); const grid = useRef(null); const fix = useFix();
  const at = scenes.find((x) => x.id === on) || null; const big = scenes.find((x) => x.id === open) || null;
  const lock = useCallback((x) => act('lock', () => call('POST', `${base}/scenes/${encodeURIComponent(x.id)}/${x.locked ? 'unlock' : 'lock'}`, {}), x.locked ? `Scene ${x.n} is open for changes` : `Scene ${x.n} is locked`), [act, base]);
  const no = c.canRedraw && c.canRedraw.supported === false ? c.canRedraw.reason : '';
  const redraw = (x) => { if (no) { toast(no, 'error'); return; } setOpen(null); change({ title: `Redraw scene ${x.n}`, sub: x.title, note: { label: 'What should be different?', placeholder: 'For example: use the real meeting photo, with a slow push in' }, impact: { action: 'redraw', scene: x.id }, confirmLabel: 'Redraw this scene', send: ({ note }) => call('POST', `${base}/scenes/${encodeURIComponent(x.id)}/redraw`, { note }), done: `Redrawing scene ${x.n}. The other scenes stay as they are.` }); };
  const comments = scenes.flatMap((x) => x.comments || []); const waiting = comments.filter(isOpen);
  // A message with a scene chosen is a comment on that scene, sent to its agent at once.
  const say = async (text) => {
    if (at.locked) throw new Error(`Scene ${at.n} is locked. Unlock it first.`);
    const ok = await change({ title: `Change scene ${at.n}?`, sub: `"${text}"`, impact: { action: 'redraw', scene: at.id }, confirmLabel: 'Send', send: () => call('POST', `${base}/comments`, { on: 'scene', scene: at.id, text, fix: true }), done: `Sent. Only scene ${at.n} is redrawn.` });
    if (!ok) throw new Error('Not sent. Your words are still in the box.');
  };
  const keys = (e, i) => {
    const cols = getComputedStyle(grid.current).gridTemplateColumns.split(' ').length;
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + cols, ArrowUp: i - cols, Home: 0, End: scenes.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); const el = grid.current.querySelectorAll('[data-scene]')[to]; if (el) { el.focus(); setOn(scenes[to].id); } return; }
    if (e.key === 'Enter') { e.preventDefault(); setOpen(scenes[i].id); }
    if (e.key === 'Escape' && on) { e.preventDefault(); setOn(null); }
  };
  const tip = (data.tips || []).find((x) => x.step === 'storyboard');
  const chat = at ? { placeholder: `What should change in scene ${at.n}?`, send: say, context: { label: `Scene ${at.n}`, onClear: () => setOn(null) } } : { placeholder: 'Ask for a change, or pick a scene' };
  const whole = c.wholeBoard; const sheets = (c.sheets || []).filter((x) => x.url !== whole?.url);
  if (c.missing && !scenes.length) return <Frame chat={chat}>{sheets.length > 0 && <Look c={c} large />}<Missing reason={c.missing} /></Frame>;
  return (
    <Frame chat={chat} summary={at ? `Scene ${at.n}` : `${plural(scenes.length, 'scene')}${c.seconds ? `, ${Math.round(c.seconds)} seconds` : ''}`}
      actions={at ? <><Button icon={Maximize2} onClick={() => setOpen(at.id)}>Open</Button><Button icon={at.locked ? LockOpen : Lock} title={at.locked ? undefined : 'Nobody changes a locked scene'} onClick={() => lock(at)}>{at.locked ? 'Unlock' : 'Lock'}</Button>{!at.locked && !no && <Button icon={RefreshCw} disabled={live} onClick={() => redraw(at)}>Redraw</Button>}</>
        : waiting.length > 0 && !live && <Button onClick={() => fix(waiting)}>{waiting.length === 1 ? 'Fix 1 comment' : `Fix ${waiting.length} comments`}</Button>}>
      {whole && <button type="button" className={s.whole} aria-label="Open the storyboard in full" onClick={() => openFile({ url: whole.url, name: 'Storyboard' })}><Pic src={whole.url} alt={`The storyboard with all ${scenes.length} scenes`} /></button>}
      <ul className={`${s.grid} ${whole ? s.names : ''}`} ref={grid} aria-label="Scenes. Arrow keys move, Enter shows a scene in full.">
        {scenes.slice(0, many).map((x, i) => { const [, word] = LOOK[x.state] || LOOK.ready; const n = (x.comments || []).filter(isOpen).length; const busyNow = x.state === 'redrawing';
          const [Icon, tone, says] = x.lockBroken ? [TriangleAlert, s.amber, 'Changed although it was locked'] : n ? [MessageSquare, s.blue, plural(n, 'open comment')] : x.locked ? [Lock, s.green, 'Locked'] : [];
          return (
            <li key={x.id} className={`${s.card} ${on === x.id ? s.on : tip?.scene === x.id ? s.warn : ''}`}>
              <button type="button" data-scene aria-pressed={on === x.id} aria-label={`Scene ${x.n}, ${x.title || 'no title'}, ${says || word}`} title={x.title || undefined} tabIndex={on ? (on === x.id ? 0 : -1) : i === 0 ? 0 : -1} onClick={() => setOn(on === x.id ? null : x.id)} onDoubleClick={() => setOpen(x.id)} onKeyDown={(e) => keys(e, i)}>
                {!whole && <span className={s.pic}>{x.image ? <Pic src={x.image.thumb} /> : <span className={s.nopic}><ImageOff size={20} strokeWidth={1.75} aria-hidden /></span>}{busyNow && <em>Redrawing</em>}</span>}
                <span className={s.meta}><b>{x.n}</b>{whole && <span>{x.title}</span>}{whole && busyNow && <em>Redrawing</em>}{Icon && <Icon size={15} strokeWidth={2} className={tone} aria-hidden />}</span>
              </button>
            </li>); })}
      </ul>
      {scenes.length > many && <div className={s.more}><Button onClick={() => setMany(many + PAGE)}>Show {Math.min(PAGE, scenes.length - many)} more scenes</Button></div>}
      {sheets.length > 0 && <Look c={{ ...c, sheets }} />}
      {big && <Viewer x={big} whole={whole} scenes={scenes} no={no} live={live} go={setOpen} onLock={lock} onRedraw={redraw} onClose={() => { setOpen(null); setOn(big.id); }} fix={fix} />}
    </Frame>
  );
}

function Pic({ src, alt = '', ...p }) {
  const [bad, setBad] = useState(false); useEffect(() => setBad(false), [src]);
  return bad ? <span className={s.nopic}><ImageOff size={20} strokeWidth={1.75} aria-hidden />This picture did not load</span> : <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setBad(true)} {...p} />;
}

function Look({ c, large }) {
  return (
    <section className={s.look}>
      <div className={s.lookHead}><h3>The look</h3>{c.look?.file && <Button size="sm" kind="ghost" onClick={() => openFile({ url: c.look.file, name: 'Why it looks like this', sub: 'The look' })}>Read why</Button>}</div>
      {c.sheets?.length > 0 && <div className={large ? s.sheetsBig : s.sheets}>{c.sheets.map((x) => <button key={x.url} type="button" onClick={() => openFile({ url: x.url, name: x.name })}><Pic src={large ? x.url : x.thumb} /><span>{x.name}</span></button>)}</div>}
    </section>
  );
}

/** One scene in full, with its words and comments. Left and right move through the scenes. */
function Viewer({ x, whole, scenes, no, live, go, onLock, onRedraw, onClose, fix }) {
  const { base, act, busy } = useStepCtx(); const [text, setText] = useState(''); const i = scenes.indexOf(x);
  useEffect(() => { setText(''); }, [x.id]);
  useEffect(() => {
    const k = (e) => { if (e.target.closest?.('textarea, input, [role="menu"]')) return; const to = e.key === 'ArrowRight' ? scenes[i + 1] : e.key === 'ArrowLeft' ? scenes[i - 1] : null; if (to) { e.preventDefault(); go(to.id); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [i, scenes, go]);
  const add = async (now) => { const r = await act('comment', () => call('POST', `${base}/comments`, { on: 'scene', scene: x.id, text: text.trim() }), now ? undefined : 'Comment saved'); if (r) { setText(''); if (now) fix([r.comment]); } };
  const open = (x.comments || []).filter(isOpen);
  return (
    <Dialog width={940} title={`Scene ${x.n}${x.title ? `: ${x.title}` : ''}`} onClose={onClose}
      footerStart={<span className={s.nav}><IconButton icon={ChevronLeft} label="Scene before" disabled={i === 0} onClick={() => go(scenes[i - 1].id)} /><span>{i + 1} of {scenes.length}</span><IconButton icon={ChevronRight} label="Next scene" disabled={i === scenes.length - 1} onClick={() => go(scenes[i + 1].id)} /></span>}
      footer={<><Button icon={x.locked ? LockOpen : Lock} onClick={() => onLock(x)}>{x.locked ? 'Unlock' : 'Lock'}</Button>{!no && <Button icon={RefreshCw} disabled={live || x.locked} title={x.locked ? 'Unlock it first' : undefined} onClick={() => onRedraw(x)}>Redraw</Button>}</>}>
      <div className={s.viewer}>
        <div className={s.full}>{x.image ? <Pic src={x.image.url} alt={`Scene ${x.n}, ${x.title || ''}`} /> : whole ? <button type="button" aria-label="Open the storyboard in full" onClick={() => openFile({ url: whole.url, name: 'Storyboard' })}><Pic src={whole.url} alt="The storyboard with all scenes" /></button> : <span className={s.nopic}><ImageOff size={20} aria-hidden />No picture yet</span>}</div>
        <div className={s.info}>
          <p className={s.when}>{x.start != null ? `${x.start.toFixed(1)} to ${x.end?.toFixed(1)} seconds` : ''}</p>
          {x.voice && <section><h3>Spoken</h3><p>{x.voice}</p></section>}
          {x.what && <section><h3>What happens</h3><p>{x.what}</p></section>}
          <section><h3>Comments</h3><Comments list={x.comments || []} />
            <Textarea label={`Comment on scene ${x.n}`} rows={2} grow placeholder="What should change here?" value={text} onChange={setText} />
            <div className={s.send}><Button disabled={!text.trim()} busy={busy === 'comment'} onClick={() => add(false)}>Save comment</Button>{!no && !x.locked && !live && <Button kind="primary" disabled={!text.trim() && !open.length} onClick={() => (text.trim() ? add(true) : fix(open))}>Send to the agent</Button>}</div>
            {no && <p className={s.hint}>{no}</p>}{x.locked && <p className={s.hint}>This scene is locked. Unlock it to have it redrawn.</p>}
          </section>
        </div>
      </div>
    </Dialog>
  );
}
