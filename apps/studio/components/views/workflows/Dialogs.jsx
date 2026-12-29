'use client';
import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Dialog, Drawer, Field, Input, Search, Select, Skeleton, Textarea, refreshApi, useApi, useToast } from '@/components/kit';
import { api } from '@/lib/api';
import { count } from '@/lib/ago';
import { agentTitle, iconFor, jobOf } from '@/lib/agents';
import { PickMany } from '../agents/parts';
import { slug, stepName, typed } from './model';
import s from './Workflows.module.css';

const freeName = (name, list) => { let n = name; for (let i = 2; list?.some((p) => p.id === slug(n)); i++) n = `${name} ${i}`; return n; };
/** A new workflow: empty, or a copy. It is saved at once, so it can never be lost. */
export function NewWorkflow({ list, copy, onClose }) {
  const router = useRouter(); const toast = useToast();
  const [name, setName] = useState(() => (copy ? freeName(`${copy.name} copy`, list) : '')); const [from, setFrom] = useState(''); const [busy, setBusy] = useState(false); const [bad, setBad] = useState(''); const id = slug(name);
  const go = async () => {
    if (!id || busy) return; setBusy(true); setBad('');
    try {
      const now = await api.get('/api/pipelines'); // the newest list, so no file is written over
      if (now.some((p) => p.id === id)) { setBad('A workflow with this name exists already.'); setBusy(false); return; }
      const { problems, ...src } = copy || now.find((p) => p.id === from) || { description: '', input: { label: 'Goal', placeholder: '' }, rules: [], concurrency: 2, stages: [] };
      await api.post('/api/pipelines', { pipeline: { ...src, id, name: name.trim() } });
      refreshApi('/api/pipelines'); toast(`${name.trim()} created.`); onClose(); router.push(`/workflows/${id}`);
    } catch (e) { setBad(e.message); setBusy(false); }
  };
  return (
    <Dialog title={copy ? 'Duplicate this workflow' : 'New workflow'} sub={copy ? 'With the changes you see now. The original stays as it is.' : undefined} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" busy={busy} disabled={!id} onClick={go}>{copy ? 'Duplicate' : 'Create'}</Button></>}>
      <div className={s.stack}>
        <Field label="Name" hint={id ? `Saved as pipelines/${id}.yaml` : 'For example: Explainer reel'} error={bad}><Input value={name} onChange={(v) => { setName(v); setBad(''); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } }} data-autofocus /></Field>
        {!copy && <Field label="Start from"><Select width="100%" value={from} onChange={setFrom} options={[{ value: '', label: 'No steps' }, ...list.filter((p) => !p.error).map((p) => ({ value: p.id, label: p.name, hint: count(p.stages.length, 'step') }))]} /></Field>}
      </div>
    </Dialog>
  );
}

export function AddStep({ agents, after, onPick, onClose }) {
  const [q, setQ] = useState(''); const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = (agents || []).filter((a) => words.every((w) => `${a.name} ${a.description}`.toLowerCase().includes(w)));
  return (
    <Dialog title="Add a step" sub={after ? `It comes after ${after}. You can move it.` : 'Choose who does it.'} width={560} onClose={onClose} footerStart={<Button href="/agents/new">New agent</Button>} footer={<Button onClick={onClose}>Cancel</Button>}>
      <div className={s.stack}>
        <Search value={q} onChange={setQ} placeholder="Search agents" width="100%" />
        {!agents ? <Skeleton rows={4} /> : <ul className={s.agents}>{list.map((a) => { const Icon = iconFor(a.name); return <li key={a.name}><button type="button" onClick={() => onPick(a.name)}><span className={s.icon}><Icon size={16} strokeWidth={1.75} aria-hidden /></span><span><b>{agentTitle(a.name)}</b><small>{jobOf(a)}</small></span></button></li>; })}</ul>}
        {agents && !list.length && <p className={s.quiet}>No agent matches.</p>}
      </div>
    </Dialog>
  );
}

export function RunWorkflow({ workflow, before, onClose }) {
  const router = useRouter(); const [goal, setGoal] = useState(''); const [busy, setBusy] = useState(false); const [bad, setBad] = useState('');
  const go = async () => {
    setBusy(true); setBad('');
    try { if (before && !(await before())) { setBusy(false); return; } const r = await api.post('/api/runs', { pipelineId: workflow.id, goal: goal.trim() }); router.push(`/projects/${r.id}`); } catch (e) { setBad(e.message); setBusy(false); }
  };
  const gates = workflow.stages.filter((x) => x.gate === 'approval').length;
  return (
    <Dialog title={`Start a project with ${workflow.name}`} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" busy={busy} disabled={!goal.trim()} onClick={go}>{before ? 'Save and start' : 'Start'}</Button></>}>
      <div className={s.stack}>
        <Field label={workflow.input?.label || 'Goal'} hint="Every step sees this." error={bad}><Textarea value={goal} onChange={setGoal} rows={4} grow placeholder={workflow.input?.placeholder || 'A topic, some text or a link'} data-autofocus /></Field>
        <p className={s.quiet}>{count(workflow.stages.length, 'step')} on your own AI accounts. {gates ? `It stops ${count(gates, 'time')} for your approval.` : 'It does not stop for your approval.'} You can stop it at any time.</p>
      </div>
    </Dialog>
  );
}

export function WorkflowSettings({ w, set, was, onClose }) {
  const rules = useApi('/api/rules').data;
  const options = useMemo(() => { const l = rules || []; return [...[...new Set(l.map((r) => r.pack))].map((p) => ({ value: `${p}/*`, label: `All of “${p}”`, sub: `${count(l.filter((r) => r.pack === p).length, 'rule')}, and the ones you add later`, group: 'Whole packs' })), ...l.map((r) => ({ value: r.id, label: r.title, group: stepName(r.pack) }))]; }, [rules]);
  return (
    <Drawer title="Workflow settings" sub="Press Save on the page to keep your changes." width={560} onClose={onClose} footer={<Button kind="primary" onClick={onClose}>Done</Button>}>
      <div className={s.stack}>
        <Field label="Name"><Input value={w.name} onChange={(v) => set({ name: v })} /></Field>
        <Field label="Description"><Textarea value={w.description} onChange={(v) => set({ description: v })} rows={2} grow /></Field>
        <Field label="What you are asked for" hint="The question when a project starts."><Input value={w.input?.label || ''} onChange={(v) => set({ input: { ...w.input, label: v } })} placeholder="Goal" /></Field>
        <Field label="Example in the empty box"><Input value={w.input?.placeholder || ''} onChange={(v) => set({ input: { ...w.input, placeholder: v } })} /></Field>
        <div className={s.grid}>
          <Field label="Steps at the same time" hint="From 1 to 6."><Input type="number" min="1" max="6" value={w.concurrency ?? ''} onChange={(v) => set({ concurrency: v === '' ? '' : Math.min(6, Math.max(1, Math.round(Number(v)) || 1)) })} /></Field>
          <Field label="Most to spend per step, in $" hint="Empty means no limit."><Input type="number" min="0" step="0.5" value={w.maxBudgetUsdPerStage ?? ''} onChange={(v) => set({ maxBudgetUsdPerStage: v === '' ? undefined : Number(v) })} placeholder="No limit" /></Field>
        </div>
        <Field label="File name" hint={w.id !== was ? 'The file gets this name when you save.' : `Saved as pipelines/${w.id}.yaml`}><Input value={w.id} spellCheck={false} onChange={(v) => set({ id: typed(v) })} /></Field>
        <section><h3 className={s.h3}>Rules for every step</h3><PickMany noun="rule" options={options} value={w.rules || []} onChange={(v) => set({ rules: v })} placeholder="Search rules" empty="No rule chosen." /></section>
      </div>
    </Drawer>
  );
}
