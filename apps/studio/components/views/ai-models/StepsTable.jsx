'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Empty, ErrorState, ModelPicker, Select, Skeleton, Status, Table, modelName, modelOptionsUrl, splitRef, useApi, useToast } from '@/components/kit';
import { useStudio } from '@/components/Shell';
import { api } from '@/lib/api';
import s from './AiModels.module.css';

const LAST = 'studio.models.workflow'; // which workflow was open here last, on this computer only
const TEXT = /\.(md|txt|json|csv|srt|vtt|ya?ml|html?)$/i; // the files a text-only model can write
const OLD = { claude: 'claude-plan', openai: 'codex-plan', gemini: 'gemini', openrouter: 'openrouter-key' };
const DEFAULT_BACKUP = 'claude-plan/inherit';
const nice = (id) => { const t = String(id).replace(/[-_]+/g, ' '); return t[0].toUpperCase() + t.slice(1); };
const needsOf = (st) => [st.forEach && 'scenes', (!st.outputs?.length || st.outputs.some((o) => !TEXT.test(o.file))) && 'files'].filter(Boolean).join(',');

/** The workflows, and the one this page shows: from the address, else the last one, else the first. */
export function usePickedWorkflow() {
  const { data, error, reload, setData } = useApi('/api/pipelines');
  const asked = useSearchParams().get('workflow');
  const [last, setLast] = useState('');
  useEffect(() => { try { setLast(localStorage.getItem(LAST) || ''); } catch { /* private window */ } }, []);
  const good = (data || []).filter((p) => !p.error);
  const workflow = good.find((p) => p.id === asked) || good.find((p) => p.id === last) || good[0] || null;
  const choose = useCallback((id) => { setLast(id); try { localStorage.setItem(LAST, id); } catch { /* private window */ } }, []);
  return { list: data && good, workflow, choose, error: data ? null : error, reload, setData };
}

/** Each AI step with its model, its backup and what happens now. The same rules as the engine's choicesFor and decide. */
export function useStepRows(workflow) {
  const agents = useApi('/api/agents'); const opts = useApi(modelOptionsUrl('')); const { connections } = useStudio();
  const rows = useMemo(() => {
    if (!workflow || !agents.data || !connections.list) return [];
    const con = Object.fromEntries(connections.list.map((c) => [c.id, c]));
    const names = new Map((opts.data || []).flatMap((g) => g.models.map((m) => [m.ref, m.name])));
    return workflow.stages.filter((st) => st.agent && !st.tool).map((st) => {
      const agent = agents.data.find((a) => a.name === st.agent) || {};
      const agentRef = agent.modelRef || (agent.provider && agent.provider !== 'claude' ? `${OLD[agent.provider]}/${agent.providerModel || 'inherit'}` : `claude-plan/${agent.model || 'inherit'}`);
      const full = (ref) => { const r = splitRef(ref); return r.model && r.model !== 'inherit' ? ref : r.connection.startsWith('claude') && agent.model && agent.model !== 'inherit' ? `${r.connection}/${agent.model}` : `${r.connection}/inherit`; };
      const nameOf = (ref) => { const r = splitRef(full(ref)); return names.get(full(ref)) || modelName(r.model); };
      const first = st.modelRef || agentRef; const said = st.backupRef || agent.backupRef || '';
      const a = splitRef(first); const back = said || DEFAULT_BACKUP; const b = splitRef(back);
      const none = said === 'none' || (b.connection === a.connection && (!said || full(back) === full(first)));
      const ready = (id) => con[id]?.status === 'ready'; const paid = (id) => con[id]?.pays === 'paid';
      const asks = !none && paid(b.connection) && !paid(a.connection);
      const known = con[a.connection] && con[a.connection].status !== 'checking';
      const state = !known ? 'checking' : ready(a.connection) ? 'ready' : none || b.connection === a.connection || !ready(b.connection) ? 'connect' : asks ? 'ask' : 'backup';
      return { id: st.id, name: nice(st.id), st, agent, connection: a.connection, name1: nameOf(first), agentRef, agentName: nameOf(agentRef), usualBackup: agent.backupRef || DEFAULT_BACKUP, usualName: nameOf(agent.backupRef && agent.backupRef !== 'none' ? agent.backupRef : DEFAULT_BACKUP), none, asks, state, con: con[a.connection] };
    });
  }, [workflow, agents.data, opts.data, connections.list]);
  const skipped = workflow ? workflow.stages.filter((st) => st.tool).length : 0;
  return { rows, skipped, loading: !agents.data || !connections.list, error: !agents.data && agents.error, reload: agents.reload };
}

const OWN = 'agent/own'; const USUAL = 'agent/backup';
/** The kit's picker with one more line on top: what the agent itself uses. */
function StepPicker({ r, backup, onChange, onConnect, disabled }) {
  const { data } = useApi(modelOptionsUrl(needsOf(r.st)));
  const extra = backup ? { ref: USUAL, on: splitRef(r.usualBackup).connection, name: r.usualName, hint: 'The usual backup' } : { ref: OWN, on: splitRef(r.agentRef).connection, name: r.agentName, hint: `The agent’s own choice` };
  const same = backup && r.none; // the usual backup is no help here, so it is not offered
  const options = useMemo(() => (data || []).map((g) => (g.connection.id !== extra.on || same ? g : { ...g, models: [{ ref: extra.ref, id: extra.ref, name: extra.name, hint: extra.hint, pays: g.connection.pays }, ...g.models] })), [data, extra.ref, extra.on, extra.name, extra.hint, same]);
  const value = backup ? (r.none ? 'none' : r.st.backupRef || USUAL) : r.st.modelRef || OWN;
  // The label needs the account before the list is here, so the picker starts with a list of one.
  const early = [{ connection: { id: splitRef(backup ? r.usualBackup : r.agentRef).connection, status: 'checking' }, models: [extra] }];
  return <ModelPicker width="100%" label={`${backup ? 'Backup' : 'Model'} for ${r.name}`} value={value} allowNone={backup} options={data ? options : early} disabled={disabled || !data} onConnect={onConnect}
    onChange={(ref) => onChange(ref === OWN || ref === USUAL ? '' : ref)} />;
}

const SAY = { ready: ['ok', 'Ready'], backup: ['turn', 'Using backup'], ask: ['turn', 'Asks you first'], connect: ['turn', 'Waits for you'], checking: ['work', 'Checking'] };

export function StepsTable({ workflow, data, limit, edit, onSaved, onConnect }) {
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const { rows, loading, error, reload } = data;
  if (error) return <ErrorState error={error} onRetry={reload} title="Could not load the steps" />;
  if (!workflow && !loading) return <Empty title="No workflow yet" text="A workflow is the list of steps your agents follow. Create one, then choose its models here." action={<Link className={s.link} href="/workflows">Open workflows</Link>} />;
  if (loading) return <Skeleton rows={4} height={54} />;
  if (!rows.length) return <Empty title="No step here needs a model" text="All steps of this workflow run a script." />;

  const save = async (r, change) => {
    setBusy(r.id);
    try {
      // The newest file, so a change made in Workflows meanwhile is kept.
      const now = await api.get(`/api/pipelines/${workflow.id}`);
      const { problems, ...clean } = now;
      const next = await api.post('/api/pipelines', { previousId: now.id, pipeline: { ...clean, stages: now.stages.map((x) => (x.id === r.id ? { ...x, ...change } : x)) } });
      await onSaved?.(next); toast(`${r.name} saved.`);
    } catch (e) { toast(e.message, 'error'); }
    setBusy('');
  };
  const columns = [
    { key: 'name', label: 'Step', width: 146, render: (r) => <b className={s.step} title={`Done by ${r.st.agent}`}>{r.name}</b> },
    { key: 'model', label: 'Model and account', width: 286, render: (r) => <div className={s.pick}><StepPicker r={r} disabled={busy === r.id} onConnect={onConnect} onChange={(ref) => save(r, { modelRef: ref })} /></div> },
    { key: 'backup', label: 'Backup', width: 286, render: (r) => <div className={s.pick}><StepPicker r={r} backup disabled={busy === r.id} onConnect={onConnect} onChange={(ref) => save(r, { backupRef: ref })} /></div> },
    { key: 'then', label: 'If the first model is unavailable', render: (r) => (edit ? <Then r={r} disabled={busy === r.id} onChange={(ref) => save(r, { backupRef: ref })} /> : <span>{r.none ? 'Wait for me' : r.asks ? 'Ask me first' : 'Switch and tell me'}</span>) },
    { key: 'state', label: 'Status', width: 140, align: 'right', render: (r) => { const [tone, words] = SAY[r.state]; return <Status tone={tone} pill={tone === 'turn'}>{words}</Status>; } },
  ];
  return <div className={s.steps}><Table label={`Models of ${workflow.name}`} rows={limit ? pickRows(rows, limit) : rows} columns={columns} /></div>;
}
/** The short table shows the steps that need the person first, then the first ones. */
const pickRows = (rows, n) => { const need = rows.filter((r) => r.state !== 'ready' && r.state !== 'checking'); const l = [...need, ...rows.filter((r) => !need.includes(r))].slice(0, n); return rows.filter((r) => l.includes(r)); };

/** "Wait for me" is no backup. The user paid backup for a plan always asks: the engine decides that, so it can't be switched off here. */
function Then({ r, onChange, disabled }) {
  const usualWorks = splitRef(r.usualBackup).connection !== r.connection && r.usualBackup !== 'none';
  const can = usualWorks || r.connection !== 'claude-plan';
  const value = r.none ? 'wait' : r.asks ? 'ask' : 'switch';
  return <Select width="100%" label={`If the model for ${r.name} is unavailable`} disabled={disabled} value={value} onChange={(v) => onChange(v === 'wait' ? 'none' : usualWorks ? '' : DEFAULT_BACKUP)} options={[
    { value: 'switch', label: 'Switch and tell me', hint: r.asks ? 'Choose a backup in a plan for this' : r.none && !can ? 'Choose a backup on another account first' : 'The backup takes over at once', disabled: r.asks || (r.none && !can) },
    { value: 'ask', label: 'Ask me first', hint: 'Always so when the backup costs money and the model does not', disabled: !r.asks },
    { value: 'wait', label: 'Wait for me', hint: 'No backup. The step waits until the account works' }]} />;
}
