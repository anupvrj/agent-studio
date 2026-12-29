'use client';
import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Shield } from 'lucide-react';
import { Button, Empty, ErrorState, ModelTag, Search, Select, Skeleton, Status, Table, modelOptionsUrl, useApi } from '@/components/kit';
import { useStudio } from '@/components/Shell';
import { ago } from '@/lib/ago';
import { STATES, agentTitle, appNames, choiceOf, iconFor, jobOf } from '@/lib/agents';
import s from './Agents.module.css';

const SHOW = [{ value: '', label: 'All agents' }, { value: 'help', label: 'Needs you', hint: 'Its account is not signed in' }, { value: 'bash', label: 'May run commands' }, { value: 'unused', label: 'In no workflow' }];

export default function AgentList() {
  const router = useRouter(); const { connections } = useStudio();
  const { data, error, reload } = useApi('/api/agents');
  const apps = useApi('/api/apps').data; const options = useApi(modelOptionsUrl('')).data; const flows = useApi('/api/pipelines').data;
  const work = useApi('/api/activity?limit=200').data;
  const [q, setQ] = useState(''); const [show, setShow] = useState(''); const [on, setOn] = useState('');

  const rows = useMemo(() => {
    const last = new Map(); for (const r of work?.rows || []) if (r.agent && !last.has(r.agent.id)) last.set(r.agent.id, r.at);
    const used = new Set((flows || []).flatMap((p) => (p.stages || []).map((x) => x.agent)));
    return (data || []).map((a) => ({ ...a, id: a.name, title: agentTitle(a.name), job: jobOf(a), appList: appNames(a, apps), last: last.get(a.name), used: used.has(a.name), ...choiceOf({ agent: a, connections: connections.list, options }) }));
  }, [data, work, flows, apps, options, connections.list]);
  if (error && !data) return <div className={s.top}><ErrorState error={error} onRetry={reload} title="Could not load your agents" /></div>;
  if (!data) return <div className={s.top}><Skeleton rows={6} height={72} /></div>;
  if (!data.length) return <Empty title="No agents yet" text="An agent does one job, for example writing the script. Make your first one." action={<Button kind="primary" icon={Plus} href="/agents/new">New agent</Button>} />;

  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const accounts = [...new Set(rows.map((r) => r.first.connection))];
  const list = rows.filter((r) => (!on || r.first.connection === on) && (!show || (show === 'help' ? ['connect', 'ask', 'backup'].includes(r.state) : show === 'bash' ? r.tools.includes('Bash') : !r.used))
    && words.every((w) => `${r.name} ${r.title} ${r.description} ${r.appList.join(' ')} ${r.first.name}`.toLowerCase().includes(w)));
  const nameOf = (id) => connections.list?.find((c) => c.id === id)?.name || id;
  const columns = [
    { key: 'agent', label: 'Agent', render: (r) => { const Icon = iconFor(r.name); return <span className={s.agent}><span className={s.icon}><Icon size={16} strokeWidth={1.75} aria-hidden /></span><span className={s.agentWords}><b>{r.title}</b><small>{r.job}</small></span></span>; } },
    { key: 'model', label: 'Model and account', width: 196, render: (r) => <span className={s.models}><ModelTag name={r.first.name} connection={r.first.connection} strong />{!r.none && <small>Backup: {r.back.name}</small>}</span> },
    { key: 'backup', label: 'Backup', width: 166, render: (r) => (r.none ? <span className={s.dim}>None</span> : <ModelTag name={r.back.name} connection={r.back.connection} />) },
    { key: 'apps', label: 'Apps it can use', width: 124, render: (r) => <span className={s.dim}>{r.appList.join(', ') || 'None'}</span> },
    { key: 'last', label: 'Last used', width: 116, render: (r) => <span className={s.dim}>{r.last ? ago(r.last) : work ? 'Not yet' : ''}</span> },
    { key: 'state', label: 'Status', width: 134, render: (r) => { const [tone, text] = STATES[r.state]; return <Status tone={tone} pill={tone === 'turn'}>{text}</Status>; } },
    { key: 'edit', label: 'Edit', hideLabel: true, width: 88, align: 'right', render: (r) => <Button className={s.edit} href={`/agents/${r.name}`} aria-label={`Edit ${r.title}`}>Edit</Button> },
  ];
  return (
    <div className={s.top}>
      <div className={s.bar}>
        <Search value={q} onChange={setQ} placeholder="Search agents" className={s.search} />
        <div className={s.filters}>
          {accounts.length > 1 && <Select label="Account" value={on} onChange={setOn} options={[{ value: '', label: 'All accounts' }, ...accounts.map((id) => ({ value: id, label: nameOf(id) }))]} />}
          <Select label="Show" value={show} onChange={setShow} options={SHOW} align="end" />
        </div>
      </div>
      <div className={s.agents}><Table label="Agents" rows={list} columns={columns} onRow={(r) => router.push(`/agents/${r.name}`)} rowLabel={(r) => `Open ${r.title}`}
        empty={<Empty title="No agent matches" text="Try another word or another filter." action={<Button onClick={() => { setQ(''); setShow(''); setOn(''); }}>Show all agents</Button>} />} /></div>
      <RulesBand />
    </div>
  );
}

function RulesBand() {
  const { data } = useApi('/api/rules');
  if (!data?.length) return null;
  const some = data.filter((r) => r.pack === 'global').concat(data).slice(0, 3).map((r) => r.title[0].toLowerCase() + r.title.slice(1).replace(/\.$/, ''));
  return (
    <section className={s.band} aria-label="Rules">
      <Shield size={20} strokeWidth={1.75} aria-hidden />
      <div><b>Rules your agents must follow, on every model</b><p>For example: {some.join(', ')}.</p></div>
      <Button href="/agents?tab=rules">View rules</Button>
    </section>
  );
}
