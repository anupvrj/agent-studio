'use client';
import React, { useState } from 'react';
import { Button, useToast } from '@/components/kit';
import { api } from '@/lib/api';
import s from './Lessons.module.css';

const sec = (ms) => Math.round(ms / 1000); const n = (x) => (x == null ? '–' : Math.round(x).toLocaleString('en-US'));
/** When the numbers of a new reel are worth reading. */
export const due = (r) => { const d = Math.ceil((Date.parse(r.due) - Date.now()) / 86400000); return d > 1 ? `Numbers in ${d} days` : d === 1 ? 'Numbers in 1 day' : 'Numbers soon'; };

const HOW = { better: 'Better than expected', same: 'As expected', worse: 'More people left than expected' };

/** What one reel taught: its first seconds, three numbers beside the usual, what worked, what held it back, and the next thing to do. */
export default function Lesson({ r, usual: u, reload }) {
  const toast = useToast(); const [busy, setBusy] = useState(''); const m = r.numbers; const x = r.result; const e = r.expected;
  const judge = async (verdict) => { setBusy(verdict || 'undo'); try { await api.post(`/api/lessons/reels/${encodeURIComponent(r.key)}`, { verdict }); await reload(); } catch (err) { toast(err.message, 'error'); } finally { setBusy(''); } };
  const [gone, setGone] = useState([]); const frames = (r.frames || []).filter((f) => !gone.includes(f));
  const boxes = r.lesson && r.lesson !== 'waiting' && u && [!x && ['Skipped', `${Math.round(m.skipRate)}%`, `${Math.round(u.skip)}%`, r.tone === 'worse' ? s.amber : r.tone === 'better' ? s.green : ''], x && ['Views', n(m.views), n(u.views)], ['Watched', m.averageWatchTime == null ? '–' : `${sec(m.averageWatchTime)} s`, u.watch == null ? '–' : `${sec(u.watch)} s`], ['Shares', n(m.shares), n(u.shares), m.shares >= 5 && m.shares > 2 * u.shares ? s.green : '']].filter(Boolean);
  return (
    <div className={s.lesson}>
      {frames.length > 0 && <section><h3>First 3 seconds</h3><div className={s.frames}>{frames.map((f) => <img key={f} src={f} alt="" onError={() => setGone((g) => [...g, f])} />)}</div></section>}
      {r.lesson === 'waiting' && <p className={s.big}>{due(r)}</p>}
      {(r.lesson === 'waiting' || !r.lesson) && e && <p>Expected: {e.low} to {e.high}% will leave in 3 seconds. Your usual is {e.usual}%.</p>}
      {!r.lesson && <p>Instagram did not send the skip rate of this reel yet.</p>}
      {x && <section className={`${s.result} ${s[`r_${x.how}`]}`}><h3>{HOW[x.how]}</h3><dl><div><dt>Expected to skip</dt><dd>{x.low} to {x.high}%</dd></div><div><dt>Really skipped</dt><dd>{Math.round(x.skip)}%</dd></div><div><dt>Your usual</dt><dd>{x.usual}%</dd></div></dl></section>}
      {boxes && <dl className={s.boxes}>{boxes.map(([k, v, usual, tone]) => <div key={k}><dt>{k}</dt><dd className={tone}>{v}</dd><dd className={s.usual}>Usual {usual}</dd></div>)}</dl>}
      {r.worked && r.lesson !== 'no' && (
        <>
          {x?.why ? <section><h4>Why</h4><p>{x.why}</p></section> : <><section><h4>Worked</h4><p>{r.worked}</p></section><section><h4>Held it back</h4><p>{r.held}</p></section></>}
          <section className={s.next}><h4>{x?.stronger ? 'Lesson now stronger' : 'Next time'}</h4><p>{x?.stronger || r.next}</p></section>
        </>)}
      {r.lesson === 'ready' && <div className={s.buttons}><Button kind="primary" busy={busy === 'keep'} disabled={!!busy} onClick={() => judge('keep')}>Keep this lesson</Button><Button busy={busy === 'no'} disabled={!!busy} onClick={() => judge('no')}>Not right</Button></div>}
      {['kept', 'no'].includes(r.lesson) && <div className={s.said} role="status"><span>{r.lesson === 'kept' ? 'You kept this lesson.' : 'This reel does not count for your lessons.'}</span><Button size="sm" busy={!!busy} onClick={() => judge(null)}>Undo</Button></div>}
    </div>
  );
}
