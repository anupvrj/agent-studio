'use client';
import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FileText, Pause, Play, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { qs } from '@/lib/api';
import { PROJECT_STEPS, stepOfStages } from '@/lib/project';
import { Button, Confirm, IconButton, Input, useApi } from '@/components/kit';
import { openFile } from '@/components/FileViewer';
import { useProject } from '@/components/ProjectShell';
import Answer from './Answer';
import { working } from './Banners';
import { Wave } from './Wave';
import { call, cap, useStepCtx } from './use';
import s from './Card.module.css';

const STEP = Object.fromEntries(PROJECT_STEPS);
/** What a typed message can answer. The rest has only buttons. */
export const TYPED = ['approval', 'question', 'wait'];

const hour = (t) => new Date(t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
/** What a project on hold does next, in one line. */
const holdText = (item, online) => (!item.auto ? null : item.offline || !online ? 'It goes on by itself when the internet is back.' : item.next ? `It goes on by itself at about ${hour(item.next)}.` : 'It goes on by itself.');

/** False while this computer has no network at all. */
function useOnline() {
  const [on, set] = useState(true);
  useEffect(() => { const f = () => set(navigator.onLine !== false); f(); window.addEventListener('online', f); window.addEventListener('offline', f); return () => { window.removeEventListener('online', f); window.removeEventListener('offline', f); }; }, []);
  return on;
}

/**
 * Everything of the project that waits for its owner, and which one is on the card: the one of the step on screen first, else the oldest.
 * The server makes the list (content.js, waits), so every step shows the same. `extra` is one more from the page itself (Deliver: save).
 * An approval counts only for the item it was pressed on: it carries that item's stage and seal.
 */
export function useCard(extra, on) {
  const { data, run, base, act, step } = useStepCtx(); const first = (step !== 'details' && step) || on; const live = working(run); const usage = useApi(live ? '/api/usage/window' : null);
  const [at, go] = useState(null); const [asked, setAsked] = useState(null); const [doubt, setDoubt] = useState(null);
  // A warning from past reels comes before what waits in the same step, and after everything else.
  const main = first || data.waits?.[0]?.step; const tips = (data.tips || []).map((x) => ({ ...x, stepName: STEP[x.step] })); const near = tips.filter((x) => !main || x.step === main);
  const list = [...near, ...(data.waits || []), ...(extra ? [extra] : [])]; const old = (run?.stages || []).filter((x) => x.stale);
  if (old.length && !live) {
    const by = stepOfStages(run.stages); const names = [...new Set(old.map((x) => STEP[by[x.id]] || x.id))]; const l = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
    list.push({ key: 'old', kind: 'old', step: by[old[0].id], stepName: l, title: `${l} ${names.length === 1 ? 'is' : 'are'} out of date` });
  }
  list.push(...tips.filter((x) => !near.includes(x)));
  if (!list.length && live && usage.data?.warnAt && usage.data.usd >= usage.data.warnAt) list.push({ key: 'limit', kind: 'note', title: "Close to your plan's limit", text: 'A step may have to wait until there is room again.' });
  const item = list.find((x) => x.key === at) || list.find((x) => x.step === first) || list[0] || null; const n = list.indexOf(item);
  // Opening another step brings what waits there, unless the card is about that step already.
  const now = useRef(null); now.current = item; useEffect(() => { go(now.current && now.current.step === first ? now.current.key : null); }, [first]);
  const approve = async (x) => { const r = await act('approve', () => call('POST', `${base}/steps/${x.step}/approve`, { stageId: x.stageId, seal: x.seal, confirm: true }), `${x.stepName}: approved`); setAsked(null); if (r) setDoubt(null); return r; };
  /** The one thing to do for what stopped: go on, or try the step again. */
  const again = async (x, sure) => {
    if (x.spends && !sure) { setAsked(x); return {}; } // cut off while it could use credits: asked once more
    const r = await (x.kind === 'continue' ? act('continue', () => call('POST', `${base}/continue`, { confirm: !!sure }), 'It goes on') : act('retry', () => call('POST', `${base}/retry`, { stage: x.stageId, confirm: !!sure }), 'Trying it again')); if (sure) setAsked(null); return r;
  };
  return { list, item, n, again, show: go, move: (by) => { const { key } = list[(n + by + list.length) % list.length]; go(key); return key; },
    // Using credits, or approving a step without a result, is asked once more.
    ok: (x) => (x.spends || x.empty ? setAsked(x) : approve(x)), approve, asked, setAsked, doubt: doubt?.key === item?.key ? doubt : null, setDoubt };
}

const clock = (n) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;
/** Plays a sound in the card, with its picture. */
function Player({ p, name }) {
  const el = useRef(null); const [on, setOn] = useState(false); const [t, setT] = useState(0); const [len, setLen] = useState(p.seconds || 0);
  const seek = (x) => { const v = Math.max(0, Math.min(len, x)); if (el.current) el.current.currentTime = v; setT(v); };
  return (
    <div className={s.player}>
      <audio ref={el} src={p.audio} preload="metadata" onLoadedMetadata={(e) => { if (Number.isFinite(e.currentTarget.duration)) setLen(e.currentTarget.duration); }} onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => setOn(false)} />
      <button type="button" className={s.play} aria-label={on ? 'Pause' : `Play the ${name}`} onClick={() => { const a = el.current; if (a.paused) a.play().catch(() => setOn(false)); else a.pause(); }}>{on ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}</button>
      <div className={s.wave} role="slider" tabIndex={0} aria-label="Place in the sound" aria-valuemin={0} aria-valuemax={Math.round(len)} aria-valuenow={Math.round(t)} aria-valuetext={`${clock(t)} of ${clock(len)}`} onKeyDown={(e) => { const to = { ArrowRight: t + 2, ArrowLeft: t - 2, Home: 0, End: len }[e.key]; if (to !== undefined) { e.preventDefault(); seek(to); } }} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * len); }}>{p.peaks ? <Wave peaks={p.peaks} at={len ? t / len : 0} from={0} to={len ? t / len : 0} height={36} /> : <i style={{ width: `${len ? (t / len) * 100 : 0}%` }} />}</div>
      <span>{clock(t)} of {clock(len)}</span>
    </div>
  );
}

function Preview({ item }) {
  const p = item.preview; if (!p) return null;
  return (
    <>
      {p.lines && <div className={s.lines}>{p.lines.map((l, i) => <p key={i}>{l}</p>)}{p.more > 0 && <span>{`and ${p.more} more line${p.more > 1 ? 's' : ''}`}</span>}</div>}
      {p.pictures?.length > 0 && <div className={`${s.pictures} ${p.pictures.length === 1 ? s.sheet : ''}`} role="group" aria-label={p.count > 1 ? `${p.count} scenes` : 'The scenes'} tabIndex={p.pictures.length > 1 ? 0 : undefined}>{p.pictures.map((u, i) => <img key={u} src={u} alt={p.pictures.length > 1 ? `Scene ${i + 1}` : 'All scenes'} />)}{p.count > p.pictures.length && <span>+{p.count - p.pictures.length}</span>}</div>}
      {p.audio && <Player p={p} name={item.stepName.toLowerCase()} />}
      {(p.video || p.cover) && <div className={s.film}>{p.video && <video controls playsInline preload="metadata" src={p.video} aria-label="The video" />}{p.cover && <img src={p.cover} alt="The cover" />}</div>}
    </>
  );
}

/** One question: a press on an answer sends it, and the box takes any other. Several: choose, then send together. */
function Questions({ q }) {
  const { act, busy, base } = useStepCtx(); const { chat } = useProject(); const [picks, setPicks] = useState({}); const [more, setMore] = useState(false); const list = q.questions; const single = list.length === 1;
  const card = [...(chat?.messages || [])].reverse().find((m) => m.card?.type === 'questions' && !m.card.resolved && (m.card.stageId || null) === q.stageId)?.card;
  const send = (p) => act('answer', () => call('POST', `${base}/answer`, { stageId: q.stageId || undefined, text: list.filter((x) => p[x.id]?.trim()).map((x) => `${x.text.replace(/\?$/, '')}: ${p[x.id].trim()}`).join('\n') }), 'Answer sent');
  // Short answers are buttons in one row, the recommended one dark. Long ones stand under each other and say which is recommended.
  const long = (x) => x.options.length > 3 || x.options.some((o, i) => (x.labels?.[i] || o).length > 26);
  const pick = (id, v) => { const p = { ...picks, [id]: v }; setPicks(p); if (single) send(p); }; const detail = list.map((x) => x.detail).filter(Boolean).join('\n\n');
  return (
    <>
      {!!card?.files?.length && <div className={s.first}><span>Read first</span>{card.files.map((f, i) => <Button key={f.file} size="sm" icon={FileText} title={f.hook || undefined} onClick={() => openFile({ url: `/api/raw?${qs({ run: card.runId, stage: card.stageId, path: f.file })}`, name: f.title || `File ${i + 1}` })}>{f.title || `File ${i + 1}`}</Button>)}</div>}
      {list.map((x) => {
        const other = picks[x.id] && !x.options?.includes(picks[x.id]);
        return (
          <fieldset key={x.id} disabled={!!busy}>
            <legend>{x.text}</legend>
            {x.options?.length > 0 && <div className={`${s.options} ${long(x) ? s.long : ''}`}>{x.options.map((o, i) => <button key={o} type="button" aria-pressed={single ? undefined : picks[x.id] === o} className={single && x.recommended && i === 0 ? s.best : undefined} title={x.labels?.[i] && x.labels[i] !== o ? o : undefined} onClick={() => pick(x.id, o)}><b>{x.labels?.[i] || o}</b>{x.recommended && i === 0 && (!single || long(x)) && <span>Recommended</span>}</button>)}</div>}
            {!single && <Input label={x.options?.length ? 'Your own answer' : x.text} value={other || !x.options?.length ? picks[x.id] || '' : ''} onChange={(v) => setPicks({ ...picks, [x.id]: v })} placeholder={x.options?.length ? 'Or write your own answer' : 'Your answer'} />}
          </fieldset>
        );
      })}
      {detail && <div><button type="button" className={s.link} aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Less' : 'More about this'}</button>{more && <p className={s.detail}>{detail}</p>}</div>}
      {!single && <div className={s.buttons}><Button kind="primary" busy={busy === 'answer'} disabled={!list.every((x) => picks[x.id]?.trim())} onClick={() => send(picks)}>Send answers</Button></div>}
    </>
  );
}

const WAIT = { connect: (n) => `${n} needs a sign-in`, paid: (n) => `${n} would use a paid model`, limit: (n) => `${n} reached your spending limit`, cannot: (n) => `${n} can't run on this model`, approval: (n) => `${n} asks for your OK` };

function Pager({ card, was }) {
  return <div className={s.pager}><IconButton size="sm" icon={ChevronLeft} label="The one before" onClick={() => { was.current = card.move(-1); }} /><span>{card.n + 1} of {card.list.length}</span><IconButton size="sm" icon={ChevronRight} label="The next one" onClick={() => { was.current = card.move(1); }} /></div>;
}
/** A warning from the user's own past reels, with the way to repair it. Nothing stops for it: "Keep it" and it is gone for this project. */
function Tip({ item, off, pager }) {
  const { base, busy, act, change, run, data } = useStepCtx(); const url = `${base}/lessons/${encodeURIComponent(`${item.step}:${item.id}`)}`; const by = data.steps?.[item.step]?.main || data.main;
  const asks = item.id === 'name' && item.try === undefined; const asked = useRef('');
  // A better first line is thought of once, in the background. Without one, the button lets the writer do it.
  useEffect(() => { if (!asks || asked.current === item.key) return; asked.current = item.key; call('POST', `${url}/suggest`, {}, { wait: 90000 }).catch(() => {}); }, [asks, item.key, url]);
  const impact = item.scene ? { action: 'redraw', scene: item.scene } : item.try ? { action: 'line', line: item.line } : item.line ? { action: 'rewrite' } : { action: 'stage', stage: by };
  const fix = () => change({ title: `${item.ok}?`, sub: item.try ? `"${item.try}"` : item.title, impact, hand: !!item.try, canUpdate: !!item.try, confirmLabel: item.ok, send: ({ update }) => call('POST', `${url}/fix`, { update }), done: item.try ? `Line ${item.n} is changed` : item.scene ? `Redrawing scene ${item.n}. The other scenes stay as they are.` : item.line ? `Rewriting line ${item.n}. The other lines stay as they are.` : 'Sent. The script is being made shorter.' });
  return (
    <section className={s.card} aria-label={`From your past reels: ${item.title}`}>
      <div className={s.head}><span>From your past reels</span>{pager}</div>
      <h3>{item.title}</h3>{item.text && <p>{item.text}</p>}
      <div className={s.buttons}><Button kind="primary" disabled={off || working(run)} onClick={fix}>{item.ok}</Button><Button disabled={off} busy={busy === 'tip'} onClick={() => act('tip', () => call('POST', `${url}/keep`, {}))}>Keep it</Button></div>
    </section>
  );
}

/** The one card over the chat box: what waits, a small look at it, and its buttons. `onChange` puts the cursor in the box, for a change to this item. */
export default function TurnCard({ card, onChange }) {
  const { data, run, base, busy, act, change, step } = useStepCtx(); const { href } = useProject(); const online = useOnline(); const { item, list, doubt } = card;
  // When one is answered the next takes its place. Its buttons wait a moment, so a second press never lands on it.
  const [ready, setReady] = useState(true); const was = useRef(item?.key);
  useEffect(() => { if (was.current === item?.key) return undefined; was.current = item?.key; setReady(false); const t = setTimeout(() => setReady(true), 700); return () => clearTimeout(t); }, [item?.key]);
  if (!item) return null;
  const { kind } = item; const stage = run?.stages.find((x) => x.id === item.stageId); const w = kind === 'wait' ? stage?.waiting : null;
  const title = kind === 'wait' ? (WAIT[w?.kind] || ((x) => `${x} waits for you`))(cap(item.name)) : kind === 'retry' ? 'The connection dropped' : kind === 'continue' && !online ? (item.auto ? 'Waiting for internet' : 'The internet is off') : item.title;
  const text = kind === 'wait' ? (w?.kind === 'approval' ? w.reason?.replace(/^Waiting for your OK: /, '') : w?.text || w?.reason) : kind === 'retry' ? `It tries again by itself at ${hour(item.retryAt)} (try ${item.tries} of 3).` : kind === 'approval' && item.preview ? null : kind === 'continue' ? [online || item.auto ? item.text?.split(/(?<=\.)\s/)[0] : 'Nothing is lost. Continue when it is back.', holdText(item, online)].filter(Boolean).join(' ') : item.text;
  if (kind === 'lesson') return <Tip item={item} card={card} off={!ready || !!busy} pager={list.length > 1 && <Pager card={card} was={was} />} />;
  const shown = item.step && item.step === step; const off = !ready || !!busy;
  // The result card over this one has its own Open. Only a result that can not be looked at in either place gets one here.
  const away = kind === 'approval' && !shown && !item.empty && !item.preview && !data.results?.some((r) => r.step === item.step);
  const tone = kind === 'stopped' ? s.bad : ['continue', 'retry', 'old', 'note'].includes(kind) ? s.calm : ''; const what = item.what?.replace(/^the /, '') || item.stepName?.toLowerCase();
  return (
    <section className={`${s.card} ${tone}`} aria-label={`${item.stepName ? `${item.stepName}: ` : ''}${title}`}>
      {((item.stepName && kind !== 'old') || list.length > 1) && <div className={s.head}><span>{kind === 'old' ? '' : item.stepName}</span>
        {list.length > 1 && <Pager card={card} was={was} />}</div>}
      {kind === 'question' ? <Questions key={item.key} q={item.question} /> : <h3>{title}</h3>}
      {text && <p>{text}</p>}
      {kind === 'approval' && !shown && <Preview key={item.key} item={item} />}
      {kind === 'approval' && item.spends && <p className={s.spends}>{item.spends}</p>}
      {kind === 'wait' && stage && <Answer stage={stage} />}
      {doubt && kind === 'approval' ? (
        <div className={s.doubt} role="alert"><p>You wrote: {`"${doubt.text}"`}. Approve it, or change it?</p><div className={s.buttons}><Button kind="primary" busy={doubt.busy} disabled={off} onClick={doubt.send}>Send as a change</Button><Button disabled={off || doubt.busy} busy={busy === 'approve'} onClick={() => card.ok(item)}>Approve as it is</Button></div></div>
      ) : (
        <div className={s.buttons}>
          {kind === 'approval' && <><Button kind="primary" title={item.ok} aria-label={`Approve ${what}`} busy={busy === 'approve'} disabled={off} onClick={() => card.ok(item)}>Approve</Button>{onChange && <Button disabled={off} onClick={onChange}>Ask for a change</Button>}</>}
          {kind === 'open' && <Button kind="primary" disabled={off} href={href(item.step)}>Choose where it goes</Button>}
          {kind === 'save' && <Button kind="primary" busy={item.busy} disabled={off} onClick={item.go}>{item.busy ? 'Saving' : item.ok}</Button>}{['save', 'open'].includes(kind) && onChange && <Button disabled={off} onClick={onChange}>Change something</Button>}
          {kind === 'continue' && <Button kind={item.auto ? undefined : 'primary'} icon={Play} busy={busy === 'continue'} disabled={off || !online} onClick={() => card.again(item)}>{item.auto ? 'Continue now' : `Continue from ${item.stepName}`}</Button>}{kind === 'continue' && item.auto && <Button disabled={off} busy={busy === 'stop'} onClick={() => act('stop', () => call('POST', `${base}/stop`, {}), 'Paused. It waits for you now.')}>Keep it paused</Button>}
          {kind === 'stopped' && <><Button kind="primary" icon={RotateCcw} busy={busy === 'retry'} disabled={off} onClick={() => card.again(item)}>Try again</Button>{item.signedOut && <Button href="/ai-models?tab=connections">Sign in</Button>}{step !== 'details' && <Link className={s.quiet} href={`${href('details')}?stage=${encodeURIComponent(item.stageId)}`}>Technical details</Link>}</>}
          {kind === 'old' && <Button kind="primary" disabled={off} onClick={() => change({ title: 'Update what changed?', sub: 'Only the steps whose input really changed run again.', impact: { action: 'update' }, confirmLabel: 'Update', always: true, send: () => call('POST', `${base}/update`, {}), done: 'Updating' })}>Update</Button>}
          {away && <Link className={s.open} href={href(item.step)} scroll={false} aria-label={`Open ${item.stepName}`}>Open</Link>}
        </div>)}
      {card.asked && ['continue', 'stopped'].includes(card.asked.kind) && <Confirm title="Use credits again?" text={card.asked.spends} confirmLabel="Yes, go on" busy={busy === 'continue' || busy === 'retry'} onConfirm={() => card.again(card.asked, true)} onClose={() => card.setAsked(null)} />}
      {card.asked && !['continue', 'stopped'].includes(card.asked.kind) && <Confirm title={card.asked.empty ? 'There is nothing to look at. Approve anyway?' : cap(card.asked.ok || 'Approve')} text={[card.asked.empty && 'The step ended without a result here.', card.asked.spends].filter(Boolean).join(' ')} confirmLabel={card.asked.spends ? 'Approve and use credits' : 'Approve anyway'} busy={busy === 'approve'} onConfirm={() => card.approve(card.asked)} onClose={() => card.setAsked(null)} />}
    </section>
  );
}
