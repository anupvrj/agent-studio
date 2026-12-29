'use client';
import React, { useEffect } from 'react';
import { Check, Download, Maximize2, Minimize2, X } from 'lucide-react';
import { Button, IconButton, Skeleton, VersionMenu } from '@/components/kit';
import { useProject } from '@/components/ProjectShell';
import { working } from './Banners';
import { ResultRow, Rows } from './Rows';
import { useRoom } from './Room';
import { BY, DOING, call, cap, eta, useNow, useStepCtx, when } from './use';
import s from './StepFrame.module.css';

/**
 * An opened result: its name, version and buttons on top, the work, and a bar at the bottom when there is something to press.
 * <Frame summary="8 lines" actions={…} download={{ href }} chat={{ placeholder, send, context, card }}>…</Frame>. `chat` says what the next message is about.
 */
export function Frame({ summary, actions, download, chat = {}, children }) {
  const { data, run, base, busy, change, openCompare } = useStepCtx(); const { say, close, wide, setWide } = useRoom();
  useEffect(() => { say(chat); }); useEffect(() => () => say(null), [say]); // eslint-disable-line react-hooks/exhaustive-deps
  const live = working(run); const v = data.versions; const mine = (run?.stages || []).filter((x) => data.stages?.some((y) => y.id === x.id));
  const restore = (n) => { if (n === v.current) return; change({ title: `Use version ${n}?`, impact: { action: 'version', stage: v.stageId }, hand: true, confirmLabel: `Use version ${n}`, send: () => call('POST', `${base}/restore`, { stage: v.stageId, version: n }), done: `Version ${n} is in use` }); };
  const canCompare = mine.some((x) => (x.vers?.count || 0) > 1 || Object.values(x.vers?.items || {}).some((i) => i.count > 1));
  return (
    <div className={s.frame}>
      <header className={s.title}>
        <h2>{data.name}</h2>
        {v?.list.length > 1 && <VersionMenu versions={v.list.map((x) => ({ v: x.v, note: BY[x.by], at: when(x.at) }))} value={v.current} onChange={restore} disabled={live || !!busy} />}
        <span className={s.tools}>{download && <IconButton icon={Download} label="Download" href={download} download />}<span className={s.expand}><IconButton icon={wide ? Minimize2 : Maximize2} label={wide ? 'Show the chat again' : 'Use the whole width'} aria-pressed={wide} onClick={() => setWide(!wide)} /></span><IconButton icon={X} label={`Close ${data.name}`} onClick={close} /></span>
      </header>
      <div className={s.scroll}>{children}</div>
      <footer className={s.foot}><p>{summary}</p><div>{canCompare && <Button className={s.compare} onClick={openCompare}>Compare versions</Button>}{actions}</div></footer>
    </div>
  );
}

/** A step without its result yet: what is going on, in a line. What the agents say is in the chat. */
export function Missing({ reason, children }) {
  const { data, run } = useStepCtx(); const { href } = useProject(); const running = data.running || []; const t = useNow(running.length > 0);
  if (running.length) return (
    <div className={s.making}>{running.map((r) => { const e = eta(r, t); return (
      <div key={r.stageId} role="status"><h3>{DOING[r.stageId] || `Working on ${r.name}`}</h3><span className={s.bigMeter} title="An estimate, from how long this step usually takes"><i style={{ width: `${e.percent ?? 4}%` }} /></span><p>{e.text}</p></div>); })}
      {children}<Results />
    </div>);
  return <div className={s.missing}><p>{data.question ? 'It shows here after your answer.' : data.failed?.length ? 'It shows here when the step is done.' : reason || 'Nothing here yet.'}</p>{!run && data.step !== 'brief' && <Button href={href('brief')}>Open the brief</Button>}{children}<Results /></div>;
}

/** What each stage of this step made, for a step whose own view has nothing to show (other workflows, half-done steps). */
export function Results() {
  const { data } = useStepCtx(); const by = new Map((data.files || []).map((f) => [f.stageId, f.files]));
  const rows = (data.stages || []).filter((x) => x.status === 'done' && !x.skipped); if (!rows.length) return null;
  return <div className={s.results}><Rows>{rows.map((x) => <ResultRow key={x.id} icon={Check} name={cap(x.name)} fact="Ready" text={x.short} files={by.get(x.id)} stage={x.id} />)}</Rows></div>;
}

export const FrameSkeleton = () => <div className={s.frame}><div className={s.title}><Skeleton height={26} width={140} /></div><div className={s.scroll}><Skeleton rows={6} /></div></div>;
