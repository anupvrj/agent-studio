'use client';
import React, { useState } from 'react';
import { Button, Dialog, Field, Input, Select } from '@/components/kit';

/**
 * A number from a short list, or one the person types: <PickNumber label="Monthly limit" value={5} choices={[5, 10]} words={(n) => `$${n}`}
 * none="No limit" max={10000} onChange={…} />. `none` is the name of null.
 */
export default function PickNumber({ label, value, choices, words, none, noneHint, min = 0, max, hint, step = 1, onChange }) {
  const [text, setText] = useState(null); const [bad, setBad] = useState('');
  const list = [...new Set([...choices, ...(value === null ? [] : [value])])].sort((a, b) => a - b);
  const done = (e) => { e.preventDefault(); const n = Number(text); if (text.trim() === '' || !Number.isFinite(n) || n < min || n > max) { setBad(`Give a number from ${min.toLocaleString('en-US')} to ${max.toLocaleString('en-US')}.`); return; } setText(null); if (n !== value) onChange(n); };
  return (
    <>
      <Select align="end" label={label} value={value === null ? 'none' : value} onChange={(v) => (v === 'own' ? (setBad(''), setText(String(value ?? ''))) : onChange(v === 'none' ? null : v))}
        options={[...(noneHint ? [{ value: 'none', label: none, hint: noneHint }] : []), ...list.map((n) => ({ value: n, label: words(n) })), ...(noneHint ? [] : [{ value: 'none', label: none }]), { value: 'own', label: 'Another amount' }]} />
      {text !== null && <Dialog title={label} width={420} onClose={() => setText(null)} footer={<><Button onClick={() => setText(null)}>Cancel</Button><Button kind="primary" type="submit" form="pick-number">Save</Button></>}>
        <form id="pick-number" noValidate onSubmit={done}><Field label="Amount" hint={hint} error={bad || null}><Input type="number" min={min} max={max} step={step} value={text} onChange={setText} data-autofocus /></Field></form></Dialog>}
    </>
  );
}
