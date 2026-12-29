'use client';
import React, { useMemo } from 'react';
import Link from 'next/link';
import { AppLogo, Checkbox, Field, Input, ModelPicker, Note, Select, Skeleton, Textarea, splitRef, useApi } from '@/components/kit';
import { modelOptionsUrl } from '@/components/kit/ModelPicker';
import { agentWords, fixHref } from '@/lib/automation';
import s from './Editor.module.css';

const OLD = { claude: 'claude-plan', openai: 'codex-plan', gemini: 'gemini', openrouter: 'openrouter-key' };
/** The model an agent uses when the step does not say otherwise. */
export const agentRef = (a) => a?.modelRef || (a?.provider && a.provider !== 'claude' ? `${OLD[a.provider]}/${a.providerModel || 'inherit'}` : `claude-plan/${a?.model || 'inherit'}`);
const FIRST_NAMES = { inherit: 'Default model', opus: 'Latest Opus', sonnet: 'Latest Sonnet', haiku: 'Latest Haiku' };
const USUAL = 'claude-plan/inherit';
const LIMITS = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240];
const limitWords = (m) => (m < 60 || m % 60 ? `${m} minute${m === 1 ? '' : 's'}` : `${m / 60} hour${m === 60 ? '' : 's'}`);
const MAY = [{ value: 'read', label: 'Read only' }, { value: 'draft', label: 'Read and create' }, { value: '', label: 'All it may do', hint: 'Sending still waits for your OK' }];

/** The kit's picker with one more line: what the agent itself uses ('' for the engine). */
function OwnPicker({ value, own, hint, label, needs, backup, onChange, onConnect, ...p }) {
  const { data } = useApi(modelOptionsUrl(needs)); const r = splitRef(own); const ref = backup ? 'agent/backup' : 'agent/own';
  const options = useMemo(() => {
    const name = data?.flatMap((g) => g.models).find((m) => m.ref === own)?.name || FIRST_NAMES[r.model] || r.model;
    const line = { ref, id: ref, name, hint };
    if (!data) return [{ connection: { id: r.connection, status: 'checking' }, models: [line] }];
    return data.map((g) => (g.connection.id === r.connection ? { ...g, models: [{ ...line, pays: g.connection.pays }, ...g.models] } : g));
  }, [data, own, ref, hint, r.connection, r.model]);
  return <ModelPicker width="100%" label={label} value={value || (own === 'none' ? 'none' : ref)} allowNone={backup} options={options} disabled={!data} onConnect={onConnect} onChange={(v) => onChange(v === ref ? '' : v)} {...p} />;
}

/** The fields of one step. `set` changes the step. */
export default function StepPanel({ st, set, err, options, agents, apps, onConnect }) {
  const e = (f) => (err?.field === f ? err.text : null);
  if (st.type === 'approval') return (
    <div className={s.fields}>
      <Field label="Name" error={e('name')}><Input value={st.name || ''} maxLength={80} placeholder="Wait for your approval" onChange={(name) => set({ name })} /></Field>
      <p className={s.text}>The steps before this finish. Then the project shows under “Waiting for you”, and nothing continues until you approve or ask for changes.</p>
      <p className={s.quiet}>You get a message in the ways you chose in <Link href="/settings?tab=notifications">Settings</Link>. In a test the automation does not stop here.</p>
    </div>
  );
  if (!options) return <Skeleton lines={6} />;
  if (st.type === 'workflow') {
    const w = options.workflows.find((x) => x.id === st.pipelineId);
    return (
      <div className={s.fields}>
        <Field label="Workflow" error={e('workflow')}><Select width="100%" value={st.pipelineId} placeholder="Choose a workflow" onChange={(pipelineId) => set({ pipelineId })} options={options.workflows.map((x) => ({ value: x.id, label: x.name, hint: x.problem || undefined }))} /></Field>
        {w?.problem && <Note tone="turn" title="This workflow has a problem">{w.problem}</Note>}
        <Field label="Name of this step"><Input value={st.name || ''} maxLength={80} placeholder={w?.name || ''} onChange={(name) => set({ name })} /></Field>
        <p className={s.text}>All steps of the workflow run, with the models chosen there. An automation runs by itself, so its checkpoints do not stop it. Add “Wait for your approval” where you want to look.</p>
        {w && <p className={s.quiet}><Link href={`/workflows/${encodeURIComponent(w.id)}`}>Open the workflow</Link></p>}
      </div>
    );
  }
  const list = options.agents; const a = agents?.find((x) => x.name === st.agent); const may = list.find((x) => x.name === st.agent)?.apps || []; const needs = st.apps?.length ? ['tools'] : [];
  const pick = (agent) => {
    const now = list.find((x) => x.name === agent)?.apps || []; const named = !st.name || st.name === agentWords(st.agent);
    set({ agent, ...(named ? { name: agentWords(agent) } : {}), apps: (st.apps || []).filter((x) => now.includes(x.id)) });
  };
  return (
    <div className={s.fields}>
      <Field label="Name of this step"><Input value={st.name || ''} maxLength={80} placeholder="Write the script" onChange={(name) => set({ name })} /></Field>
      <Field label="Agent" error={e('agent')}><Select width="100%" value={st.agent} placeholder="Choose an agent" onChange={pick} options={[...(st.agent && !list.some((x) => x.name === st.agent) ? [{ value: st.agent, label: agentWords(st.agent), hint: 'Not in this workspace any more', disabled: true }] : []), ...list.map((x) => ({ value: x.name, label: agentWords(x.name), hint: short(x.description) }))]} /></Field>
      <Field label="Model" error={e('model')}><OwnPicker own={agentRef(a)} hint="The agent’s own choice" label="Model" needs={needs} value={st.modelRef} onConnect={onConnect} onChange={(modelRef) => set({ modelRef })} /></Field>
      <Field label="Backup if this model is unavailable"><OwnPicker backup own={a?.backupRef || USUAL} hint={a?.backupRef ? 'The agent’s own backup' : 'The usual backup'} label="Backup if this model is unavailable" needs={needs} value={st.backupRef} onConnect={onConnect} onChange={(backupRef) => set({ backupRef })} /></Field>
      <Field label="Instructions"><Textarea grow rows={4} maxLength={8000} value={st.instructions || ''} onChange={(instructions) => set({ instructions })} placeholder="Say what this step makes. It also gets what started the run, and the results of the steps before it." /></Field>
      <CanUse st={st} may={may} options={options} apps={apps} error={e('apps')} set={set} />
      <div className={s.limit}><Field label="Stop if it takes longer than" error={e('maxMinutes')}><Select align="end" value={st.maxMinutes || 10} onChange={(maxMinutes) => set({ maxMinutes })} options={[...new Set([...LIMITS, st.maxMinutes || 10])].sort((x, y) => x - y).map((m) => ({ value: m, label: limitWords(m) }))} /></Field></div>
    </div>
  );
}
const short = (t) => { const x = String(t || '').split(/(?<=\.)\s/)[0]; return x.length > 110 ? `${x.slice(0, 108)}…` : x; };

/** The apps of a step as rows: { key, id, service, logo, name, problem: { text, href, label } }. Google counts per service. */
export function appRows(may, options, apps) {
  return may.flatMap((id) => {
    if (id === 'google') return options.googleServices.map((g) => ({ key: `google/${g.id}`, id, service: g.id, logo: g.id, name: g.name, problem: g.problem && { text: g.problem.text, href: fixHref(g.problem), label: g.problem.fix?.label || 'Open Apps' } }));
    const a = apps?.find((x) => x.id === id); const name = a?.name || agentWords(id);
    return [{ key: id, id, logo: id, name, problem: apps && !a?.connected ? { text: `${name} is not connected.`, href: `/apps?app=${encodeURIComponent(id)}`, label: `Connect ${name}` } : null }];
  });
}
const keyOf = (x) => (x.id === 'google' ? `google/${x.service || ''}` : x.id);
/** What a step needs and can not reach right now. */
export function stepProblem(st, options, apps) {
  if (st.type !== 'agent' || !st.apps?.length || !options) return null;
  const rows = appRows([...new Set(st.apps.map((x) => x.id))], options, apps);
  return st.apps.map((x) => rows.find((r) => r.key === keyOf(x))?.problem).find(Boolean) || null;
}

function CanUse({ st, may, options, apps, error, set }) {
  const mine = st.apps || []; const rows = appRows(may, options, apps);
  if (mine.some((x) => x.id === 'google' && !x.service)) rows.push({ key: 'google/', id: 'google', logo: 'google', name: 'All of Google' });
  const put = (r, patch) => set({ apps: patch === null ? mine.filter((x) => keyOf(x) !== r.key) : mine.some((x) => keyOf(x) === r.key) ? mine.map((x) => (keyOf(x) === r.key ? { ...x, ...patch } : x)) : [...mine, { id: r.id, ...(r.service ? { service: r.service } : {}), ...patch }] });
  return (
    <div className={s.group}>
      <b>Can use</b>
      {error && <p className={s.bad} role="alert">{error}</p>}
      {!st.agent ? <p className={s.quiet}>Choose an agent first.</p> : !rows.length ? <p className={s.quiet}>This agent uses no apps. You can allow some on <Link href={`/agents/${encodeURIComponent(st.agent)}`}>its page</Link>.</p> : (
        <ul className={s.apps}>{rows.map((r, i) => {
          const on = mine.find((x) => keyOf(x) === r.key);
          return (
            <li key={r.key}>
              <AppLogo id={r.logo} name={r.name} size={26} /><Checkbox checked={!!on} label={r.name} onChange={(v) => put(r, v ? { only: 'read' } : null)} />
              {on && <Select size="sm" align="end" label={`What it may do in ${r.name}`} value={on.only || ''} onChange={(only) => put(r, { only })} options={MAY} />}
              {on && r.problem && !rows.slice(0, i).some((x) => x.problem?.text === r.problem.text && mine.some((m) => keyOf(m) === x.key)) && <p className={s.warn}>{r.problem.text} <Link href={r.problem.href}>{r.problem.label}</Link></p>}
            </li>
          );
        })}</ul>)}
    </div>
  );
}
