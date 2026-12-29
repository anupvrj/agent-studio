'use client';
import React, { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button, Card, Confirm, ErrorState, Input, Menu, Row, Select, Skeleton, useApi, useToast } from '@/components/kit';
import { WorkspaceForm } from '@/components/Workspaces';
import { WorkspaceTile } from '@/components/WorkspaceTile';
import { api } from '@/lib/api';
import { count } from '@/lib/ago';
import { LENGTHS } from '@/lib/drafts';
import { lengthWords } from '@/lib/words';
import { openWorkspace, workspaceId } from '@/lib/workspace';
import s from './Settings.module.css';

const usd = (n) => `$${Number(n).toFixed(2)}`; const changed = () => window.dispatchEvent(new Event('studio:workspaces'));

/** The workspaces, what new projects of this one start with, and what each has spent this month. */
export default function Workspaces() {
  const { data: d, error, reload, setData } = useApi('/api/workspaces'); const toast = useToast(); const [form, setForm] = useState(null); const [drop, setDrop] = useState(null); const [busy, setBusy] = useState(false);
  if (!d) return error ? <ErrorState error={error} onRetry={reload} title="Your workspaces did not load" /> : <Skeleton height={236} label="Loading your workspaces" />;
  const now = d.workspaces.find((w) => w.id === workspaceId) || d.workspaces[0];
  const put = (w) => { setData((x) => ({ ...x, workspaces: x.workspaces.map((y) => (y.id === w.id ? w : y)) })); changed(); };
  const keep = async (patch, text) => { try { put(await api.patch(`/api/workspaces/${now.id}`, patch)); toast(text); } catch (e) { toast(e.message, 'error'); } };
  const open = async () => { try { await api.post('/api/settings/open-reels', {}); } catch (e) { toast(e.message, 'error'); } };
  const remove = async () => {
    setBusy(true); try { await api.del(`/api/workspaces/${drop.id}`); toast(`“${drop.name}” is deleted.`); if (drop.id === workspaceId) { openWorkspace('personal', '/'); return; } setDrop(null); reload(); changed(); } catch (e) { toast(e.message, 'error'); setDrop(null); } setBusy(false);
  };
  const what = (w) => [count(w.projects, 'project'), count(w.automations, 'automation'), w.zernio.connected && !w.zernio.error ? count(w.zernio.channels.length, 'channel') : 'no channel account'].join(', ');
  const month = new Date().toLocaleDateString('en-GB', { month: 'long' }); const lengths = [...new Set([...LENGTHS, now.settings.seconds])].sort((a, b) => a - b);
  return (
    <>
      <Card band title="Workspaces" actions={<Button size="sm" icon={Plus} onClick={() => setForm({})}>New workspace</Button>} className={`${s.group} ${s.wrap}`}>
        {d.workspaces.map((w) => <Row key={w.id} icon={<WorkspaceTile icon={w.icon} size={36} />} title={w.name} sub={what(w)}>{w.id === now.id ? <span className={s.quiet}>Open in this tab</span> : <Button size="sm" onClick={() => openWorkspace(w.id)}>Switch to it</Button>}
          <Menu label={`More for ${w.name}`} items={[{ label: 'Name and picture', icon: Pencil, onSelect: () => setForm({ edit: w }) }, !w.first && { label: 'Delete', icon: Trash2, danger: true, onSelect: () => setDrop(w) }]} /></Row>)}
        <p className={s.foot}>Projects, calendar, automations, channels, posts and Google are apart. Templates, agents, workflows, sounds and AI sign-ins are shared.</p>
      </Card>
      <Card band title={`New projects in ${now.name}`} className={`${s.group} ${s.wrap}`}>
        <Row title="Length"><Select align="end" label="Length" value={now.settings.seconds} options={lengths.map((x) => ({ value: x, label: lengthWords(x) }))} onChange={(seconds) => keep({ seconds }, `New projects in ${now.name} are ${lengthWords(seconds)} long.`)} /></Row>
        <Row title="Finished videos" sub={now.settings.folder}><Button onClick={open}>Show in Finder</Button></Row>
        <Row title="Product or brand name" sub="The reel lessons look for it in the first seconds"><Brand key={now.id + now.settings.brand} value={now.settings.brand} onSave={(brand) => keep({ brand }, brand ? `The brand is “${brand}”.` : 'No brand name.')} /></Row>
      </Card>
      <Card band title={`Paid AI models in ${month}`} className={s.group}>
        {d.workspaces.map((w) => <Row key={w.id} title={w.name}><span className={s.value}>{usd(w.paidUsd)}</span></Row>)}
        <Row title="Together" sub={d.paidUnknown > 0 ? 'Some paid steps did not say what they cost, so the real sum is higher' : undefined}><span className={s.value}>{usd(d.paidUsd)}{d.monthlyPaidUsd !== null && ` of ${usd(d.monthlyPaidUsd)}`}</span></Row>
        <p className={s.foot}>The monthly limit is one for all workspaces.</p>
      </Card>
      {form && <WorkspaceForm edit={form.edit} onClose={() => setForm(null)} onSaved={(w) => { put(w); setForm(null); }} />}
      {drop && <Confirm danger title={`Delete “${drop.name}”?`} text="Its Zernio and Google sign-ins are removed from this computer. Nothing changes on your channels. A workspace that still has projects, drafts or automations can not be deleted." confirmLabel="Delete" busy={busy} onConfirm={remove} onClose={() => setDrop(null)} />}
    </>
  );
}

function Brand({ value, onSave }) {
  const [t, setT] = useState(value); const save = () => { if (t.trim() !== value) onSave(t.trim()); };
  return <form onSubmit={(e) => { e.preventDefault(); save(); }}><Input label="Product or brand name" value={t} onChange={setT} onBlur={save} maxLength={60} placeholder="None" /></form>;
}
