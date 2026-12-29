'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, Confirm, ErrorState, Select, Skeleton, Status, Table, useApi, useToast } from '@/components/kit';
import { api } from '@/lib/api';
import { count } from '@/lib/ago';
import { useStudio } from '@/components/Shell';
import { connectionsChanged } from './Connections';
import { StepsTable, usePickedWorkflow, useStepRows } from './StepsTable';
import { usd } from './connections';
import s from './AiModels.module.css';

export default function Steps() {
  const router = useRouter();
  const { list, workflow, choose, error, reload, setData } = usePickedWorkflow();
  const data = useStepRows(workflow);
  if (error) return <div className={s.top}><ErrorState error={error} onRetry={reload} title="Could not load your workflows" /></div>;
  if (!list) return <div className={s.top}><Skeleton rows={6} height={54} /></div>;
  return (
    <div className={s.top}>
      <section aria-labelledby="steps-h">
        <div className={s.h2row}>
          <h2 id="steps-h">Models by step</h2>
          {list.length > 0 && <div className={s.tools}>
            <Select label="Workflow" value={workflow?.id} onChange={(id) => { choose(id); router.replace(`/ai-models?tab=steps&workflow=${encodeURIComponent(id)}`, { scroll: false }); }} options={list.map((p) => ({ value: p.id, label: p.name || p.id }))} width={260} align="end" />
            {workflow && <Link className={s.link} href={`/workflows/${encodeURIComponent(workflow.id)}`}>Edit all steps</Link>}
          </div>}
        </div>
        <StepsTable workflow={workflow} data={data} edit onSaved={(next) => { setData((l) => (l || []).map((p) => (p.id === next.id ? next : p))); connectionsChanged(); return reload(); }}
          onConnect={(id) => router.push(`/ai-models?connect=${encodeURIComponent(id)}`)} />
        <p className={s.after}>{data.skipped > 0 && `${count(data.skipped, 'step')} of this workflow ${data.skipped === 1 ? 'runs a script and needs' : 'run a script and need'} no model. `}A change counts for new projects. A backup that costs money always asks you first.</p>
      </section>
      <Prices />
    </div>
  );
}

const LIMIT = 'Uses one short question on your Claude plan';
/** Claude models: what they cost, what each is good at, and the suggested one per agent. */
function Prices() {
  const toast = useToast(); const { connections } = useStudio();
  const { data, error, reload } = useApi('/api/models');
  const [older, setOlder] = useState(false); const [busy, setBusy] = useState(''); const [ask, setAsk] = useState(false);
  const agents = useApi('/api/agents');
  if (error && !data) return <ErrorState error={error} onRetry={reload} title="Could not load the prices" />;
  if (!data) return null;
  const claude = connections.list?.find((c) => c.id === 'claude-plan')?.status === 'ready';
  const check = async (m) => {
    setBusy(m.id);
    try { const r = await api.post('/api/models/check', { model: m.id }); toast(r.ok ? `${m.name} works.` : r.error || 'It did not answer.', r.ok ? undefined : 'error'); await reload(); } catch (e) { toast(e.message, 'error'); }
    setBusy('');
  };
  // Agents that already run on another AI keep it: the suggestions are Claude models.
  const change = (agents.data || []).filter((a) => { const r = data.recommended?.[a.name]; return r && (a.provider || 'claude') === 'claude' && a.model !== r.model; });
  const nameOf = (id) => [...data.models, ...data.aliases].find((m) => m.id === id)?.name.replace(/^Claude /, '') || id;
  const apply = async () => {
    setBusy('all');
    try { const r = await api.post('/api/models/apply-recommended', { names: change.map((a) => a.name) }); toast(`${count(r.changed?.length || 0, 'agent')} changed.`); agents.reload(); reload(); connectionsChanged(); setAsk(false); } catch (e) { toast(e.message, 'error'); }
    setBusy('');
  };
  const rows = data.models.filter((m) => older || !m.older);
  return (
    <section aria-labelledby="prices-h">
      <div className={s.h2row}><h2 id="prices-h">Claude models and prices</h2>{change.length > 0 && <Button onClick={() => setAsk(true)}>Use suggested models ({change.length})</Button>}</div>
      <div className={s.prices}><Table label="Claude models and prices" rows={rows} columns={[
        { key: 'name', label: 'Model', width: 190, render: (m) => <b className={s.step} title={m.id}>{m.name.replace(/^Claude /, '')}</b> },
        { key: 'blurb', label: 'Good for', render: (m) => m.blurb || 'Older model' },
        { key: 'price', label: 'Per million tokens', width: 210, render: (m) => <span className={s.nums} title={`${m.cacheRead != null ? `Text it has read before: ${usd(m.cacheRead)}. ` : ''}${m.maxOutput ? `Writes up to ${m.maxOutput.toLocaleString('en-US')} tokens.` : ''}`}>{usd(m.input)} in, {usd(m.output)} out</span> },
        { key: 'context', label: 'Reads up to', width: 130, render: (m) => <span className={s.nums}>{m.context >= 1e6 ? `${m.context / 1e6} million` : `${Math.round(m.context / 1000)},000`}</span> },
        { key: 'agents', label: 'Used by', width: 110, render: (m) => (m.agents?.length ? <span title={m.agents.join(', ')}>{count(m.agents.length, 'agent')}</span> : 'None') },
        { key: 'check', label: 'Access', width: 170, align: 'right', render: (m) => <span className={s.access}>{m.check && <Status tone={m.check.ok ? 'ok' : 'bad'}>{m.check.ok ? 'Works' : 'No access'}</Status>}<Button size="sm" busy={busy === m.id} disabled={!claude || !!busy} title={claude ? LIMIT : 'Sign in to Claude first'} onClick={() => check(m)}>Check</Button></span> }]} /></div>
      <p className={s.after}><button type="button" className={s.textButton} aria-expanded={older} onClick={() => setOlder(!older)}>{older ? 'Hide older models' : 'Show older models'}</button> <span>Anthropic’s list prices of {data.catalogDate}. In your Claude plan you do not pay per use. Check asks one short question on your plan.</span></p>
      {ask && (
        <Confirm title="Use the suggested models?" text="This changes the model of these agents. Steps with their own choice keep it." confirmLabel={`Change ${count(change.length, 'agent')}`} busy={busy === 'all'} onConfirm={apply} onClose={() => setAsk(false)}>
          <ul className={s.impact}>{change.map((a) => <li key={a.name}><div><b>{a.name}</b><span>{data.recommended[a.name].why}</span></div><span className={s.via}>{nameOf(a.model || 'inherit')} to {nameOf(data.recommended[a.name].model)}</span></li>)}</ul>
        </Confirm>
      )}
    </section>
  );
}
