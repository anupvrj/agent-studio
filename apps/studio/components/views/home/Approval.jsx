'use client';
import React, { useId, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, X } from 'lucide-react';
import { AppLogo, Button, IconButton, Status, useToast } from '@/components/kit';
import { api } from '@/lib/api';
import { ago, upper } from '@/lib/words';
import s from './Approval.module.css';

const STATE = {
  running: ['work', 'Doing it now'], done: ['ok', 'Done'], failed: ['bad', 'It did not work'], denied: ['off', 'Not allowed'],
  expired: ['off', 'Too late'], cancelled: ['off', 'Project stopped'], unknown: ['turn', 'Not sure it happened'],
};
const SAY = {
  denied: 'It was not done. The agent goes on without it.',
  expired: 'Nobody answered in time, so it was not done. Run the step again to be asked again.',
  cancelled: 'The project was stopped, so it was not done.',
};
const agentWords = (id) => upper(String(id || '').replace(/-agent$/, '').replace(/-/g, ' '));

/**
 * One thing an agent wants to do in an app. It happens only after "Yes", and only this one time.
 * The answer carries the seal of the request on screen, so a yes never counts for a request that changed meanwhile.
 */
export default function Approval({ a, onChange, onHide }) {
  const toast = useToast(); const id = useId();
  const [busy, setBusy] = useState(''); const [open, setOpen] = useState(false);
  const decide = async (decision) => {
    setBusy(decision);
    try { await api.post(`/api/approvals/${a.id}`, { decision, ...(decision === 'once' ? { seal: a.seal } : {}) }); onChange(a.id); }
    catch (e) { toast(e.message, 'error'); await onChange(); } // answered elsewhere, changed or too late: show what it is now
    setBusy('');
  };
  const args = Object.entries(a.args || {}); const st = STATE[a.status]; const step = String(a.step || '').split('#')[0];
  const where = [a.projectTitle && a.projectExists ? <Link key="p" href={`/projects/${encodeURIComponent(a.project)}`}>{a.projectTitle}</Link> : a.projectTitle || 'Outside a project', a.agent && agentWords(a.agent), step && `${step} step`, ago(a.createdAt)].filter(Boolean);
  const said = SAY[a.status] || a.result;
  return (
    <article className={`${s.card} ${a.canDecide ? s.ask : ''}`} aria-labelledby={id}>
      <AppLogo id={a.app} name={a.appName} size={42} />
      <div className={s.words}>
        <h3 id={id}>{a.what}</h3>
        <p className={s.where}>{where.map((w, i) => <React.Fragment key={i}>{i > 0 && <span aria-hidden> · </span>}{w}</React.Fragment>)}</p>
        {st && <div className={s.state} role="status"><Status tone={st[0]}>{st[1]}</Status>{said && <p>{said}</p>}</div>}
        {a.canDecide && <p className={s.where}><b>Yes:</b> {a.yesDoes} <b>No:</b> {a.noDoes}</p>}
        {args.length > 0 && <button type="button" className={s.more} aria-expanded={open} onClick={() => setOpen(!open)}>{a.canDecide ? 'See exactly what it sends' : 'See what was asked'}<ChevronDown size={14} aria-hidden /></button>}
        {open && <dl className={s.args}>{a.tool && <><dt>Tool</dt><dd>{a.tool}</dd></>}{args.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{typeof v === 'string' ? v || '(empty)' : JSON.stringify(v, null, 2)}</dd></React.Fragment>)}</dl>}
      </div>
      {a.canDecide ? (
        <div className={s.acts}>
          <Button busy={busy === 'deny'} disabled={!!busy} onClick={() => decide('deny')} aria-describedby={id} title={a.noDoes}>{a.no}</Button>
          <Button kind="primary" busy={busy === 'once'} disabled={!!busy} onClick={() => decide('once')} aria-describedby={id} title={a.yesDoes}>{a.yes}</Button>
        </div>
      ) : a.status !== 'running' && <IconButton size="sm" icon={X} label="Hide this" onClick={() => onHide(a.id)} />}
    </article>
  );
}
