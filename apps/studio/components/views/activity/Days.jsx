'use client';
import React, { useMemo, useState } from 'react';
import s from './Days.module.css';

const PARTS = [['done', 'Finished'], ['failed', 'Failed'], ['other', 'Working or stopped']];
/** Projects started per day in the last 14 days, by how they ended. Every number is also in the hidden table. */
export default function Days({ runs }) {
  const [at, setAt] = useState(null);
  const days = useMemo(() => [...Array(14)].map((_, i) => {
    const d = new Date(); const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 13 + i); const end = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 12 + i);
    const l = runs.filter((r) => { const t = Date.parse(r.createdAt); return t >= start && t < end; }); const done = l.filter((r) => r.status === 'done').length; const failed = l.filter((r) => ['failed', 'interrupted'].includes(r.status)).length;
    return { label: start.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), done, failed, other: l.length - done - failed, all: l.length };
  }), [runs]);
  const max = Math.max(1, ...days.map((d) => d.all)); const on = days[at];
  return (
    <figure className={s.box}>
      <figcaption><b>Projects per day</b><span>Last 14 days</span></figcaption>
      <div className={s.plot} aria-hidden onPointerLeave={() => setAt(null)}>
        {days.map((d, i) => <div key={d.label} className={`${s.col} ${at === i ? s.on : ''}`} onPointerEnter={() => setAt(i)}><i style={{ height: `${(d.all / max) * 100}%` }}>{[...PARTS].reverse().map(([k]) => d[k] > 0 && <u key={k} className={s[k]} style={{ flex: d[k] }} />)}</i></div>)}
        {on && <div className={s.tip} style={{ left: `clamp(70px, ${((at + 0.5) / 14) * 100}%, calc(100% - 70px))` }}><b>{on.label}</b>{on.all ? PARTS.map(([k, name]) => on[k] > 0 && <span key={k}><u className={s[k]} />{on[k]} {name.toLowerCase()}</span>) : <span>No projects</span>}</div>}
      </div>
      <div className={s.axis} aria-hidden><span>{days[0].label}</span><span>Today</span></div>
      <div className={s.legend} aria-hidden>{PARTS.map(([k, name]) => <span key={k}><u className={s[k]} />{name}</span>)}</div>
      <table className="sr-only"><caption>Projects per day</caption><thead><tr><th>Day</th>{PARTS.map(([k, n]) => <th key={k}>{n}</th>)}</tr></thead><tbody>{days.map((d) => <tr key={d.label}><th>{d.label}</th>{PARTS.map(([k]) => <td key={k}>{d[k]}</td>)}</tr>)}</tbody></table>
    </figure>
  );
}
