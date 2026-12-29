'use client';
import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import { useField } from './Forms';
import { usePopover } from './overlay';
import s from './Select.module.css';

/**
 * <Select value={len} onChange={setLen} label="Length" options={[{ value: 30, label: '30 seconds', hint: 'Usual' }]} />
 * Options can also be plain strings. `wide` fills the row (the default inside a Field you give width to). An option may be `disabled`.
 * Keyboard: arrows, Home, End, first letters, Enter, Escape.
 */
export function Select({ value, options = [], onChange, label, placeholder = 'Choose', disabled, wide, size = 'md', width, align = 'start', className = '', ...p }) {
  const list = options.map((o) => (typeof o === 'object' ? o : { value: o, label: String(o) }));
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const typed = useRef({ q: '', t: 0 });
  const id = useId();
  const f = useField({ ...p, label });
  const { anchor, pop, style, host } = usePopover(open, () => setOpen(false), { match: 'min', align });
  const cur = list.findIndex((o) => o.value === value);
  const show = () => { if (disabled) return; setAt(cur >= 0 ? cur : list.findIndex((o) => !o.disabled)); setOpen(true); };
  const pick = (o) => { if (!o || o.disabled) return; setOpen(false); anchor.current?.focus(); if (o.value !== value) onChange?.(o.value, o); };
  const step = (from, d) => { let i = from + d; while (list[i]?.disabled) i += d; return list[i] ? i : from; };
  useEffect(() => { if (open && host) pop.current?.querySelector(`#${CSS.escape(`${id}-${at}`)}`)?.scrollIntoView({ block: 'nearest' }); }, [open, at, host, id, pop]);
  const keys = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (!open) { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); show(); } else if (e.key.length === 1) { show(); type(e); } return; }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setAt((i) => step(i, 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((i) => step(i, -1)); }
    else if (e.key === 'Home') { e.preventDefault(); setAt(step(-1, 1)); }
    else if (e.key === 'End') { e.preventDefault(); setAt(step(list.length, -1)); }
    else if (e.key === 'Enter' || (e.key === ' ' && !typed.current.q)) { e.preventDefault(); pick(list[at]); }
    else if (e.key === 'Tab') setOpen(false);
    else if (e.key.length === 1) type(e);
  };
  const type = (e) => {
    const t = typed.current; const now = Date.now();
    t.q = (now - t.t < 700 ? t.q : '') + e.key.toLowerCase(); t.t = now;
    setTimeout(() => { if (Date.now() - t.t >= 700) t.q = ''; }, 720);
    const i = list.findIndex((o) => !o.disabled && String(o.label).toLowerCase().startsWith(t.q));
    if (i >= 0) setAt(i);
  };
  const o = list[cur];
  return (
    <>
      <button ref={anchor} type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? `${id}l` : undefined} aria-activedescendant={open && at >= 0 ? `${id}-${at}` : undefined}
        disabled={disabled} {...f} className={`${s.trigger} ${s[size]} ${wide ? s.wide : ''} ${open ? s.open : ''} ${className}`} style={{ width }} onClick={() => (open ? setOpen(false) : show())} onKeyDown={keys}>
        <span className={o ? s.value : s.placeholder}>{o ? o.short || o.label : placeholder}</span>
        <ChevronDown size={15} strokeWidth={1.75} aria-hidden />
      </button>
      {open && host && createPortal(
        <div ref={pop} id={`${id}l`} role="listbox" aria-label={label || 'Options'} className={s.pop} style={style}>
          {list.map((x, i) => (
            <div key={String(x.value)} id={`${id}-${i}`} role="option" aria-selected={i === cur} aria-disabled={x.disabled || undefined}
              className={`${s.option} ${i === at ? s.at : ''}`} onPointerMove={() => !x.disabled && setAt(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(x)}>
              <span className={s.words}><span>{x.label}</span>{x.hint && <small>{x.hint}</small>}</span>
              {i === cur && <Check size={16} strokeWidth={1.75} aria-hidden />}
            </div>
          ))}
          {!list.length && <div className={s.none}>Nothing to choose.</div>}
        </div>, host)}
    </>
  );
}
