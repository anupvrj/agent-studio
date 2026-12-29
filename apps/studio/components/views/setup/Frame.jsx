'use client';
import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import Logo from '@/components/Logo';
import s from './Setup.module.css';

/** The dark side with the steps, and the page beside it. steps: [{ id, label, done, href }], `at` is the number of this one. */
export function Frame({ title, text, steps, at, home, children }) {
  const head = useRef(null); useEffect(() => { head.current?.focus({ preventScroll: true }); }, [at]);
  const brand = <><Logo />Agent Studio</>;
  return (
    <div className={s.frame}>
      <aside className={s.side}>
        {home ? <Link href="/" className={s.brand}>{brand}</Link> : <span className={s.brand}>{brand}</span>}
        <div className={s.words}><h1 ref={head} tabIndex={-1}>{title}</h1><p>{text}</p></div>
        <nav aria-label="Set up"><ol className={s.steps}>
          {steps.map((x, i) => { const body = <><i aria-hidden>{x.done ? <Check size={14} strokeWidth={2.5} /> : i + 1}</i><span>{x.label}</span>{x.done && <span className="sr-only">, done</span>}</>; const p = { className: i === at ? s.now : x.done ? s.done : '', 'aria-current': i === at ? 'step' : undefined };
            return <li key={x.id}>{x.href ? <Link href={x.href} {...p}>{body}</Link> : <div {...p}>{body}</div>}</li>; })}
        </ol></nav>
      </aside>
      <div className={s.main}>{children}</div>
    </div>
  );
}
export const Head = ({ title, sub }) => <header className={s.head}><h2>{title}</h2><p>{sub}</p></header>;
export const Foot = ({ at, of, note, children }) => <footer className={s.foot}><span>Step {at + 1} of {of}</span><div>{note && <small role="status">{note}</small>}{children}</div></footer>;
export const Line = ({ icon: Icon, title, sub, children }) => <li className={s.line}>{Icon && <Icon size={18} strokeWidth={1.75} aria-hidden />}<div className={s.lineWords}><b>{title}</b><span>{sub}</span></div><div className={s.lineEnd}>{children}</div></li>;
export const Band = ({ title, children }) => <div className={s.band}><b>{title}</b><p>{children}</p></div>;
