'use client';
import React from 'react';
import { Table } from '@/components/kit';
import { ago, moment } from '@/lib/words';
import { due } from './Lesson';
import z from '../zernio/Zernio.module.css';
import s from './Lessons.module.css';

const n = (x) => (x == null ? '–' : x.toLocaleString('en-US')); const sec = (ms) => Math.round(ms / 1000);
/** "9 of 133 s", or only "9 s" when the length is not known. */
const watched = (r) => { const w = r.numbers.averageWatchTime; return w == null ? '–' : `${sec(w)}${r.seconds ? ` of ${Math.round(r.seconds)}` : ''} s`; };

/** How many left in 3 seconds, as a number and a bar. The black line is the usual reel. */
function Skip({ r, usual }) {
  const v = r.numbers.skipRate; if (v == null) return <span>–</span>;
  return <span className={s.skip}><b>{Math.round(v)}%</b><span className={`${s.bar} ${s[r.tone] || ''}`} aria-hidden><i style={{ width: `${Math.min(100, v)}%` }} />{usual != null && <u style={{ left: `${usual}%` }} />}</span></span>;
}

/** The posts as rows, to compare their numbers. A row opens the same details as a card. */
export default function List({ rows, usual: u, channel, states, onOpen }) {
  const num = (key, label) => ({ key, label, width: 78, render: (r) => <span className={z.num}>{n(r.numbers[key])}</span> });
  const columns = [
    { key: 'title', label: 'Post', render: (r) => <span className={z.post}>{r.title}</span> }, ...(channel ? [{ key: 'channel', label: 'Channel', width: 100 }] : []),
    { key: 'at', label: 'Posted', width: 104, render: (r) => <span className={z.num} title={moment(r.at)}>{ago(r.at)}</span> }, num('views', 'Views'),
    { key: 'skip', label: 'Skipped in 3 s', width: 152, render: (r) => (r.lesson === 'waiting' ? <span className={`${z.num} ${s.quiet}`}>{due(r)}</span> : <Skip r={r} usual={u?.skip} />) },
    { key: 'watch', label: 'Watched', width: 108, render: (r) => <span className={z.num}>{watched(r)}</span> }, num('shares', 'Shares'), num('saves', 'Saves'),
    { key: 'lesson', label: 'Lesson', width: 96, render: (r) => (states[r.lesson] ? <span className={`${s.pill} ${s[states[r.lesson][0]]}`}>{states[r.lesson][1]}</span> : <span>–</span>) },
    { key: 'open', label: 'Open the post', hideLabel: true, width: 84, align: 'right', render: (r) => r.url && <a className={s.link} href={r.url} target="_blank" rel="noreferrer" aria-label={`Open "${r.title}" on ${r.channel}`}>Open</a> },
  ];
  return <div className={s.posts}><Table label="Your posts" rows={rows} columns={columns} onRow={(r) => onOpen(r.id)} rowLabel={(r) => (r.key ? `What "${r.title}" taught` : `Numbers of ${r.title}`)} /></div>;
}
