'use client';
import React, { useState } from 'react';
import { Eye } from 'lucide-react';
import { IconButton } from '@/components/kit';
import { ago, moment } from '@/lib/words';
import { Mark } from '../zernio/Channel';
import { due } from './Lesson';
import s from './Lessons.module.css';

const n = (x) => (x == null ? '–' : x.toLocaleString('en-US'));

/** One post in the grid: its picture, its name, three numbers, and the eye that opens the details at the right. */
export default function Card({ r, state, onOpen }) {
  const [bad, setBad] = useState([]); const pic = [r.cover, r.still, r.frames?.[0]].find((x) => x && !bad.includes(x)); const m = r.numbers;
  const third = r.key ? ['Skipped', m.skipRate == null ? '–' : `${Math.round(m.skipRate)}%`, r.tone] : ['Likes', n(m.likes)];
  return (
    <li className={s.card}>
      <button type="button" className={s.pic} onClick={onOpen} tabIndex={-1} aria-hidden>
        {pic ? <img key={pic} src={pic} alt="" loading="lazy" onError={() => setBad((b) => [...b, pic])} /> : <span className={s.noPic}><span>{r.title}</span></span>}
        <span className={s.on}><Mark platform={r.platform} name={r.channel} /></span>
      </button>
      <div className={s.name}><b title={r.title}>{r.title}</b><IconButton size="sm" icon={Eye} label={`Details of ${r.title}`} onClick={onOpen} /></div>
      <p className={s.when}><span title={moment(r.at)}>{ago(r.at)}</span>{state && <span className={`${s.pill} ${s[state[0]]}`} title={r.lesson === 'waiting' ? due(r) : undefined}>{r.lesson === 'ready' ? 'Lesson ready' : r.lesson === 'kept' ? 'Lesson kept' : state[1]}</span>}</p>
      <dl className={s.stats}>{[['Views', n(m.views)], third, ['Shares', n(m.shares)]].map(([k, v, tone]) => <div key={k}><dt>{k}</dt><dd className={tone === 'worse' ? s.amber : tone === 'better' ? s.green : undefined}>{v}</dd></div>)}</dl>
    </li>
  );
}
