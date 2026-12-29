'use client';
import React, { useState } from 'react';
import { Button, Dialog, Field, Input } from '@/components/kit';
import s from './Lessons.module.css';

const two = (x) => String(x).padStart(2, '0'); const iso = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const back = (n) => { const d = new Date(); return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() - n)); };
const DATE = /^\d{4}-\d\d-\d\d$/;
/** Zernio keeps posts for one year, so no earlier day can be chosen. */
export const valid = (from, to) => DATE.test(from || '') && DATE.test(to || '') && from <= to && from >= back(364);
/** "1 Dec – 29 Dec", with the year when a day is not in this one. */
export const spell = (from, to) => { const y = String(new Date().getFullYear()); const year = [from, to].some((d) => !d.startsWith(y)); const say = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) }); return from === to ? say(from) : `${say(from)} – ${say(to)}`; };

/** The user's own first and last day for "Your posts". */
export default function Dates({ from, to, onPick, onClose }) {
  const [a, setA] = useState(from || back(29)); const [b, setB] = useState(to || back(0)); const min = back(364); const max = back(0);
  const wrong = !DATE.test(a) || !DATE.test(b) ? 'Choose both days.' : a > b ? 'The first day is after the last day.' : a < min ? 'Zernio keeps posts for one year only.' : b > max ? 'The last day can not be later than today.' : '';
  const go = (e) => { e.preventDefault(); if (!wrong) onPick(a, b); };
  return (
    <Dialog title="Custom dates" sub="Up to one year back. Zernio does not keep older posts." width={440} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" type="submit" form="post-dates" disabled={!!wrong}>Show posts</Button></>}>
      <form id="post-dates" className={s.dates} onSubmit={go} noValidate>
        <Field label="From"><Input type="date" value={a} min={min} max={max} onChange={setA} /></Field>
        <Field label="To"><Input type="date" value={b} min={min} max={max} onChange={setB} /></Field>
      </form>
      {wrong && <p className={s.wrong} role="alert">{wrong}</p>}
    </Dialog>
  );
}
