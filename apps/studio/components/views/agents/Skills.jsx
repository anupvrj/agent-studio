'use client';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { GitBranch, PenLine, Plus, Upload } from 'lucide-react';
import { Button, Checkbox, Dialog, Empty, ErrorState, Field, Input, Menu, PageHead, Search, Select, Skeleton, Status, Switch, Table, Textarea, refreshApi, useApi, useToast } from '@/components/kit';
import { api } from '@/lib/api';
import { count } from '@/lib/ago';
import { SOURCE } from './data';
import s from './Agents.module.css';

const WHERE = [{ value: 'suite', label: 'In the Studio' }, { value: 'user', label: 'On your computer', hint: 'In ~/.claude/skills' }, { value: 'all', label: 'Everywhere' }];
const SHOW = [{ value: '', label: 'All' }, { value: 'on', label: 'On' }, { value: 'off', label: 'Off' }, { value: 'used', label: 'Used by an agent' }, { value: 'risk', label: 'With warnings' }];
const suite = (k) => k.source !== 'user';
/** Two skills can have the same name: one in the Studio, one on the computer. The Studio's own is the one without an id. */
export const skillHref = (k, all) => `/agents/skills/${encodeURIComponent(k.name)}${k.id === ofName(all, k.name)?.id ? '' : `?id=${encodeURIComponent(k.id)}`}`;
export const ofName = (all, name) => { const l = (all || []).filter((x) => x.name === name); return l.find((x) => suite(x) && x.enabled) || l.find(suite) || l[0]; };

export default function Skills({ tabs }) {
  const router = useRouter(); const toast = useToast();
  const { data, error, reload, setData } = useApi('/api/skills');
  const [q, setQ] = useState(''); const [where, setWhere] = useState('suite'); const [show, setShow] = useState(''); const [making, setMaking] = useState(false); const [busy, setBusy] = useState('');
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const rows = (data || []).filter((k) => (where === 'all' || (where === 'user') === !suite(k)) && (!show || (show === 'on' ? k.enabled : show === 'off' ? !k.enabled : show === 'used' ? k.usedBy?.length : k.origin?.flagsAtImport > 0))
    && words.every((w) => `${k.name} ${k.description}`.toLowerCase().includes(w)));
  const flip = async (k, on) => {
    setBusy(k.id); setData((l) => l.map((x) => (x.id === k.id ? { ...x, enabled: on } : x)));
    try { await api.post('/api/skills/enable', { id: k.id, enabled: on }); toast(`${k.name} is ${on ? 'on' : 'off'}.`); } catch (e) { toast(e.message, 'error'); }
    await reload(); setBusy('');
  };
  const columns = [
    { key: 'name', label: 'Skill', render: (k) => <span className={s.agentWords}><b>{k.name}</b><small title={k.description}>{k.description || 'No description'}</small></span> },
    { key: 'source', label: 'From', width: 130, render: (k) => <span className={s.dim} title={SOURCE[k.source]?.[1]}>{SOURCE[k.source]?.[0] || k.source}</span> },
    { key: 'used', label: 'Used by', width: 120, render: (k) => <span className={s.dim}>{k.usedBy?.length ? count(k.usedBy.length, 'agent') : 'No agent'}</span> },
    { key: 'risk', label: 'Check', width: 130, render: (k) => (k.origin?.flagsAtImport > 0 ? <Status tone="turn">{count(k.origin.flagsAtImport, 'warning')}</Status> : <span className={s.dim}>{k.origin ? 'No warnings' : ''}</span>) },
    { key: 'on', label: 'On', width: 70, align: 'right', render: (k) => (k.source === 'user' || k.source === 'project' ? <span className={`${s.dim} ${s.nowrap}`} title={SOURCE[k.source][1]}>Always</span> : <Switch label={`Turn ${k.name} ${k.enabled ? 'off' : 'on'}`} checked={k.enabled} disabled={!!busy} title={k.nameTaken ? 'Another skill with this name is on' : undefined} onChange={(on) => flip(k, on)} />) },
  ];
  return (
    <>
      <PageHead title="Skills"
        actions={<Menu text="Add a skill" icon={Plus} items={[{ label: 'Write one', icon: PenLine, onSelect: () => setMaking(true) }, { label: 'Import from GitHub', icon: GitBranch, href: '/agents?tab=skills&view=import' }, { label: 'Upload files', icon: Upload, href: '/agents?tab=skills&view=upload' }]} kind="primary" />} />
      {tabs}
      <div className={`${s.top} ${s.skills}`}>
        <div className={s.bar}><Search value={q} onChange={setQ} placeholder="Search skills" className={s.search} /><div className={s.filters}><Select label="Show" value={show} onChange={setShow} options={SHOW} align="end" /><Select label="Where" value={where} onChange={setWhere} options={WHERE} align="end" /></div></div>
        {!data ? (error ? <ErrorState error={error} onRetry={reload} title="Could not load your skills" /> : <Skeleton rows={6} height={60} />)
          : <Table key={where + show + q} label="Skills" rows={rows} columns={columns} onRow={(k) => router.push(skillHref(k, data))} rowLabel={(k) => `Open ${k.name}`}
            empty={words.length || show ? <Empty title="No skill matches" text="Try another word or another filter." action={<Button onClick={() => { setQ(''); setShow(''); setWhere('all'); }}>Show all skills</Button>} /> : <Empty title="No skills here yet" text="Write one, import it from GitHub or upload files." action={<Button kind="primary" icon={Plus} onClick={() => setMaking(true)}>Write a skill</Button>} />} />}
      </div>
      {making && <NewSkill onClose={() => setMaking(false)} />}
    </>
  );
}

function NewSkill({ onClose }) {
  const router = useRouter(); const toast = useToast();
  const [f, setF] = useState({ name: '', description: '', body: '# How to do it\n\n1. \n', enable: true }); const [busy, setBusy] = useState(false); const [bad, setBad] = useState('');
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const save = async () => { setBusy(true); setBad(''); try { const k = await api.post('/api/skills', f); refreshApi('/api/skills'); toast(`${k.name} created.`); router.push(`/agents/skills/${encodeURIComponent(k.name)}`); } catch (e) { setBad(e.message); setBusy(false); } };
  return (
    <Dialog title="Write a skill" sub="A short guide an agent can load when it needs it." width={680} onClose={onClose} footerStart={<Checkbox checked={f.enable} onChange={set('enable')} label="Turn it on now" />} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" busy={busy} disabled={!f.name.trim() || !f.description.trim()} onClick={save}>Create skill</Button></>}>
      <div className={s.stack}>
        <Field label="Name" hint="Small letters with dashes." error={bad}><Input value={f.name} onChange={set('name')} placeholder="viral-reel-script" spellCheck={false} data-autofocus /></Field>
        <Field label="When to use it" hint="Claude reads this line to decide."><Textarea value={f.description} onChange={set('description')} rows={2} grow placeholder="Use for the script of a short video." /></Field>
        <Field label="Instructions"><Textarea value={f.body} onChange={set('body')} rows={9} /></Field>
      </div>
    </Dialog>
  );
}
