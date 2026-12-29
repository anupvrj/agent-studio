'use client';
import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, ChevronsUpDown, Plus, Settings } from 'lucide-react';
import { api } from '@/lib/api';
import { count } from '@/lib/ago';
import { openWorkspace, workspaceId } from '@/lib/workspace';
import { Button, Dialog, Field, Input, Note, Radio, useApi } from '@/components/kit';
import { usePopover } from '@/components/kit/overlay';
import { PICTURES, WorkspaceTile } from './WorkspaceTile';
import s from './Workspaces.module.css';

/** The workspace on top of the side bar, in the bar of a phone (`phone`), and as a picture in the narrow bar (`small`). A press shows all of them. */
export function Switcher({ list, small, phone }) {
  const [open, setOpen] = useState(false); const [adding, setAdding] = useState(false); const id = useId(); const router = useRouter();
  const { anchor, pop, style, host } = usePopover(open, () => setOpen(false), { match: false, minWidth: 300 });
  const now = list?.find((w) => w.id === workspaceId); const btn = useRef(null); const other = list?.some((w) => w.id !== workspaceId && w.waiting);
  useEffect(() => { if (open && host) (pop.current.querySelector('[aria-checked="true"]') || pop.current.querySelector('button'))?.focus(); }, [open, host, pop]);
  const close = () => { setOpen(false); btn.current?.focus(); };
  const keys = (e) => {
    const l = [...pop.current.querySelectorAll('button')]; const i = l.indexOf(document.activeElement); const to = { ArrowDown: l[(i + 1) % l.length], ArrowUp: l.at(i <= 0 ? -1 : i - 1), Home: l[0], End: l.at(-1) }[e.key];
    if (to) { e.preventDefault(); to.focus(); } if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); close(); }
  };
  const label = `Workspace: ${now?.name || 'loading'}. Switch workspace${other ? '. Something waits for you in another one' : ''}`;
  return (
    <span ref={anchor} className={`${s.anchor} ${small ? s.smallAnchor : ''} ${phone ? s.phoneAnchor : ''}`}>
      <button ref={btn} type="button" className={small ? s.small : s.box} data-tip={small ? now?.name : undefined} aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} disabled={!now} onClick={() => setOpen(!open)}>
        {now ? <WorkspaceTile icon={now.icon} size={small ? 32 : 28} /> : <span className={s.blank} />}{!small && <><b>{now?.name || ''}</b><ChevronsUpDown size={15} strokeWidth={1.75} aria-hidden /></>}{other && <i className={s.dot} aria-hidden />}
      </button>
      {open && host && createPortal(
        <div ref={pop} id={id} role="menu" aria-label="Workspaces" className={s.menu} style={style} onKeyDown={keys}>
          <p aria-hidden>Workspaces</p>
          {list.map((w) => (
            <button key={w.id} type="button" role="menuitemradio" aria-checked={w.id === workspaceId} className={s.item} onClick={() => (w.id === workspaceId ? close() : openWorkspace(w.id))}>
              <WorkspaceTile icon={w.icon} size={34} /><span><b>{w.name}</b><small>{w.waiting ? `${w.waiting} waiting for you` : w.working ? `${w.working} working` : 'Nothing waits for you'}</small></span>
              {w.id === workspaceId ? <Check size={17} strokeWidth={2.25} className={s.check} aria-hidden /> : w.waiting > 0 && <em aria-hidden>{w.waiting}</em>}
            </button>))}
          <hr />
          <button type="button" role="menuitem" className={s.act} onClick={() => { setOpen(false); setAdding(true); }}><Plus size={17} strokeWidth={1.75} aria-hidden />New workspace</button>
          <button type="button" role="menuitem" className={s.act} onClick={() => { setOpen(false); router.push('/settings?tab=workspaces'); }}><Settings size={17} strokeWidth={1.75} aria-hidden />Workspace settings</button>
        </div>, host)}
      {adding && <WorkspaceForm onClose={() => setAdding(false)} />}
    </span>
  );
}

const Facts = ({ title, icon: Icon, tone, rows }) => <div className={s.facts}><b>{title}</b><ul>{rows.map((r) => <li key={r}><Icon size={16} strokeWidth={2} className={tone} aria-hidden />{r}</li>)}</ul></div>;

/** A new workspace, which opens at once, or another name and picture for one there is (`edit`). */
export function WorkspaceForm({ edit, onClose, onSaved }) {
  const [name, setName] = useState(edit?.name || ''); const [icon, setIcon] = useState(edit?.icon || 'briefcase'); const [bad, setBad] = useState(''); const [busy, setBusy] = useState(false); const id = useId();
  const save = async (e) => {
    e.preventDefault(); if (!name.trim() || busy) return; setBusy(true); setBad('');
    try { if (edit) onSaved(await api.patch(`/api/workspaces/${edit.id}`, { name, icon })); else openWorkspace((await api.post('/api/workspaces', { name, icon })).id, '/'); } catch (x) { setBad(x.message); setBusy(false); }
  };
  return (
    <Dialog width={520} title={edit ? 'Name and picture' : 'New workspace'} sub={edit ? undefined : 'It starts empty, with its own projects, calendar, automations and channels.'} onClose={onClose}
      footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" type="submit" form={id} busy={busy} disabled={!name.trim()}>{edit ? 'Save' : 'Create workspace'}</Button></>}>
      <form id={id} onSubmit={save} className={s.form}>
        <Field label="Name" error={bad || null}><Input value={name} onChange={setName} maxLength={40} placeholder="Business" autoComplete="off" data-autofocus /></Field>
        <div><b id={`${id}p`} className={s.label}>Picture</b><div className={s.picks} role="radiogroup" aria-labelledby={`${id}p`}>{PICTURES.map((p) => <button key={p.id} type="button" role="radio" aria-checked={icon === p.id} aria-label={p.label} title={p.label} onClick={() => setIcon(p.id)}><WorkspaceTile icon={p.id} size={36} /></button>)}</div></div>
        {!edit && <><Facts title="Ready to use right away" icon={Check} tone={s.green} rows={['Templates, agents, skills, workflows and sounds', 'HeyGen, Higgsfield, ElevenLabs and your AI models']} />
          <Facts title="You add these after" icon={Plus} rows={['Its own Zernio account and social channels', 'Its own Google account, if it needs one']} /></>}
      </form>
    </Dialog>
  );
}

/** Move a project or an automation to another workspace. `what` is 'project' or 'automation'; `item` has id and a title or name. */
export function MoveTo({ what, item, onClose, onMoved }) {
  const { data: d, error } = useApi('/api/workspaces'); const [to, setTo] = useState(''); const [bad, setBad] = useState(''); const [busy, setBusy] = useState(false);
  const others = (d?.workspaces || []).filter((w) => w.id !== workspaceId); const here = d?.workspaces.find((w) => w.id === workspaceId); const pick = to || others[0]?.id; const target = others.find((w) => w.id === pick);
  const go = async () => { setBusy(true); setBad(''); try { await api.post(`/api/${what}s/${encodeURIComponent(item.id)}/workspace`, { workspace: pick }); onMoved(target); } catch (e) { setBad(e.message); setBusy(false); } };
  const rows = what === 'project' ? ['Its chat, files and history move with it', `From now on it can be posted to the channels of ${target?.name || 'that workspace'} only`, 'Posts that are already out or planned stay where they are']
    : [`New projects it makes go to ${target?.name || 'that workspace'}`, 'If it uses Google or Zernio, it is switched off first, because the accounts are different there', 'Projects it already made stay where they are'];
  return (
    <Dialog width={520} title="Move to another workspace" onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" busy={busy} disabled={!target} onClick={go}>Move {what}</Button></>}>
      <div className={s.form}>
        <div className={s.moving}><b>{item.title || item.name}</b><span>{here ? `Now in ${here.name}` : ' '}</span></div>
        {(bad || (error && !d)) && <Note tone="bad" title={bad || error.message} />}
        {others.length > 0 && <Radio label="Move to" value={pick} onChange={setTo} options={others.map((w) => ({ value: w.id, label: w.name, hint: w.zernio.channels.length ? w.zernio.channels.map((c) => c.handle || c.name).join(', ') : count(w.projects, 'project') }))} />}
        <Facts title="What happens" icon={ArrowRight} rows={rows} />
      </div>
    </Dialog>
  );
}
