'use client';
import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { Select } from './Select';
import s from './Steps.module.css';

const NOTE = { done: 'Done', turn: 'Your turn', work: 'Working', bad: 'Stopped', todo: '' };

/**
 * The step track of a project, one short row. <Steps value="script" items={[{ id: 'brief', label: 'Brief', state: 'done', note: 'Approved', href: '…' }]} />
 * state: done | turn (waiting for you) | work | bad | todo. `value` is the step on screen. Use `href`, or onChange(id).
 * The state is a tick or a dot; its words are the tooltip and what a screen reader says.
 */
export function Steps({ items, value, onChange, label = 'Project steps' }) {
  const box = useRef(null);
  useEffect(() => { const b = box.current; const c = b?.querySelector('[aria-current]'); if (b && c) b.scrollLeft = c.offsetLeft - 16; }, [value]);
  return (
    <nav aria-label={label} className={s.steps} ref={box}>
      {items.map((i) => {
        const note = i.note ?? NOTE[i.state] ?? '';
        const p = { className: `${s.step} ${s[i.state || 'todo']} ${i.id === value ? s.here : ''}`, 'aria-current': i.id === value ? 'step' : undefined, title: note || undefined };
        const body = <>{i.state === 'done' ? <Check size={13} strokeWidth={2.5} aria-hidden /> : <span className={s.dot} aria-hidden />}<b>{i.label}</b>{note && <span className="sr-only">, {note}</span>}</>;
        return i.href ? <Link key={i.id} href={i.href} {...p}>{body}</Link> : <button key={i.id} type="button" onClick={() => onChange?.(i.id)} {...p}>{body}</button>;
      })}
    </nav>
  );
}

/** The short progress bar in the project list: <ProgressSegments items={['done', 'done', 'turn', 'todo']} label="Storyboard" /> */
export function ProgressSegments({ items, label }) {
  const done = items.filter((x) => x === 'done').length;
  return (
    <div className={s.progress}>
      <span className={s.segs} role="img" aria-label={`${done} of ${items.length} steps done`}>{items.map((x, i) => <i key={i} className={s[x] || s.todo} />)}</span>
      {label && <span className={s.segLabel}>{label}</span>}
    </div>
  );
}

/** <VersionMenu versions={[{ v: 3, note: 'Shorter ending', at: '2 min ago' }]} value={3} onChange={(v) => restore(v)} />. Newest first is up to you. Hidden when there are no versions. */
export function VersionMenu({ versions = [], value, onChange, disabled }) {
  if (!versions.length) return null;
  return <Select size="sm" label="Version" value={value} onChange={onChange} disabled={disabled} options={versions.map((x) => ({ value: x.v, label: x.label || `Version ${x.v}`, hint: [x.note, x.at].filter(Boolean).join(' · ') || undefined, short: x.label || `Version ${x.v}` }))} />;
}
