'use client';
import React, { useState } from 'react';
import { Check, Pencil, Trash2 } from 'lucide-react';
import { Button, Confirm, Menu, Status, Textarea } from '@/components/kit';
import { call, clock, useStepCtx } from './use';
import s from './Comments.module.css';

export const isOpen = (c) => c.status === 'open' || c.status === 'failed';
const state = (c) => ({ open: ['off', 'Open'], fixing: ['work', c.scene ? `Fixing scene ${sceneNo(c.scene)}` : 'Fixing'], fixed: ['ok', 'Fixed'], failed: ['bad', 'Not fixed'], resolved: ['ok', 'Done'] }[c.status] || ['off', c.status]);
export const sceneNo = (id) => { const n = /^\D*0*(\d+)$/.exec(id || '')?.[1]; return n || id; };

/** Comments with their state. `onSeek(c)` makes the time a button; `number(c)` shows the pin number. */
export function Comments({ list, onSeek, active, empty }) {
  const { base, act, busy } = useStepCtx(); const [edit, setEdit] = useState(null); const [text, setText] = useState(''); const [drop, setDrop] = useState(null);
  if (!list.length) return empty ? <p className={s.empty}>{empty}</p> : null;
  const url = (c) => `${base}/comments/${encodeURIComponent(c.id)}`;
  const save = async (c) => { if (text.trim() && await act(`c${c.id}`, () => call('PATCH', url(c), { text: text.trim() }), 'Comment changed')) setEdit(null); };
  return (
    <ul className={s.list}>
      {list.map((c) => { const [tone, words] = state(c); return (
        <li key={c.id} className={active === c.id ? s.on : ''}>
          {onSeek && <button type="button" className={s.time} onClick={() => onSeek(c)} aria-label={`Go to ${clock(c.t)}`}>{c.t == null ? 'All' : clock(c.t)}</button>}
          {edit === c.id ? (
            <div className={s.edit}><Textarea label="Comment" rows={2} grow value={text} onChange={setText} autoFocus onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setEdit(null); } if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); save(c); } }} /><div><Button size="sm" kind="primary" busy={busy === `c${c.id}`} disabled={!text.trim()} onClick={() => save(c)}>Save</Button><Button size="sm" kind="ghost" onClick={() => setEdit(null)}>Cancel</Button></div></div>
          ) : <span className={s.text}>{c.text}</span>}
          {edit !== c.id && <Status tone={tone}>{words}</Status>}
          {edit !== c.id && <Menu size="sm" label={`More for this comment`} items={[
            isOpen(c) && { label: 'Change the words', icon: Pencil, onSelect: () => { setText(c.text); setEdit(c.id); } },
            c.status !== 'fixing' && { label: c.status === 'resolved' ? 'Open it again' : 'Mark as done', icon: Check, onSelect: () => act(`c${c.id}`, () => call('PATCH', url(c), { status: c.status === 'resolved' ? 'open' : 'resolved' })) },
            { label: 'Delete', icon: Trash2, danger: true, onSelect: () => setDrop(c) }]} />}
        </li>); })}
      {drop && <Confirm title="Delete this comment?" text={`"${drop.text}"`} confirmLabel="Delete" danger busy={busy === `d${drop.id}`} onClose={() => setDrop(null)} onConfirm={async () => { await act(`d${drop.id}`, () => call('DELETE', url(drop)), 'Comment deleted'); setDrop(null); }} />}
    </ul>
  );
}

/** "Fix these comments": every open one goes to the agent that can fix it, together, after showing what runs. */
export function useFix() {
  const { base, change, toast } = useStepCtx();
  return (list) => change({ title: list.length === 1 ? 'Fix this comment?' : `Fix these ${list.length} comments?`, sub: list.length === 1 ? `"${list[0].text}"` : 'They go to the agents together, so each step runs once.', impact: { action: 'fix', comment: list[0].id, scene: list[0].scene }, always: true, confirmLabel: list.length === 1 ? 'Fix it' : 'Fix them',
    send: async () => { const r = await call('POST', `${base}/comments/fix`, { ids: list.map((c) => c.id) }); if (r.left?.length) toast(`${r.left.length} could not be sent: ${r.left[0].reason}`, 'error'); return r; }, done: (r) => `Sent to ${[...new Set(r.sent.map((x) => x.name))].join(' and ')}` });
}
