'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, Copy, Network, Play, Plus, Settings2, Trash2, Undo2 } from 'lucide-react';
import { Button, Confirm, Empty, ErrorState, Menu, Note, Page, PageHead, Select, Skeleton, Status, modelOptionsUrl, refreshApi, useApi, useToast } from '@/components/kit';
import { useStudio } from '@/components/Shell';
import { api } from '@/lib/api';
import { count } from '@/lib/ago';
import { useUnsaved } from '@/lib/unsaved';
import { AddStep, NewWorkflow, RunWorkflow, WorkflowSettings } from './Dialogs';
import StepCards from './StepCards';
import StepPanel, { Always } from './StepPanel';
import * as m from './model';
import s from './Workflows.module.css';

const Graph = dynamic(() => import('./Graph'), { ssr: false, loading: () => <Skeleton height={560} /> });
const LAST = 'studio.workflow'; // the one that was open last, on this computer only

/** /workflows opens the last workflow, or the first one. */
export function WorkflowHome() {
  const router = useRouter(); const ask = useSearchParams().get('new'); const { data, error, reload } = useApi('/api/pipelines'); const [making, setMaking] = useState(false);
  useEffect(() => {
    if (ask) { setMaking(true); return; }
    if (!data?.length || making) return;
    let last = ''; try { last = localStorage.getItem(LAST) || ''; } catch { /* private window */ }
    const good = data.filter((p) => !p.error); const p = good.find((x) => x.id === last) || good.find((x) => x.id === 'reel-v2') || good[0];
    if (p) router.replace(`/workflows/${p.id}`);
  }, [data, ask, making, router]);
  return (
    <Page>
      <PageHead title="Workflows" actions={<Button kind="primary" icon={Plus} onClick={() => setMaking(true)}>New workflow</Button>} />
      {error && !data ? <ErrorState error={error} onRetry={reload} title="Could not load your workflows" /> : data && !data.some((p) => !p.error) ? <Empty title="No workflow yet" text="A workflow is the list of steps your agents follow, one after the other." action={<Button kind="primary" icon={Plus} onClick={() => setMaking(true)}>New workflow</Button>} /> : <Skeleton rows={3} height={96} />}
      {making && <NewWorkflow list={data || []} onClose={() => { setMaking(false); if (ask) router.replace('/workflows'); }} />}
    </Page>
  );
}

export default function WorkflowPage({ id }) {
  const { data, error, reload } = useApi(`/api/pipelines/${encodeURIComponent(id)}`);
  useEffect(() => { if (data) try { localStorage.setItem(LAST, id); } catch { /* private window */ } }, [data, id]);
  if (data) return <Editor key={id} id={id} first={data} />;
  return <Page><PageHead title={m.stepName(id)} />{error ? (/not found/i.test(error.message) ? <Empty title="This workflow does not exist" text="It may have been renamed or removed." action={<Button href="/workflows">Open workflows</Button>} /> : <ErrorState error={error} onRetry={reload} title="Could not load this workflow" />) : <Skeleton rows={3} height={96} />}</Page>;
}

function Editor({ id, first }) {
  const router = useRouter(); const toast = useToast(); const { connections } = useStudio(); const graph = useSearchParams().get('view') === 'graph';
  const [saved, setSaved] = useState(() => m.open(first)); const [w, setW] = useState(saved);
  const [picked, setPicked] = useState(() => m.levels(saved.stages)[0]?.[0]?.key || ''); const [open, setOpen] = useState(''); const [busy, setBusy] = useState(false); const [back, setBack] = useState(false); const [say, setSay] = useState('');
  const [found, setFound] = useState(first.problems || []);
  const agents = useApi('/api/agents').data; const list = useApi('/api/pipelines').data; const options = useApi(modelOptionsUrl('')).data; const times = useApi('/api/stage-times').data;
  const projects = useApi(`/api/projects?workflow=${encodeURIComponent(id)}&limit=5`).data; const autos = useApi('/api/automations').data;
  const text = useMemo(() => JSON.stringify(m.build(w)), [w]); const dirty = useMemo(() => text !== JSON.stringify(m.build(saved)), [text, saved]);
  const { kept, forget, ask } = useUnsaved({ key: `workflow:${id}`, dirty, value: { w, saved }, what: saved.name });
  useEffect(() => { const k = kept(); if (k?.w && JSON.stringify(k.saved) === JSON.stringify(saved) && JSON.stringify(k.w) !== JSON.stringify(saved)) { setW(k.w); setBack(true); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // The check of the Studio itself, shortly after each change.
  useEffect(() => { if (!dirty) { setFound(saved.stages.length ? first.problems || [] : ['Add at least one stage.']); return undefined; } const t = setTimeout(() => api.post('/api/pipelines/validate', { pipeline: JSON.parse(text) }).then((r) => setFound(r.problems)).catch(() => {}), 300); return () => clearTimeout(t); }, [text, dirty, saved, first]);

  const setStages = useCallback((fn) => setW((x) => ({ ...x, stages: fn(x.stages) })), []);
  const problems = useMemo(() => found.map((p) => m.explain(p, w.stages)), [found, w.stages]);
  // On a phone the panel stands far below the cards, so choosing a step goes there.
  const pick = (key) => { setPicked(key); if (matchMedia('(max-width: 760px)').matches) setTimeout(() => document.getElementById('step')?.scrollIntoView({ block: 'start' }), 50); };
  const [fitAt, setFit] = useState(0);
  const problemKeys = useMemo(() => new Set(problems.map((p) => p.key).filter(Boolean)), [problems]);
  const step = w.stages.find((x) => x.key === picked); const name = (x) => m.stepName(x?.id);

  /** Tell what a change of order did to the files, and let it be undone. */
  const told = (lost, words) => {
    const before = w; const l = (lost || []).filter((x) => x.to && x.from).map((x) => `${name(x.to)} no longer gets “${x.name}” from ${name(x.from)}`);
    const msg = [words, l.slice(0, 2).join('. '), l.length > 2 ? `and ${l.length - 2} more files` : ''].filter(Boolean).join(l.length ? '. ' : ' ').replace(/\.\. /g, '. ').replace(/([^.])$/, '$1.');
    setSay(msg); toast(msg, { action: { label: 'Undo', onClick: () => setW(before) } });
  };
  const moveTo = (key, slot) => {
    const max = m.slotsFor(w.stages, key); const now = m.slotOf(w.stages, key); if (slot < 0 || slot > max || slot === now) { if (slot !== now) setSay(`${name(w.stages.find((x) => x.key === key))} is already ${slot < 0 ? 'first' : 'last'}.`); return; }
    const r = m.move(w.stages, key, slot); const g = m.levels(r.stages); const i = g.findIndex((l) => l.some((x) => x.key === key)); const with_ = g[i].filter((x) => x.key !== key).map(name);
    setW((x) => ({ ...x, stages: r.stages })); setPicked(key);
    told(r.lost, `${name(w.stages.find((x) => x.key === key))} now works ${with_.length ? `at the same time as ${with_.join(' and ')}` : i === 0 ? 'first' : `after ${g[i - 1].map(name).join(' and ')}`}.`);
    setTimeout(() => document.querySelector(`[data-step="${CSS.escape(key)}"]`)?.focus(), 60);
  };
  // One place earlier or later. A place that comes out the same (the files decide the order there) is passed over.
  const nudge = (key, by) => { const now = m.slotOf(w.stages, key); const max = m.slotsFor(w.stages, key); let to = now + by; while (to > 0 && to < max && m.slotOf(m.move(w.stages, key, to).stages, key) === now) to += by; moveTo(key, to); };
  const removeStep = (key) => { const x = w.stages.find((y) => y.key === key); const r = m.remove(w.stages, key); setW((y) => ({ ...y, stages: r.stages })); if (picked === key) setPicked(x.needs[0] || r.stages[0]?.key || ''); told(r.lost, `${name(x)} removed.`); };
  const addStep = (agent) => { const r = m.add(w.stages, agent, picked && step ? picked : undefined); setW((x) => ({ ...x, stages: r.stages })); setPicked(r.key); setOpen(''); toast('Step added. Say in “Instructions” what it does here.'); };
  const fix = (p) => { if (p.fix) setStages(p.fix); else if (p.graph) view(true); else if (p.add) setOpen('add'); if (p.key) { setPicked(p.key); setTimeout(() => document.getElementById('step')?.scrollIntoView({ block: 'nearest' }), 50); } };
  const view = (on) => router.replace(`/workflows/${id}${on ? '?view=graph' : ''}`, { scroll: false });

  const save = async () => {
    setBusy(true);
    try {
      const next = await api.post('/api/pipelines', { pipeline: JSON.parse(text), previousId: id });
      forget(); setBack(false); const o = m.open(next); const at = w.stages.findIndex((x) => x.key === picked); setSaved(o); setW(o); setPicked(o.stages[at]?.key || o.stages[0]?.key || ''); setFound(next.problems || []);
      refreshApi('/api/pipelines'); toast(`${next.name} saved.`); setBusy(false);
      if (next.id !== id) router.replace(`/workflows/${next.id}`);
      return next;
    } catch (e) { toast(e.message.split('\n').map((x) => m.explain(x, w.stages).text).join(' '), 'error'); setBusy(false); return null; }
  };
  const del = async () => { setBusy(true); try { await api.del(`/api/pipelines/${encodeURIComponent(id)}`); forget(); refreshApi('/api/pipelines'); toast(`${saved.name} removed. The file is in .studio/trash.`); router.push('/workflows'); } catch (e) { toast(e.message, 'error'); setBusy(false); } };

  const auto = (autos || []).filter((a) => a.pipelineId === id || a.steps?.some((x) => x.pipelineId === id)); const uses = [projects?.total > 0 && count(projects.total, 'project'), auto.length > 0 && count(auto.length, 'automation')].filter(Boolean);
  const timed = w.stages.map((x) => times?.[x.id]?.min).filter(Boolean); const total = m.levels(w.stages).reduce((t, g) => t + Math.max(0, ...g.map((x) => times?.[x.id]?.min || 0)), 0);
  const slot = step ? m.slotOf(w.stages, step.key) : 0;
  const stepMenu = step && [
    { label: 'Move earlier', icon: ArrowLeft, disabled: slot <= 0, onSelect: () => nudge(step.key, -1) }, { label: 'Move later', icon: ArrowRight, disabled: slot >= m.slotsFor(w.stages, step.key), onSelect: () => nudge(step.key, 1) },
    { label: 'Duplicate step', icon: Copy, onSelect: () => { const r = m.copy(w.stages, step.key); setW((x) => ({ ...x, stages: r.stages })); setPicked(r.key); toast('Step duplicated.'); } }, '-', { label: 'Remove step', icon: Trash2, danger: true, onSelect: () => removeStep(step.key) },
  ];
  return (
    <Page>
      <PageHead title={w.name || id} sub={projects && autos && uses.length ? `Used by ${uses.join(' and ')}` : undefined} actions={<>
        {dirty && <Status tone="turn">Not saved</Status>}
        <Menu label="More" items={[{ label: 'Start a project', icon: Play, disabled: problems.length > 0, onSelect: () => setOpen('run') }, { label: 'Workflow settings', icon: Settings2, onSelect: () => setOpen('settings') }, dirty && { label: 'Undo all changes', icon: Undo2, onSelect: () => { setW(saved); setBack(false); forget(); } }, '-', { label: 'Remove workflow', icon: Trash2, danger: true, onSelect: () => setOpen('remove') }]} />
        <Button onClick={() => setOpen('copy')}>Duplicate</Button>
        <Button kind="primary" busy={busy} disabled={!dirty} onClick={save}>Save</Button>
      </>} />
      <div className={s.top}>
        <div className={s.bar}>
          <Select label="Workflow" width={240} value={id} onChange={(v) => { if (v !== id) router.push(`/workflows/${v}`); }} options={(list || [{ id, name: saved.name, stages: saved.stages }]).map((p) => ({ value: p.id, label: p.name, hint: p.error ? 'The file can’t be read' : p.problems?.length ? count(p.problems.length, 'problem') : count(p.stages.length, 'step'), disabled: !!p.error }))} />
          <Button icon={Plus} onClick={() => setOpen('new')}>New workflow</Button>
          <Button kind="ghost" icon={graph ? ArrowLeft : Network} onClick={() => view(!graph)}>{graph ? 'Back to the steps' : 'Edit as a graph'}</Button>
          {total >= 1 && <span className={s.total} title={`Measured in your past projects, ${timed.length} of ${w.stages.length} steps`}>About {Math.round(total)} minutes{timed.length < w.stages.length ? ', some steps not timed yet' : ''}</span>}
        </div>
        {back && dirty && <Note tone="info" title="Your changes from before are here" action={<Button onClick={() => { setW(saved); setBack(false); forget(); }}>Discard them</Button>}>They are not saved yet.</Note>}
        {problems.length > 0 && w.stages.length > 0 && (
          <Note tone="bad" title={`${count(problems.length, 'thing')} to fix before you can save`}><ul className={s.fixes}>{problems.map((p) => <li key={p.text}><span>{p.text}</span><Button size="sm" onClick={() => fix(p)}>{p.label}</Button></li>)}</ul></Note>
        )}
        {!w.stages.length ? <Empty title="No steps yet" text="Each step is done by one agent. The next step reads what it made." action={<Button kind="primary" icon={Plus} onClick={() => setOpen('add')}>Add the first step</Button>} />
          : graph ? <><Graph fit={fitAt} stages={w.stages} setStages={setStages} layout={w.layout} setLayout={(fn) => setW((x) => ({ ...x, layout: fn(x.layout) }))} selected={picked} onSelect={setPicked} agents={agents} problemKeys={problemKeys} onLost={(lost, words) => (lost ? told(lost, words) : toast(words, 'error'))} /><div className={s.under}><p className={s.quiet}>Connect the right dot of a step to the left dot of the next. Select a line or a step and press Delete to remove it.</p><span className={s.underButtons}><Button onClick={() => { setW((x) => ({ ...x, layout: m.places(x.stages) })); setFit((n) => n + 1); }}>Tidy up</Button><Button icon={Plus} onClick={() => setOpen('add')}>Add a step</Button></span></div></>
            : <StepCards stages={w.stages} selected={picked} onSelect={pick} onMove={(key, other, where) => moveTo(key, m.slotNear(w.stages, key, other, where))} onNudge={nudge} onAdd={() => setOpen('add')} agents={agents} connections={connections.list} options={options} times={times} problemKeys={problemKeys} />}
        <p className={s.sr} role="status">{say}</p>
        {w.stages.length > 0 && (
          <div className={s.lower} id="step">
            {step ? <StepPanel key={step.key} step={step} stages={w.stages} setStages={setStages} agents={agents} connections={connections.list} problems={problems.filter((p) => p.key === step.key)} menu={stepMenu} /> : <section className={s.panel}><p className={s.quiet}>Choose a step to see its agent, model and files.</p></section>}
            <aside className={s.asides}><Always /><UsedBy projects={projects} autos={auto} /></aside>
          </div>
        )}
      </div>
      {open === 'add' && <AddStep agents={agents} after={step && name(step)} onPick={addStep} onClose={() => setOpen('')} />}
      {open === 'new' && <NewWorkflow list={list || []} onClose={() => setOpen('')} />}
      {open === 'copy' && <NewWorkflow list={list || []} copy={{ ...m.build(w), name: w.name }} onClose={() => setOpen('')} />}
      {open === 'run' && <RunWorkflow workflow={w} before={dirty ? save : undefined} onClose={() => setOpen('')} />}
      {open === 'settings' && <WorkflowSettings w={w} set={(patch) => setW((x) => ({ ...x, ...patch }))} was={id} onClose={() => setOpen('')} />}
      {open === 'remove' && <Confirm danger busy={busy} title={`Remove ${saved.name}?`} text="The file moves to .studio/trash. Projects made with it stay." confirmLabel="Remove workflow" onConfirm={del} onClose={() => setOpen('')}>{auto.length > 0 && <Note tone="turn" title={`${count(auto.length, 'automation')} will stop working`}>{auto.map((a) => a.name).join(', ')}</Note>}</Confirm>}
      {ask}
    </Page>
  );
}

function UsedBy({ projects, autos }) {
  if (!projects?.projects?.length && !autos.length) return null;
  return (
    <section className={s.side}>
      <h3>Used by</h3>
      <ul className={s.uses}>{(projects?.projects || []).map((p) => <li key={p.id}><Link href={`/projects/${p.id}`}>{p.title}</Link></li>)}{autos.map((a) => <li key={a.id}><Link href="/automations">{a.name}</Link><small>Automation</small></li>)}</ul>
      {projects?.total > 5 && <p><Link href="/projects">See all {projects.total} projects</Link></p>}
    </section>
  );
}
