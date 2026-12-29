'use client';
import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowDown, ArrowUp, Bot, Clapperboard, History, Play, Plus, Trash2, Users } from 'lucide-react';
import { Button, Confirm, Drawer, ErrorState, IconButton, Menu, ModelTag, Note, Page, Skeleton, Switch, refreshApi, splitRef, useApi, useToast } from '@/components/kit';
import { api } from '@/lib/api';
import { agentWords, fixHref, placeError, readTime, TEST, toBody, toForm } from '@/lib/automation';
import { useLiveApi } from '@/lib/live';
import { useStudio } from '@/components/Shell';
import { Face, faceOf, triggerFace } from './chain';
import PastRuns from './PastRuns';
import StepPanel, { agentRef, stepProblem } from './StepPanel';
import TriggerPanel from './TriggerPanel';
import { takeKept, useLeave } from './useLeave';
import s from './Editor.module.css';

const MOST = 12;
const EMPTY = { name: '', description: '', trigger: { type: '' }, goal: '', queue: [], steps: [] };
const newId = () => `st-${Math.random().toString(36).slice(2, 8)}`;
const narrowNow = () => window.matchMedia('(max-width: 1100px)');
const useNarrow = () => useSyncExternalStore((f) => { const m = narrowNow(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, () => narrowNow().matches, () => false);

/** /automations/[id], and /automations/new with ?idea=… for a filled-in one. */
export default function Editor({ id }) {
  const params = useSearchParams(); const isNew = id === 'new'; const idea = isNew ? params.get('idea') : null;
  const saved = useLiveApi(isNew ? null : `/api/automations/${id}`, ['run']); const ideas = useApi(idea ? '/api/automations/ideas' : null);
  const { data, error, reload } = isNew ? (idea ? { ...ideas, data: ideas.data && { ...EMPTY, ...ideas.data.find((x) => x.id === idea)?.automation } } : { data: EMPTY }) : saved;
  if (!data) return <Page>{error ? <ErrorState title={error.status === 404 ? 'This automation is gone' : 'This automation did not load'} error={error} onRetry={error.status === 404 ? undefined : reload} /> : <Skeleton rows={5} height={84} label="Loading the automation" />}{error && <p className={s.back}><Link href="/automations">All automations</Link></p>}</Page>;
  return <Form key={idea || id} id={id} isNew={isNew} a={data} setData={saved.setData} />;
}

function Form({ id, isNew, a, setData }) {
  const router = useRouter(); const params = useSearchParams(); const toast = useToast(); const narrow = useNarrow();
  const options = useApi('/api/automations/trigger-options'); const agents = useApi('/api/agents'); const apps = useApi('/api/apps');
  const [base, setBase] = useState(() => toForm(a)); const [form, setForm] = useState(base);
  const [at, setAt] = useState('trigger'); const [open, setOpen] = useState(false);
  const [err, setErr] = useState(null); const [busy, setBusy] = useState(''); const [stop, setStop] = useState(null); // a refusal of the engine, with its way out
  const [runs, setRuns] = useState(null); const [ask, setAsk] = useState('');
  const dirty = useMemo(() => JSON.stringify(toBody(form)) !== JSON.stringify(toBody(base)), [form, base]);
  const leave = useLeave({ id, form, dirty, name: form.name });
  const change = useCallback((patch) => { setForm((f) => ({ ...f, ...(typeof patch === 'function' ? patch(f) : patch) })); setErr(null); }, []);

  // A run takes a line from the list, or another tab saves: take that over while nothing is changed here.
  const fresh = JSON.stringify(toForm(a)); const clean = useRef(!dirty); clean.current = !dirty;
  useEffect(() => { if (!isNew && clean.current) { const f = JSON.parse(fresh); setBase(f); setForm(f); } }, [fresh, isNew]);
  const kept = params.get('kept'); const test = params.get('test');
  useEffect(() => {
    if (!kept && !test) return;
    if (kept) { const f = takeKept(id); if (f) setForm(f); }
    if (test) setAsk('test');
    window.history.replaceState(null, '', window.location.pathname);
  }, [kept, test, id]);

  const show = useCallback((where) => { setAt(where); setOpen(true); }, []);
  const failed = (e) => {
    const p = placeError(e.message, form.steps); setErr(p); setStop(e.data?.fix ? { text: e.message, ...e.data } : null);
    if (p.at && p.at !== 'head') show(p.at);
    setTimeout(() => (document.querySelector('[data-panel] [aria-invalid="true"], [aria-invalid="true"]') || document.querySelector('[data-problem]'))?.focus?.(), 60);
  };
  /** The saved automation, or null when the engine refused it. */
  const save = async () => {
    setErr(null); setStop(null);
    try {
      const r = isNew ? await api.post('/api/automations', toBody(form)) : await api.put(`/api/automations/${id}`, toBody(form, base));
      const f = toForm(r); setBase(f); setForm(f); refreshApi('/api/automations'); if (!isNew) setData(r);
      return r;
    } catch (e) { failed(e); return null; }
  };
  const work = async (what, go) => { setBusy(what); try { await go(); } catch (e) { if (e.data?.fix) setStop({ text: e.message, ...e.data }); else toast(e.message, 'error'); } setBusy(''); };
  /** A new automation gets its own address once it is saved. */
  const moveTo = (r, more = '') => { leave.release(); router.replace(`/automations/${r.id}${more}`); };
  const turnOn = (r) => api.post(`/api/automations/${r.id}/toggle`, { enabled: true }).then((x) => { refreshApi('/api/automations'); toast(`“${x.name}” is on.`); }).catch((e) => toast(e.message, { tone: 'error', ...(e.data?.fix ? { action: { label: e.data.fix.label, onClick: () => router.push(fixHref(e.data)) } } : {}) }));
  const onSave = () => work('save', async () => {
    const r = await save(); if (!r) return;
    toast(r.enabled ? 'Saved.' : 'Saved. It starts nothing until you turn it on.', r.enabled ? undefined : { action: { label: 'Turn on', onClick: () => turnOn(r) } });
    if (isNew) moveTo(r);
  });
  const toggle = (on) => work('on', async () => { if (dirty && on && !(await save())) return; setData(await api.post(`/api/automations/${id}/toggle`, { enabled: on })); refreshApi('/api/automations'); setStop(null); toast(on ? 'It is on.' : 'It is off. It starts nothing until you turn it on.'); });
  const runNow = () => work('run', async () => { if (dirty && !(await save())) return; const r = await api.post(`/api/automations/${id}/run`); leave.release(); if (r.runId) router.push(`/projects/${encodeURIComponent(r.runId)}`); });
  const startTest = () => work('test', async () => {
    let r = { id }; if (dirty || isNew) { r = await save(); if (!r) { setAsk(''); return; } }
    if (isNew) { setAsk(''); moveTo(r, '?test=1'); return; }
    try { const x = await api.post(`/api/automations/${id}/test`); setRuns({ focus: x.runId, note: x.note }); } finally { setAsk(''); }
  });
  const remove = () => work('delete', async () => { await api.del(`/api/automations/${id}`); leave.release(); refreshApi('/api/automations'); toast(`“${a.name}” was deleted. Its past projects are kept.`); router.push('/automations'); });

  // ---------- steps ----------
  const setStep = (sid, patch) => change((f) => ({ steps: f.steps.map((x) => (x.id === sid ? { ...x, ...patch } : x)) }));
  const focusOn = (sid) => setTimeout(() => document.getElementById(`step-${sid}`)?.focus(), 30);
  const add = (type) => { const st = { id: newId(), type, ...(type === 'agent' ? { name: '', agent: '', instructions: '', apps: [], maxMinutes: 10 } : type === 'approval' ? { name: 'Wait for your approval' } : { pipelineId: '' }) }; change((f) => ({ steps: [...f.steps, st] })); show(st.id); if (!narrow) focusOn(st.id); };
  const i = form.steps.findIndex((x) => x.id === at); const st = form.steps[i];
  const move = (d) => change((f) => { const l = [...f.steps]; [l[i], l[i + d]] = [l[i + d], l[i]]; return { steps: l }; });
  const drop = () => { const gone = st; const from = i; change((f) => ({ steps: f.steps.filter((x) => x.id !== gone.id) })); const next = form.steps[i + 1] || form.steps[i - 1]; setAt(next ? next.id : 'trigger'); setOpen(false); focusOn(next ? next.id : 'trigger'); toast(`“${titleOf(gone, options.data)}” was removed.`, { action: { label: 'Undo', onClick: () => change((f) => ({ steps: [...f.steps.slice(0, from), gone, ...f.steps.slice(from)] })) } }); };
  const full = form.steps.length >= MOST; const problem = stop || (!dirty && a.problem && (a.enabled || !/^(steps|time|folder)$/.test(a.problem.code)) ? a.problem : null);
  const panelTitle = at === 'trigger' || !st ? 'When this happens' : titleOf(st, options.data);
  const tools = st && <span className={s.tools}><IconButton size="sm" icon={ArrowUp} label="Move this step up" disabled={i === 0} onClick={() => move(-1)} /><IconButton size="sm" icon={ArrowDown} label="Move this step down" disabled={i === form.steps.length - 1} onClick={() => move(1)} /><IconButton size="sm" icon={Trash2} label="Remove this step" onClick={drop} /></span>;
  const panel = options.error && !options.data ? <ErrorState error={options.error} onRetry={options.reload} title="The choices did not load" />
    : at === 'trigger' || !st ? <TriggerPanel form={form} set={change} err={err?.at === 'trigger' ? err : null} options={options.data} said={problem?.text} />
      : <StepPanel key={st.id} st={st} set={(p) => setStep(st.id, p)} err={err?.at === st.id ? err : null} options={options.data} agents={agents.data} apps={apps.data} onConnect={(c) => leave.go(`/ai-models?tab=connections&connect=${encodeURIComponent(c)}`)} />;
  const said = err?.text && (!err.field || (err.at === '')) && !stop && <p className={s.bad} role="alert">{err.text}</p>;

  return (
    <Page>
      <header className={s.head}>
        <div className={s.names}>
          <h1 className="sr-only">{form.name || 'New automation'}</h1>
          <input className={s.title} aria-label="Name" value={form.name} maxLength={80} placeholder="Name this automation" autoFocus={isNew && !form.name} aria-invalid={err?.field === 'name' && err.at === 'head' ? true : undefined} aria-describedby={err?.at === 'head' ? 'name-error' : undefined} onChange={(e) => change({ name: e.target.value })} />
          {err?.at === 'head' && <p id="name-error" className={s.bad} role="alert">{err.text}</p>}
          <input className={s.sub} aria-label="What it does, in one line" value={form.description} maxLength={500} placeholder="Say what it does, in one line" onChange={(e) => change({ description: e.target.value })} />
        </div>
        <div className={s.actions}>
          {!isNew && <span className={s.on}><Switch label="On" checked={a.enabled} disabled={!!busy} onChange={toggle} /><span aria-hidden>{a.enabled ? 'On' : 'Off'}</span></span>}
          {!isNew && <Menu label="More" items={[form.trigger.type === 'time' && { label: 'Run now', icon: Play, disabled: !!busy, onSelect: runNow }, { label: 'Past runs', icon: History, onSelect: () => setRuns({}) }, '-', { label: 'Delete', icon: Trash2, danger: true, onSelect: () => setAsk('delete') }]} />}
          <Button disabled={!!busy || !form.trigger.type} onClick={() => setAsk('test')}>{TEST[form.trigger.type] || 'Test it'}</Button>
          <Button kind="primary" busy={busy === 'save'} disabled={(!!busy && busy !== 'save') || (!isNew && !dirty)} onClick={onSave}>{!isNew && !dirty ? 'Saved' : 'Save'}</Button>
        </div>
      </header>
      {problem && <div className={s.top}><Note tone="turn" title={problem.text} action={problem.fix && !problem.fix.href.startsWith(`/automations/${id}`) && <Button size="sm" href={fixHref(problem)}>{problem.fix.label}</Button>}>{a.enabled ? 'It can’t start until this is fixed.' : 'Fix this, then turn it on.'}</Note></div>}
      {err && !err.at && !stop && <div className={s.top} data-problem tabIndex={-1}><Note tone="bad" title="This was not saved">{err.text}</Note></div>}

      <div className={s.columns}>
        <div>
          <ol className={s.chain} aria-label="Steps">
            <li><Card id="trigger" on={at === 'trigger' && !narrow} bad={err?.at === 'trigger'} onClick={() => show('trigger')} face={triggerFace(form.trigger)} over="When this happens" {...whenWords(form, options.data)} /></li>
            {form.steps.map((x) => <li key={x.id}><StepCard st={x} on={at === x.id && !narrow} bad={err?.at === x.id} onClick={() => show(x.id)} options={options.data} agents={agents.data} apps={apps.data} /></li>)}
          </ol>
          <div className={s.add}><Menu text="Add a step" icon={Plus} kind="default" align="start" items={[
            { label: 'An agent does something', icon: Bot, disabled: full, onSelect: () => add('agent') }, { label: 'Wait for my approval', icon: Users, disabled: full, onSelect: () => add('approval') },
            { label: form.steps.some((x) => x.type === 'workflow') ? 'A whole workflow (one is possible)' : 'A whole workflow', icon: Clapperboard, disabled: full || form.steps.some((x) => x.type === 'workflow'), onSelect: () => add('workflow') }]} />
            {full && <p className={s.quiet}>An automation can have {MOST} steps at most.</p>}{!form.steps.length && <p className={s.quiet}>Add what your agents should do.</p>}</div>
        </div>
        {!narrow && <section className={s.panel} data-panel aria-label={panelTitle}><header><h2>{panelTitle}</h2>{tools}</header>{said}{panel}</section>}
      </div>
      {narrow && open && <Drawer title={panelTitle} onClose={() => setOpen(false)} footerStart={tools} footer={<Button kind="primary" onClick={() => setOpen(false)}>Done</Button>}><div data-panel>{said}{panel}</div></Drawer>}
      {runs && <PastRuns id={id} name={form.name} {...runs} onClose={() => setRuns(null)} />}
      {ask === 'test' && <Confirm title={`${TEST[form.trigger.type] || 'Test it'}?`} text={`${dirty || isNew ? 'Your changes are saved first. ' : ''}The agents really work and use your plan. Nothing is sent, published or bought. Drafts and files can be made.`} confirmLabel={dirty || isNew ? 'Save and test' : 'Start the test'} busy={busy === 'test'} onConfirm={startTest} onClose={() => setAsk('')} />}
      {ask === 'delete' && <Confirm danger title={`Delete “${a.name}”?`} text="It will not run again. This can not be undone. The projects it made stay." confirmLabel="Delete" busy={busy === 'delete'} onConfirm={remove} onClose={() => setAsk('')} />}
      {leave.ask}
    </Page>
  );
}

// ---------- the cards ----------
const titleOf = (st, options) => st.name || (st.type === 'approval' ? 'Wait for your approval' : st.type === 'workflow' ? options?.workflows.find((w) => w.id === st.pipelineId)?.name || 'A workflow' : st.agent ? agentWords(st.agent) : 'New step');
const WHAT = { video: 'video', audio: 'sound file', image: 'picture', document: 'document' };
function whenWords(form) {
  const t = form.trigger; const topic = form.list ? 'A topic from your list each time' : form.goal;
  if (t.type === 'gmail') return { title: 'A new email arrives in Gmail', sub: t.label ? `With the label “${t.label}”` : 'Choose a label' };
  if (t.type === 'sheet') return { title: 'A new row in a Google Sheet', sub: t.tab ? `In the tab “${t.tab}”` : 'Choose a sheet' };
  if (t.type === 'folder') return { title: `A new ${WHAT[t.kind] || 'file'} in a folder`, sub: t.folder || 'Choose a folder' };
  if (t.type === 'time') return { title: cronWords(t.cron), sub: topic || 'At this time, in the time of this computer' };
  return { title: 'Choose what starts it', sub: 'A time, an email, a sheet row or a file' };
}
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function cronWords(cron) {
  const w = readTime(cron); const days = [...w.days].sort((a, b) => (a || 7) - (b || 7)).map((d) => DAY[d]);
  return { day: `Every day at ${w.time}`, weekday: `Every weekday at ${w.time}`, days: `Every ${days.length > 1 ? `${days.slice(0, -1).join(', ')} and ${days.at(-1)}` : days[0]} at ${w.time}`, month: `On day ${w.date} of every month at ${w.time}`, hour: 'Every hour', quarter: 'Every 15 minutes' }[w.kind] || `At the times “${cron}”`;
}

function Card({ id, on, bad, onClick, face, over, title, sub, warn, end, approval }) {
  return (
    <button type="button" id={`step-${id}`} className={`${s.card} ${on ? s.sel : ''} ${bad ? s.wrong : ''} ${approval ? s.approval : ''}`} aria-current={on ? 'step' : undefined} onClick={onClick}>
      {approval ? <Users size={20} strokeWidth={1.75} aria-hidden /> : <Face f={face} size={36} />}
      <span className={s.words}>{over && <small>{over}</small>}<b>{title}</b>{sub && <span title={sub}>{sub}</span>}{warn && <em>{warn}</em>}</span>
      {end}
    </button>
  );
}
function StepCard({ st, on, bad, onClick, options, agents, apps }) {
  const { connections } = useStudio(); const title = titleOf(st, options);
  if (st.type === 'approval') return <Card id={st.id} approval on={on} bad={bad} onClick={onClick} title={title} sub="You get a message. Nothing continues until you approve." />;
  const face = faceOf(st)[0]; const common = { id: st.id, on, bad, onClick, face, over: 'Then', title };
  if (st.type === 'workflow') { const w = options?.workflows.find((x) => x.id === st.pipelineId); return <Card {...common} sub={!st.pipelineId ? 'Choose a workflow' : `All steps of ${w?.name || 'the workflow'}`} warn={w?.problem} />; }
  const a = agents?.find((x) => x.name === st.agent); const c = st.agent && agents ? splitRef(st.modelRef || agentRef(a)).connection : ''; const con = connections.list?.find((x) => x.id === c);
  const out = con && ['off', 'expired', 'problem'].includes(con.status) ? `${con.name} is not signed in. The backup is used, or the step waits.` : null;
  return <Card {...common} sub={!st.agent ? 'Choose an agent' : st.instructions?.split('\n')[0] || `Done by ${agentWords(st.agent)}`} warn={stepProblem(st, options, apps)?.text || out} end={c && <span className={s.via}><ModelTag connection={con || c} /></span>} />;
}
