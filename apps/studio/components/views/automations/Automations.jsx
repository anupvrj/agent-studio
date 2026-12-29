'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRightLeft, History, Pencil, Play, Plus, Trash2, Zap } from 'lucide-react';
import { Button, Confirm, Empty, ErrorState, Menu, Page, PageHead, Skeleton, Status, Switch, Table, Tabs, useApi, useToast } from '@/components/kit';
import { api } from '@/lib/api';
import { fixHref, nextWords, runWords, TEST } from '@/lib/automation';
import { useLiveApi } from '@/lib/live';
import { count } from '@/lib/ago';
import { useWorkspace } from '@/components/Shell';
import { MoveTo } from '@/components/Workspaces';
import { ChainRow, Face, triggerFace } from './chain';
import PastRuns from './PastRuns';
import s from './Automations.module.css';

export const AWAKE = 'The Studio must be open and this computer awake. A time that was missed is shown here, and not made up for.';

export default function Automations() {
  const router = useRouter(); const params = useSearchParams(); const tab = params.get('tab') === 'ideas' ? 'ideas' : 'yours'; const isNew = params.has('new'); const ws = useWorkspace();
  const { data, error, reload, setData } = useLiveApi('/api/automations', ['run']); const ideas = useApi('/api/automations/ideas');
  useEffect(() => { if (isNew) router.replace('/automations/new'); }, [isNew, router]); // the old address of the form
  return (
    <Page>
      <PageHead title="Automations" sub={ws.many ? `They start projects in ${ws.name} and nowhere else` : undefined} actions={<Button kind="primary" icon={Plus} href="/automations/new">New automation</Button>} />
      <Tabs className={s.tabs} label="Automations" value={tab} items={[{ value: 'yours', label: 'Yours', count: data?.length, href: '/automations' }, { value: 'ideas', label: 'Ideas', href: '/automations?tab=ideas' }]} />
      {tab === 'ideas' ? <Ideas ideas={ideas} all /> : (
        <>
          {!data ? (error ? <ErrorState error={error} onRetry={reload} title="Your automations did not load" /> : <Skeleton rows={4} height={64} label="Loading your automations" />)
            : data.length ? <><List list={data} setData={setData} reload={reload} /><p className={s.note}>{AWAKE}</p></>
              : <Empty icon={Zap} title="No automations yet" text="An automation waits for a time, an email, a sheet row or a file, and then your agents do the steps you chose." action={<Button href="/automations/new">Start with an empty one</Button>} />}
          <section className={s.ideas} aria-labelledby="ideas"><h2 id="ideas">Start from an idea</h2><Ideas ideas={ideas} /></section>
        </>
      )}
    </Page>
  );
}

function List({ list, setData, reload }) {
  const router = useRouter(); const toast = useToast();
  const [busy, setBusy] = useState(''); const [drop, setDrop] = useState(null); const [runs, setRuns] = useState(null); const [move, setMove] = useState(null); const ws = useWorkspace();
  const say = (e) => toast(e.message, { tone: 'error', ...(e.data?.fix ? { action: { label: e.data.fix.label, onClick: () => router.push(fixHref(e.data)) } } : {}) });
  const act = async (a, go) => { setBusy(a.id); try { await go(); } catch (e) { say(e); } setBusy(''); };
  const put = (a) => setData((l) => l?.map((x) => (x.id === a.id ? a : x)));
  const toggle = (a, on) => act(a, async () => { put(await api.post(`/api/automations/${a.id}/toggle`, { enabled: on })); toast(on ? `“${a.name}” is on.` : `“${a.name}” is off. It starts nothing until you turn it on.`); });
  const run = (a) => act(a, async () => { const r = await api.post(`/api/automations/${a.id}/run`); reload(); if (r.runId) router.push(`/projects/${encodeURIComponent(r.runId)}`); });
  const remove = () => act(drop, async () => { await api.del(`/api/automations/${drop.id}`); setData((l) => l?.filter((x) => x.id !== drop.id)); toast(`“${drop.name}” was deleted. Its past projects are kept.`); setDrop(null); });

  const columns = [
    { key: 'name', label: 'Automation', render: (a) => <span className={s.name}><b>{a.name}</b><small>{a.description || a.triggerText}</small></span> },
    { key: 'apps', label: 'Apps', width: 226, render: (a) => <ChainRow a={a} /> },
    { key: 'last', label: 'Last run', width: 186, render: (a) => <Last a={a} /> },
    { key: 'next', label: 'Next run', width: 176, render: (a) => <Next a={a} /> },
    { key: 'on', label: 'On', width: 110, align: 'right', render: (a) => (
      <span className={s.ends}>
        <Switch checked={a.enabled} disabled={busy === a.id} label={`${a.name}, on`} onChange={(on) => toggle(a, on)} />
        <Menu label={`More for ${a.name}`} items={[
          a.trigger.type === 'time' ? { label: 'Run now', icon: Play, disabled: busy === a.id, onSelect: () => run(a) } : { label: TEST[a.trigger.type], icon: Play, href: `/automations/${a.id}?test=1` },
          { label: 'Edit', icon: Pencil, href: `/automations/${a.id}` }, { label: 'Past runs', icon: History, onSelect: () => setRuns(a) }, ws.many && { label: 'Move to another workspace', icon: ArrowRightLeft, onSelect: () => setMove(a) }, '-',
          { label: 'Delete', icon: Trash2, danger: true, onSelect: () => setDrop(a) }]} />
      </span>) },
  ];
  return (
    <div className={s.list}>
      <Table label="Your automations" rows={list} columns={columns} onRow={(a) => router.push(`/automations/${a.id}`)} rowLabel={(a) => `Edit ${a.name}. ${a.description || a.triggerText}`} />
      {runs && <PastRuns id={runs.id} name={runs.name} onClose={() => setRuns(null)} />}
      {move && <MoveTo what="automation" item={move} onClose={() => setMove(null)} onMoved={(w) => { toast(`“${move.name}” is in ${w.name} now.`); setMove(null); reload(); }} />}
      {drop && <Confirm danger title={`Delete “${drop.name}”?`} text="It will not run again. This can not be undone. The projects it made stay." confirmLabel="Delete" busy={busy === drop.id} onConfirm={remove} onClose={() => setDrop(null)} />}
    </div>
  );
}

function Last({ a }) {
  // What goes on now counts more than what was.
  const live = ['waiting', 'running'].includes(a.state) ? { status: a.state, id: a.lastRun?.status === a.state ? a.lastRun.id : null } : a.lastRun;
  if (!live) return <Status tone="off">{a.enabled ? 'Not run yet' : 'Off'}</Status>;
  const w = runWords(live, { day: true }); const pic = <Status tone={w.tone} pill={w.pill} title={live.status === 'failed' ? live.text : undefined}>{w.text}</Status>;
  return <span className={s.cell}>{live.id ? <Link className={s.run} href={`/projects/${encodeURIComponent(live.id)}`} aria-label={`${w.text}: open the project`}>{pic}</Link> : pic}
    {a.missed?.count > 0 && <small>{count(a.missed.count, 'time', 'times')} missed</small>}</span>;
}

function Next({ a }) {
  const p = a.enabled && a.problem; const later = (a.nextRuns || []).slice(1);
  if (p) return <span className={s.cell}><span className={s.warn} title={p.text}>Can’t start</span><small>{p.text}</small>{p.fix && <Link href={fixHref(p)}>{p.fix.label}</Link>}</span>;
  return <span className={s.cell}><span title={later.length ? `Then ${later.map((t) => nextWords({ ...a, nextRun: { at: t } })).join(' and ')}` : undefined}>{nextWords(a)}</span>
    {a.queue.length > 0 ? <small title={`Next: ${a.queue[0]}`}>{a.queue.length} left in the list</small> : a.pending.length > 0 ? <small>{a.pending.length} in line</small> : null}</span>;
}

function Ideas({ ideas, all }) {
  const { data, error, reload } = ideas; const options = useApi(all ? '/api/automations/trigger-options' : null);
  if (!data) return error ? <ErrorState error={error} onRetry={reload} title="The ideas did not load" /> : <Skeleton height={200} label="Loading ideas" />;
  if (!data.length) return <p className={s.note}>The ideas need agents that are not in this workspace. <Link href="/automations/new">Start with an empty one</Link>.</p>;
  return (
    <>
      <ul className={s.cards}>
        {(all ? data : data.slice(0, 3)).map((i) => {
          const off = i.apps.find((x) => x.problem);
          return (
            <li key={i.id} className={s.idea}>
              <Face f={triggerFace(i.automation.trigger)} size={36} />
              <h3>{i.name}</h3><p>{i.description}</p>
              {off && <p className={s.warn}>{off.problem.text} <Link href={fixHref(off.problem)}>{off.problem.fix?.label || 'Open Apps'}</Link></p>}
              <span><Button href={`/automations/new?idea=${encodeURIComponent(i.id)}`} aria-label={`Use this: ${i.name}`}>Use this</Button></span>
            </li>
          );
        })}
      </ul>
      {all && options.data?.notAvailable?.map((x) => <p key={x.type} className={s.note}>Not possible yet: {x.name.replace(/^./, (c) => c.toLowerCase())}. {x.why}</p>)}
    </>
  );
}
