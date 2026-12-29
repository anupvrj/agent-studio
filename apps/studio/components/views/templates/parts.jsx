'use client';
import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Pause, Play } from 'lucide-react';
import s from './Templates.module.css';

const QUERY = '(prefers-reduced-motion: reduce)';
const watch = (fn) => { const m = matchMedia(QUERY); m.addEventListener('change', fn); return () => m.removeEventListener('change', fn); };
/** People who ask for less motion get no playing on hover. The play button still works: that is their own choice. */
export const useCalm = () => useSyncExternalStore(watch, () => matchMedia(QUERY).matches, () => true);

/**
 * A preview card. The picture loads when it comes near the screen. The moving preview loads only while you point at the card,
 * reach it with the keyboard or press play, and is dropped again after.
 * `frames` = pictures shown one after the other; `gif` = one moving picture.
 */
export function PreviewCard({ poster, gif, frames, line, title, meta, sub, tall, wide, onOpen, onDark }) {
  const calm = useCalm(); const [hover, setHover] = useState(false); const [pressed, setPressed] = useState(false); const [i, setI] = useState(0); const [gone, setGone] = useState(false); const timer = useRef(0);
  const can = !!(gif || frames?.length) && !gone; const on = can && (pressed || (hover && !calm));
  useEffect(() => { if (!on || !frames?.length) { setI(0); return undefined; } const t = setInterval(() => setI((x) => x + 1), 900); return () => clearInterval(t); }, [on, frames?.length]);
  useEffect(() => () => clearTimeout(timer.current), []);
  // A short wait, so moving the mouse across the page does not load a preview for every card on the way.
  const enter = () => { clearTimeout(timer.current); timer.current = setTimeout(() => setHover(true), 160); };
  const leave = () => { clearTimeout(timer.current); setHover(false); setPressed(false); };
  const src = on ? gif || frames[i % frames.length] : null;
  return (
    <li className={s.card} onMouseEnter={enter} onMouseLeave={leave} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) leave(); }}>
      <div className={`${s.shot} ${tall ? s.tall : ''} ${wide ? s.wide : ''} ${line ? s.shade : ''}`}>
        <button type="button" className={s.cover} onClick={onOpen} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) enter(); }} aria-label={`Open ${title}`}>
          {poster && !gone ? <img loading="lazy" decoding="async" src={poster} alt="" onError={() => setGone(true)} /> : <span className={s.none}>No preview</span>}
          {src && <img src={src} alt="" data-playing />}
          {line && <b>{line}</b>}
        </button>
        {can && <button type="button" className={`${s.play} ${onDark ? '' : s.edge}`} aria-label={`${on ? 'Stop' : 'Play'} ${title}`} aria-pressed={on} onClick={() => { if (on) leave(); else setPressed(true); }}>{on ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}</button>}
      </div>
      <div className={s.words}><b title={title}>{title}</b>{meta && <span>{meta}</span>}</div>
      {sub && <p className={s.sub}>{sub}</p>}
    </li>
  );
}
export const Grid = ({ tall, label, children }) => <ul className={`${s.grid} ${tall ? s.gridTall : ''}`} aria-label={label}>{children}</ul>;

/** The filter row of the design: squares, the chosen one in ink. */
export function Categories({ items, value, onChange, label }) {
  return <div className={s.cats} role="group" aria-label={label}>{items.map((c) => <button key={c.value} type="button" aria-pressed={value === c.value} onClick={() => onChange(c.value)}>{c.label}</button>)}</div>;
}
export const words = (t) => { const x = String(t || '').replace(/[-_]+/g, ' ').trim(); return x ? x[0].toUpperCase() + x.slice(1) : ''; };
export const matcher = (q) => { const l = q.trim().toLowerCase().split(/\s+/).filter(Boolean); return (text) => { const t = text.toLowerCase(); return l.every((w) => t.includes(w)); }; };
