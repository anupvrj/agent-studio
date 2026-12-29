'use client';
import React, { useEffect, useState } from 'react';
import { Button, Drawer, Note, Skeleton, Textarea } from '@/components/kit';
import s from './Agents.module.css';

/** Read a file, or change it when `onSave` is given. `load` gives { content }. */
export function FileDrawer({ path, load, onSave, onClose }) {
  const [was, setWas] = useState(null); const [text, setText] = useState(''); const [bad, setBad] = useState(''); const [busy, setBusy] = useState(false); const [sure, setSure] = useState(false);
  useEffect(() => { let on = true; load().then((r) => { if (!on) return; setWas(r.content ?? null); setText(r.content || ''); if (r.content == null) setBad('This file is not text, so it can’t be shown.'); }).catch((e) => on && setBad(e.message)); return () => { on = false; }; }, [path]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = !!onSave && was !== null && text !== was;
  const close = () => (dirty && !sure ? setSure(true) : onClose());
  const save = async () => { setBusy(true); setBad(''); try { await onSave(text); onClose(); } catch (e) { setBad(e.message); setBusy(false); } };
  return (
    <Drawer title={path.split('/').at(-1)} sub={path.includes('/') ? path : undefined} width={760} onClose={close}
      footer={onSave && <><Button onClick={close}>{sure ? 'Close without saving' : 'Cancel'}</Button><Button kind="primary" busy={busy} disabled={!dirty} onClick={save}>Save</Button></>}>
      <div className={s.stack}>
        {sure && dirty && <Note tone="turn" title="Your changes are not saved">Save them, or press “Close without saving”.</Note>}
        {bad && <Note tone="bad" title={onSave && was !== null ? 'Not saved' : 'Could not show this file'}>{bad}</Note>}
        {was === null && !bad ? <Skeleton lines={10} /> : was !== null && (onSave ? <div className={s.editor}><Textarea label={`Text of ${path}`} value={text} onChange={(v) => { setText(v); setSure(false); }} spellCheck={false} /></div> : <pre className={s.file}>{was || 'This file is empty.'}</pre>)}
      </div>
    </Drawer>
  );
}
