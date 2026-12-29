'use client';
import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Button, Checkbox, IconButton, Input, Search } from '@/components/kit';
import s from './Agents.module.css';

/** A list of short lines you can add to and take from. */
export function Lines({ value, onChange, label, placeholder, mono, addLabel = 'Add' }) {
  const [t, setT] = useState('');
  const add = () => { const v = t.trim(); if (v && !value.includes(v)) onChange([...value, v]); setT(''); };
  return (
    <div className={s.lines}>
      {value.length > 0 && <ul>{value.map((v) => <li key={v}><span className={mono ? s.mono : ''}>{v}</span><IconButton size="sm" icon={X} label={`Remove ${v}`} onClick={() => onChange(value.filter((x) => x !== v))} /></li>)}</ul>}
      <div className={s.addLine}><Input label={label} value={t} onChange={setT} placeholder={placeholder} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} /><Button icon={Plus} disabled={!t.trim()} onClick={add}>{addLabel}</Button></div>
    </div>
  );
}

/** Pick some of many: what is chosen on top, then a search and a list in groups. options: [{ value, label, sub, group, off }] */
export function PickMany({ options, value, onChange, placeholder, empty, noun }) {
  const [q, setQ] = useState(''); const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = options.filter((o) => words.every((w) => `${o.label} ${o.sub || ''} ${o.value}`.toLowerCase().includes(w)));
  const groups = [...new Set(list.map((o) => o.group))];
  const nameOf = (v) => options.find((o) => o.value === v)?.label || v;
  return (
    <div className={s.pick}>
      <div className={s.chosen}>
        {value.map((v) => <span key={v} className={s.chosenChip}><span>{nameOf(v)}</span><button type="button" aria-label={`Remove ${nameOf(v)}`} onClick={() => onChange(value.filter((x) => x !== v))}><X size={12} aria-hidden /></button></span>)}
        {!value.length && <span className={s.quiet}>{empty}</span>}
      </div>
      <div className={s.pickBox}>
        <Search value={q} onChange={setQ} placeholder={placeholder} width="100%" />
        <div className={s.pickList} tabIndex={-1}>
          {groups.map((g) => (
            <section key={g} aria-label={g}><h4>{g}</h4>
              {list.filter((o) => o.group === g).map((o) => <Checkbox key={o.value} checked={value.includes(o.value)} onChange={(on) => onChange(on ? [...value, o.value] : value.filter((x) => x !== o.value))} label={o.label} hint={o.sub} />)}
            </section>
          ))}
          {!list.length && <p className={s.quiet}>{words.length ? `No ${noun} matches “${q.trim()}”.` : `No ${noun} yet.`}</p>}
        </div>
      </div>
    </div>
  );
}
