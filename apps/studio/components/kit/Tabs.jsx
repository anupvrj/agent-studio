'use client';
import React from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { renderIcon } from './icon';
import s from './Tabs.module.css';

/**
 * <Tabs label="Projects" value={tab} onChange={setTab} items={[{ value: 'all', label: 'All', count: 24 }]} />
 * Give items an `href` when each tab is its own address; then they are links and need no onChange.
 * Panels: put role="tabpanel" on the content if you want it announced.
 */
export function Tabs({ items, value, onChange, label, className = '' }) {
  const links = items.some((i) => i.href);
  const inner = (i) => <>{i.label}{i.count !== undefined && i.count !== null && <> {i.count}</>}</>;
  const keys = (e) => {
    const l = [...e.currentTarget.querySelectorAll('[role="tab"]')]; const at = l.indexOf(document.activeElement);
    const to = { ArrowRight: (at + 1) % l.length, ArrowLeft: (at - 1 + l.length) % l.length, Home: 0, End: l.length - 1 }[e.key];
    if (to === undefined || at < 0) return;
    e.preventDefault(); l[to].focus(); onChange?.(items[to].value);
  };
  if (links) return <nav data-tabs className={`${s.tabs} ${className}`} aria-label={label}>{items.map((i) => <Link key={i.value} href={i.href} scroll={false} className={`${s.tab} ${i.value === value ? s.on : ''}`} aria-current={i.value === value ? 'page' : undefined}>{inner(i)}</Link>)}</nav>;
  return (
    <div data-tabs className={`${s.tabs} ${className}`} role="tablist" aria-label={label} onKeyDown={keys}>
      {items.map((i, n) => <button key={i.value} type="button" role="tab" aria-selected={i.value === value} tabIndex={i.value === value || (n === 0 && !items.some((x) => x.value === value)) ? 0 : -1} className={`${s.tab} ${i.value === value ? s.on : ''}`} onClick={() => onChange?.(i.value)}>{inner(i)}</button>)}
    </div>
  );
}

/**
 * Plain labels: <Chips items={['notes.pdf']} onRemove={drop} />
 * Filters: <Chips label="Look" value={look} onChange={setLook} items={[{ value: 'doc', label: 'Documentary' }]} />. A list as `value` lets several be on.
 */
export function Chips({ items, value, onChange, onRemove, label }) {
  const list = items.map((i) => (typeof i === 'object' ? i : { value: i, label: i }));
  const many = Array.isArray(value);
  const on = (v) => (many ? value.includes(v) : value === v);
  return (
    <div className={s.chips} role={onChange ? 'group' : 'list'} aria-label={label}>
      {list.map((i) => {
        const body = <>{renderIcon(i.icon, 14)}<span className={s.chipText}>{i.label}</span></>;
        if (onChange) return <button key={i.value} type="button" aria-pressed={on(i.value)} className={`${s.chip} ${s.pick}`} onClick={() => onChange(many ? (on(i.value) ? value.filter((x) => x !== i.value) : [...value, i.value]) : i.value)}>{body}</button>;
        return <span key={i.value} role="listitem" className={s.chip}>{body}{onRemove && <button type="button" className={s.drop} aria-label={`Remove ${i.label}`} onClick={() => onRemove(i.value)}><X size={12} aria-hidden /></button>}</span>;
      })}
    </div>
  );
}
