'use client';
import React, { createContext, forwardRef, useContext, useId, useLayoutEffect, useRef } from 'react';
import { Check, Search as SearchIcon, X } from 'lucide-react';
import s from './Forms.module.css';

// In every kit control, onChange gets the new VALUE first (the event second): onChange={setName}.

const FieldCtx = createContext(null);
/** Id, description and error state for a control inside a Field. */
export const useField = (p = {}) => {
  const f = useContext(FieldCtx);
  return { id: p.id || f?.id, 'aria-describedby': p['aria-describedby'] || f?.describedBy, 'aria-invalid': p['aria-invalid'] || (f?.error ? true : undefined), 'aria-label': p['aria-label'] || p.label || undefined };
};

/** The Field's own words, for a control that reads out its label and its value together. */
export const useFieldName = () => useContext(FieldCtx)?.name || '';

/** <Field label="Name" hint="Shown in lists" error={err}><Input value={v} onChange={setV} /></Field>. One control per Field; the label is tied to it. */
export function Field({ label, hint, error, children, className = '' }) {
  const id = useId();
  return (
    <FieldCtx.Provider value={{ id, name: typeof label === 'string' ? label : '', describedBy: [hint && `${id}h`, error && `${id}e`].filter(Boolean).join(' ') || undefined, error: !!error }}>
      <div className={`${s.field} ${className}`}>
        {label && <label className={s.label} htmlFor={id}>{label}</label>}
        {hint && <div className={s.hint} id={`${id}h`}>{hint}</div>}
        {children}
        {error && <div className={s.error} id={`${id}e`} role="alert">{error}</div>}
      </div>
    </FieldCtx.Provider>
  );
}

/** <Input value={v} onChange={setV} placeholder="…" />. Outside a Field give it a `label`. */
export const Input = forwardRef(function Input({ onChange, className = '', label, ...p }, ref) {
  return <input ref={ref} type="text" {...p} {...useField({ ...p, label })} className={`${s.input} ${className}`} onChange={(e) => onChange?.(e.target.value, e)} />;
});

/** <Textarea value={v} onChange={setV} rows={3} grow />. `grow` makes it as tall as its text, up to `maxHeight`. */
export const Textarea = forwardRef(function Textarea({ onChange, className = '', label, rows = 3, grow, maxHeight = 320, ...p }, outer) {
  const inner = useRef(null);
  useLayoutEffect(() => { const t = inner.current; if (grow && t) { t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight + 2, maxHeight)}px`; } }, [p.value, grow, maxHeight]);
  return <textarea rows={rows} {...p} {...useField({ ...p, label })} ref={(n) => { inner.current = n; if (typeof outer === 'function') outer(n); else if (outer) outer.current = n; }}
    className={`${s.input} ${s.area} ${className}`} onChange={(e) => onChange?.(e.target.value, e)} />;
});

/** <Search value={q} onChange={setQ} placeholder="Search projects" />. Escape or the cross clears it. */
export const Search = forwardRef(function Search({ value = '', onChange, placeholder = 'Search', label, className = '', width, ...p }, ref) {
  return (
    <span className={`${s.search} ${className}`} style={{ width }}>
      <SearchIcon size={15} strokeWidth={1.75} aria-hidden />
      <input ref={ref} type="search" className={s.input} value={value} placeholder={placeholder} aria-label={label || placeholder} {...p}
        onChange={(e) => onChange?.(e.target.value, e)} onKeyDown={(e) => { if (e.key === 'Escape' && value) { e.stopPropagation(); e.preventDefault(); onChange?.('', e); } p.onKeyDown?.(e); }} />
      {value && <button type="button" className={s.clear} aria-label="Clear search" onClick={(e) => { onChange?.('', e); e.currentTarget.parentElement.querySelector('input').focus(); }}><X size={14} aria-hidden /></button>}
    </span>
  );
});

/** <Switch checked={on} onChange={setOn} label="Keep every version" />. The label is only read out: show the words next to it. */
export function Switch({ checked, onChange, label, disabled, ...p }) {
  return <button type="button" role="switch" aria-checked={!!checked} disabled={disabled} {...p} {...useField({ ...p, label })} className={s.switch} onClick={(e) => onChange?.(!checked, e)}><span /></button>;
}

/** <Checkbox checked={on} onChange={setOn} label="Ask me first" hint="…" /> */
export function Checkbox({ checked, onChange, label, hint, disabled, ...p }) {
  return (
    <label className={`${s.choice} ${disabled ? s.disabled : ''}`}>
      <input type="checkbox" checked={!!checked} disabled={disabled} {...p} onChange={(e) => onChange?.(e.target.checked, e)} />
      <span className={s.box} aria-hidden><Check size={12} strokeWidth={2.5} /></span>
      {(label || hint) && <span className={s.words}><span>{label}</span>{hint && <small>{hint}</small>}</span>}
    </label>
  );
}

/** <Radio value={mode} onChange={setMode} label="When a job fails" options={[{ value: 'ask', label: 'Ask me', hint: '…' }]} /> */
export function Radio({ value, onChange, options, label, name, disabled, row }) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={label} className={row ? s.radioRow : s.radios}>
      {options.map((o) => {
        const off = disabled || o.disabled;
        return (
          <label key={o.value} className={`${s.choice} ${off ? s.disabled : ''}`}>
            <input type="radio" name={name || id} checked={value === o.value} disabled={off} onChange={(e) => onChange?.(o.value, e)} />
            <span className={`${s.box} ${s.round}`} aria-hidden><i /></span>
            <span className={s.words}><span>{o.label}</span>{o.hint && <small>{o.hint}</small>}</span>
          </label>
        );
      })}
    </div>
  );
}
