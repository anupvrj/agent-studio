'use client';
import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, CircleAlert, CircleCheck, Download, ExternalLink, Maximize, MessageSquarePlus, Pause, Play, TriangleAlert, Volume2, VolumeX } from 'lucide-react';
import { Button, IconButton, Status, Textarea } from '@/components/kit';
import { useProject } from '@/components/ProjectShell';
import { Comments, isOpen, sceneNo, useFix } from './Comments';
import { Frame, Missing } from './StepFrame';
import { working } from './Banners';
import { call, cap, clock, openHyperframes, plural, useStepCtx } from './use';
import s from './Video.module.css';

export default function Video() {
  const { data, base, act, busy, change, run, toast } = useStepCtx(); const c = data.content; const live = working(run); const fix = useFix();
  const v = useRef(null); const box = useRef(null); const note = useRef(null);
  const [playing, setPlaying] = useState(false); const [t, setT] = useState(0); const [len, setLen] = useState(0); const [mute, setMute] = useState(false); const [bad, setBad] = useState(false); const [active, setActive] = useState(null);
  const [draft, setDraft] = useState(null); const [text, setText] = useState(''); const [hf, setHf] = useState({}); const file = c.file;
  useEffect(() => { setBad(false); setLen(0); }, [file?.url]);
  useEffect(() => { if (!playing) return undefined; let f = 0; const tick = () => { if (v.current) setT(v.current.currentTime); f = requestAnimationFrame(tick); }; f = requestAnimationFrame(tick); return () => cancelAnimationFrame(f); }, [playing]);
  const total = len || c.duration || 0; const comments = [...(c.comments || [])].sort((a, b) => (a.t ?? -1) - (b.t ?? -1)); const open = comments.filter(isOpen); const scenes = c.scenes || [];
  const seek = (x) => { const n = Math.max(0, Math.min(total, x)); if (v.current) v.current.currentTime = n; setT(n); };
  const toggle = () => { const el = v.current; if (!el) return; if (el.paused) { setDraft(null); setActive(null); el.play().catch(() => toast('The browser could not play this video. Download it to watch it.', 'error')); } else el.pause(); };
  const start = (d) => { v.current?.pause(); setActive(null); setDraft({ t: v.current?.currentTime || 0, ...d }); setTimeout(() => note.current?.focus(), 0); };
  const click = (e) => { if (bad) return; const r = box.current.getBoundingClientRect(); start({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }); };
  const save = async (now) => {
    const r = await act('comment', () => call('POST', `${base}/comments`, { on: 'video', t: draft.t, x: draft.x, y: draft.y, text: text.trim() }), now ? undefined : 'Comment saved');
    if (!r) return; setDraft(null); setText(''); if (now) fix([r.comment]);
  };
  const go = (k) => { setDraft(null); setActive(k.id); if (k.t != null) { v.current?.pause(); seek(k.t); } };
  const keys = (e) => { if (e.target.closest('textarea, input, button')) return; const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); seek(t + d); } if (e.key === ' ' || e.key === 'k') { e.preventDefault(); toggle(); } };
  const hyper = async () => { setHf({ busy: true }); try { const w = await openHyperframes(run.id, (link) => setHf({ link })); if (w) toast(w, 'error'); } catch (e) { toast(e.message, 'error'); } finally { setHf((x) => ({ ...x, busy: false })); } };
  const actions = <>
    {c.editor?.ready && <span className={s.hf}>{hf.link && <a href={hf.link.url} target={hf.link.name} rel="opener">Open the tab</a>}<Button icon={ExternalLink} busy={hf.busy} onClick={hyper}>Open the editor</Button></span>}
  </>;
  // A picked comment is what the next message is about: its words are added to it, and it goes to the agent.
  const about = comments.find((k) => k.id === active && isOpen(k)) || null;
  const say = async (text) => { if (live) throw new Error('The agents are working. Send it when they are done.'); const r = await act('comment', () => call('PATCH', `${base}/comments/${encodeURIComponent(about.id)}`, { text: `${about.text}\n${text}` })); if (!r) throw new Error('Not sent. Your words are still in the box.'); if (!await fix([r.comment || { ...about, text: `${about.text}\n${text}` }])) toast('Added to the comment. It is not sent yet.'); };
  const chat = about ? { placeholder: 'Say more about this comment', send: say, context: { label: about.t == null ? 'Comment' : `Comment at ${clock(about.t)}`, onClear: () => setActive(null) } } : { placeholder: 'Ask for a change, or click the video' };
  const now = scenes.findIndex((x, i) => t >= (x.start || 0) && t < (scenes[i + 1]?.start ?? Infinity)); const wide = c.width && c.height && c.width > c.height;
  const hit = [...new Set(comments.filter((k) => k.status === 'fixing' && k.scene).map((k) => sceneNo(k.scene)))].sort((a, b) => a - b);
  const building = (c.building || []).map((x) => ({ ...x, scenes: x.scenes?.length ? x.scenes : hit })).map((b) => <p key={b.stageId} className={s.building}><Status tone="work">{b.scenes?.length ? `${b.scenes.length === 1 ? 'Scene' : 'Scenes'} ${b.scenes.join(', ')} ${b.scenes.length === 1 ? 'is' : 'are'} being made again` : 'A new version is being made'}</Status></p>);
  const list = <Checks c={c} live={live} />;
  if (!file) return <Frame chat={chat} actions={actions} summary={c.editor?.ready ? 'Built, the video file is not made yet' : ''}><Missing reason={c.missing}><div className={s.lone}>{list}</div></Missing></Frame>;
  return (
    <Frame chat={chat} actions={actions} download={file.download} summary={[total ? `${Math.round(total)} seconds` : '', c.width ? `${c.width} x ${c.height}` : '', file.draft ? 'draft' : ''].filter(Boolean).join(', ')}>
      <div className={`${s.cols} ${wide ? s.wide : ''}`}>
        <div className={s.player} style={{ '--shape': c.width && c.height ? c.width / c.height : 0.5625 }} onKeyDown={keys}>
          <div className={s.screen} ref={box} style={{ aspectRatio: c.width && c.height ? `${c.width} / ${c.height}` : '9 / 16' }}>
            {bad ? <div className={s.broken}><CircleAlert size={22} aria-hidden /><b>The browser can not show this video</b><span>Download it to watch it.</span></div>
              : <video ref={v} src={file.url} poster={c.poster?.thumb?.replace('w=360', 'w=720') || undefined} preload="metadata" playsInline muted={mute} tabIndex={0} aria-label="The video. Space plays, the arrow keys move one second." onClick={click} onPlay={() => setPlaying(true)} onPause={() => { setPlaying(false); setT(v.current?.currentTime || 0); }} onLoadedMetadata={(e) => setLen(e.currentTarget.duration)} onSeeked={(e) => setT(e.currentTarget.currentTime)} onError={() => setBad(true)} />}
            {comments.map((k, i) => (k.x != null && (active === k.id || (k.t != null && Math.abs(k.t - t) < 0.8 && !['resolved', 'fixed'].includes(k.status))) ? <button key={k.id} type="button" className={s.pin} style={{ left: `${k.x * 100}%`, top: `${k.y * 100}%` }} title={k.text} aria-label={`Comment ${i + 1}: ${k.text}`} onClick={() => go(k)}>{i + 1}</button> : null))}
            {draft?.x != null && <span className={`${s.pin} ${s.fresh}`} style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%` }} aria-hidden>{comments.length + 1}</span>}
          </div>
          <div className={s.bar}>
            <IconButton size="sm" icon={playing ? Pause : Play} label={playing ? 'Pause' : 'Play'} onClick={toggle} />
            <div className={s.segs} style={{ gap: scenes.length > 14 ? 2 : 3 }}>
              {(scenes.length ? scenes : [{ id: 'all', start: 0, end: total }]).map((x, i) => { const a = x.start || 0; const b = scenes[i + 1]?.start ?? (x.end || total); const d = Math.max(0.05, b - a); return <span key={x.id} style={{ flexGrow: d }}><i style={{ width: `${Math.max(0, Math.min(1, (t - a) / d)) * 100}%` }} /></span>; })}
              <input type="range" min={0} max={total || 1} step={0.1} value={t} aria-label="Place in the video" aria-valuetext={`${clock(t)} of ${clock(total)}${now >= 0 ? `, scene ${scenes[now].n}` : ''}`} onChange={(e) => seek(Number(e.target.value))} />
            </div>
            <span className={s.clock}>{clock(t)} of {clock(total)}</span>
          </div>
          <div className={s.tools}><Button size="sm" kind="ghost" icon={MessageSquarePlus} onClick={() => start({})}>Comment at {clock(t)}</Button><span><IconButton size="sm" icon={mute ? VolumeX : Volume2} label={mute ? 'Sound on' : 'Sound off'} onClick={() => setMute(!mute)} /><IconButton size="sm" icon={Maximize} label="Full screen" onClick={() => v.current?.requestFullscreen?.()} /></span></div>
          {c.outOfDate && !data.stale?.length && !c.building?.length && <p className={s.old}>From before your last changes</p>}
        </div>
        <div className={s.right}>
          {draft && (
            <section className={s.write}>
              <h3>New comment at {clock(draft.t)}{draft.x == null ? '' : ', at the pin'}</h3>
              <Textarea ref={note} label="Your comment" rows={2} grow placeholder="What should change here?" value={text} onChange={setText} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); setDraft(null); } if (e.key === 'Enter' && !e.shiftKey && text.trim()) { e.preventDefault(); save(false); } }} />
              <div className={s.buttons}><Button kind="primary" disabled={!text.trim()} busy={busy === 'comment'} onClick={() => save(false)}>Save comment</Button>{!live && <Button disabled={!text.trim() || !!busy} onClick={() => save(true)}>Save and fix now</Button>}<Button kind="ghost" onClick={() => setDraft(null)}>Cancel</Button></div>
            </section>)}
          <section><div className={s.head}><h3>Comments</h3>{open.length > 0 && !live && <Button size="sm" onClick={() => fix(open)}>{open.length === 1 ? 'Fix this comment' : `Fix these ${open.length} comments`}</Button>}</div><Comments list={comments} onSeek={go} active={active} empty="Click the video where something should change." /></section>
          {list}
          {building}
        </div>
      </div>
    </Frame>
  );
}

/** What the checking step found, in one row. Opened, it lists the checks; what it wrote about each one is on the Details page. */
function Checks({ c, live }) {
  const { data, base, change, run } = useStepCtx(); const { href } = useProject(); const [open, setOpen] = useState(false); const id = useId(); const k = c.checks; if (!k?.list?.length) return null;
  const old = data.stages.find((x) => x.id === k.stageId)?.stale; const wrong = k.list.filter((x) => !x.ok);
  const send = (x) => change({ title: `Fix "${x.name}"?`, sub: x.short || undefined, impact: { action: 'stage', stage: x.owner }, always: true, confirmLabel: 'Fix it', send: () => call('POST', `${base}/retry`, { stage: x.owner, note: `The check "${x.name}" failed: ${x.found || ''} ${x.fix ? `Fix: ${x.fix}` : ''} Change only this.` }), done: 'Sent. It is being fixed.' });
  const fixable = (x) => { const o = run?.stages?.find((y) => y.id === x.owner); return !x.ok && !live && o && o.kind !== 'tool' && o.status === 'done'; };
  return (
    <section className={s.checkBox}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>{wrong.length ? <TriangleAlert size={18} strokeWidth={1.75} className={s.warn} aria-hidden /> : <CircleCheck size={18} strokeWidth={1.75} className={s.fine} aria-hidden />}<b>{old ? 'Checked before your last change' : wrong.length ? `${wrong.length} of ${plural(k.list.length, 'check')} ${wrong.length === 1 ? 'needs' : 'need'} a look` : 'All checks passed'}</b><ChevronDown size={16} strokeWidth={1.75} className={open ? s.up : ''} aria-hidden /></button>
      {open && <div id={id}><ul className={s.checks}>{[...wrong, ...k.list.filter((x) => x.ok)].map((x) => <li key={x.id}>{x.ok ? <Check size={15} strokeWidth={2.25} className={s.fine} aria-label="Fine" /> : <TriangleAlert size={15} strokeWidth={2} className={s.warn} aria-label="Needs a look" />}<div>{cap(x.name)}{!x.ok && x.short && <p>{x.short}</p>}</div>{fixable(x) && <Button size="sm" onClick={() => send(x)}>Fix it</Button>}</li>)}</ul><Button size="sm" kind="ghost" href={`${href('details')}?stage=${encodeURIComponent(k.stageId)}`}>Technical details</Button></div>}
    </section>
  );
}
