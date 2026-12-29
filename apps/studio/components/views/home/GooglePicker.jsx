'use client';
import React, { useEffect, useState } from 'react';
import { ArrowLeft, Folder } from 'lucide-react';
import { Button, Checkbox, Dialog, Empty, ErrorState, Search, Skeleton, useApi } from '@/components/kit';
import { qs } from '@/lib/api';
import { ago } from '@/lib/words';
import s from './GooglePicker.module.css';

const WORDS = {
  gmail: { service: 'Gmail', title: 'Add emails', sub: 'The agents read what you choose when the project starts.', search: 'Search your email', none: 'No email matches.', connect: 'Connect Google to pick an email. The Studio reads only what you choose.' },
  drive: { service: 'Drive', title: 'Add files from Drive', sub: 'The agents read what you choose when the project starts.', search: 'Search your Drive', none: 'No file matches.', connect: 'Connect Google to pick a file. The Studio reads only what you choose.' },
};
const sender = (f) => String(f || '').replace(/\s*<[^>]*>\s*$/, '').replace(/^"|"$/g, '') || 'Unknown sender';

/** Picks emails or Drive files for a brief. Only a pointer is kept. Says how to connect when Google is not ready. */
export default function GooglePicker({ from, chosen, onAdd, onClose }) {
  const w = WORDS[from]; const state = useApi('/api/google');
  const service = state.data?.services?.find((x) => x.id === from);
  const [picked, setPicked] = useState(chosen.filter((r) => r.kind === from));
  const [text, setText] = useState(''); const [q, setQ] = useState(''); const [path, setPath] = useState([]);
  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 350); return () => clearTimeout(t); }, [text]);
  const folder = path.at(-1);
  const list = useApi(service?.ready ? (from === 'gmail' ? `/api/google/gmail/messages?${qs({ q })}` : `/api/google/drive/files?${qs({ q, ...(folder && !q ? { folder: folder.id } : {}) })}`) : null);
  const rows = from === 'gmail' ? list.data?.messages?.map((m) => ({ id: m.id, name: m.subject || 'No subject', sub: `${sender(m.from)}. ${m.snippet || ''}`, at: m.date })) : list.data?.files?.map((f) => ({ id: f.id, name: f.name, folder: f.kind === 'folder', at: f.modified }));
  const on = (id) => picked.some((x) => x.id === id);
  const toggle = (r) => setPicked((l) => (on(r.id) ? l.filter((x) => x.id !== r.id) : [...l, { kind: from, id: r.id, name: r.name }]));

  if (state.data && !service?.ready) {
    const ended = state.data.state === 'ended';
    return <Dialog title={ended ? 'Sign in to Google again' : `${w.service} is not connected`} sub={ended ? state.data.message : w.connect} onClose={onClose}
      footer={<><Button onClick={onClose}>Not now</Button><Button kind="primary" data-autofocus href="/apps?app=google">{ended ? 'Sign in' : 'Set up Google'}</Button></>} />;
  }
  return (
    <Dialog width={620} title={w.title} sub={w.sub} onClose={onClose} footerStart={picked.length > 0 && <span className={s.count}>{picked.length} chosen</span>}
      footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" disabled={!picked.length && !chosen.some((r) => r.kind === from)} onClick={() => onAdd(picked)}>Add</Button></>}>
      <div className={s.tools}><Search value={text} onChange={setText} placeholder={w.search} width="100%" data-autofocus disabled={!service?.ready} />
        {folder && !q && <Button size="sm" kind="ghost" icon={ArrowLeft} onClick={() => setPath(path.slice(0, -1))}>{path.length > 1 ? path.at(-2).name : 'All files'}</Button>}</div>
      <div className={s.list}>
        {state.error && !state.data ? <ErrorState error={state.error} onRetry={state.reload} /> : list.error && !rows ? <ErrorState error={list.error} onRetry={list.reload} /> : !rows ? <Skeleton rows={5} />
          : !rows.length ? <Empty title={w.none} text={q ? 'Try other words.' : undefined} />
          : <ul>{rows.map((r) => <li key={r.id}>{r.folder
            ? <button type="button" className={s.folder} onClick={() => { setPath([...path, r]); setText(''); setQ(''); }}><Folder size={18} strokeWidth={1.75} aria-hidden /><span>{r.name}</span></button>
            : <div className={s.pick}><Checkbox checked={on(r.id)} onChange={() => toggle(r)} label={<span className={s.name}>{r.name}</span>} hint={r.sub && <span className={s.sub}>{r.sub}</span>} /><time>{ago(r.at)}</time></div>}</li>)}</ul>}
      </div>
    </Dialog>
  );
}
