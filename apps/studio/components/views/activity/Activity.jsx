'use client';
import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Download, History, SearchX } from 'lucide-react';
import { Button, connectionLabel, Drawer, Empty, ErrorState, ModelTag, Note, Page, PageHead, Search, Select, Skeleton, Status, Table, useApi } from '@/components/kit';
import { useStudio } from '@/components/Shell';
import { qs } from '@/lib/api';
import { workspaceId } from '@/lib/workspace';
import { andList } from '@/lib/studio';
import { useLiveApi, useQuery } from '@/lib/live';
import { moment, took, upper } from '@/lib/words';
import Pager from '@/components/views/projects/Pager';
import Days from './Days';
import NearLimit from './NearLimit';
import s from './Activity.module.css';

const NONE = { q: '', project: '', ai: '', result: '', period: '7', page: '1' };
const PERIODS = [{ value: '1', label: 'Today' }, { value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: 'all', label: 'All time' }];
const SAID = { 1: 'today', 7: 'in the last 7 days', 30: 'in the last 30 days', all: 'in all' };
const RESULTS = [{ value: '', label: 'Any result' }, { value: 'done', label: 'Done' }, { value: 'failed', label: 'Failed' }, { value: 'asked you', label: 'Asked you' }, { value: 'stopped', label: 'Stopped' }, { value: 'running', label: 'Working' }, { value: 'backup', label: 'Backup used' }];
const TONE = { done: 'ok', failed: 'bad', running: 'work', 'asked you': 'turn', stopped: 'off', 'handed on': 'turn' };
// Work from before the Studio kept account names knows only the company.
const COMPANY = { claude: 'Claude', openai: 'OpenAI', gemini: 'Gemini', openrouter: 'OpenRouter' };
const DAY = 86400000; const usd = (n) => `$${n > 0 && n < 0.1 ? n.toFixed(3) : n.toFixed(2)}`;
const dayOf = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const local = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const accountOf = (r, list) => (r.kind === 'tool' ? null : r.connection ? list?.find((c) => c.id === r.connection) || r.connection : null);

export default function Activity() { return <Suspense fallback={null}><Ledger /></Suspense>; }

function Ledger() {
  const { connections } = useStudio(); const accounts = connections.list;
  const [q, set] = useQuery(NONE); const [text, setText] = useState(q.q); const typed = useRef(q.q); const [open, setOpen] = useState(null);
  const [today, setToday] = useState(null); useEffect(() => setToday(dayOf(new Date())), []); // the viewer's day, not the build's
  const from = !today || q.period === 'all' ? '' : local(new Date(today.getFullYear(), today.getMonth(), today.getDate() - (Number(q.period) || 7) + 1));
  const [where, who] = q.ai.split(':'); // "connection:codex" or "provider:openai"
  const filters = { q: q.q, project: q.project, ...(who ? { [where === 'provider' ? 'provider' : 'connection']: who } : {}), ...(q.result === 'backup' ? { backup: 1 } : { result: q.result }), from };
  const list = useLiveApi(today ? `/api/activity?${qs({ ...filters, page: q.page, limit: 50 })}` : null, ['run']);
  const runs = useLiveApi('/api/runs?short=1', ['run'], 5000);
  const near = useLiveApi('/api/usage/window', ['run'], 20000); const projects = useApi('/api/projects?limit=100');

  useEffect(() => { if (text === typed.current) return undefined; const t = setTimeout(() => { typed.current = text.trim(); set({ q: text.trim(), page: null }); }, 250); return () => clearTimeout(t); }, [text, set]);
  useEffect(() => { if (q.q !== typed.current) { typed.current = q.q; setText(q.q); } }, [q.q]);
  const change = (patch) => set({ ...patch, page: null });

  const d = list.data; const o = d?.options; const filtered = q.q || q.project || q.ai || q.result;
  const aiOptions = [{ value: '', label: 'All AI accounts' }, ...(o?.connections || []).map((id) => ({ value: `connection:${id}`, label: connectionLabel(accounts?.find((c) => c.id === id) || id).name })), ...(o?.providers || []).map((id) => ({ value: `provider:${id}`, label: `${COMPANY[id] || upper(id)}, any account`, hint: 'Also work from before accounts were kept' }))];
  const titles = (projects.data?.projects || []).filter((p) => p.runId).map((p) => ({ value: p.runId, label: p.title }));
  if (q.project && !titles.some((x) => x.value === q.project)) titles.unshift({ value: q.project, label: d?.rows[0]?.project || 'This project' });

  const columns = [
    { key: 'step', label: 'Step', width: '23%', render: (r) => <span className={s.two}><b>{upper(r.name)}</b><small>{r.agent?.name || 'Program on this computer'}</small></span> },
    { key: 'project', label: 'Project', width: '19%', render: (r) => <Link href={r.href} className={s.project} title={r.project}>{r.project}</Link> },
    { key: 'model', label: 'Model and account', width: '24%', render: (r) => (r.kind === 'tool' ? <span className={s.none}>No AI</span> : <Ai r={r} accounts={accounts} />) },
    { key: 'time', label: 'Time', width: 120, render: (r) => <span className={s.two}><span>{r.result === 'running' ? 'Now' : took(r.ms) || 'Not kept'}</span><small className={s.at}>{moment(r.at)}</small></span> },
    { key: 'cost', label: 'Cost', render: (r) => <span className={s.cost}>{costWords(r.cost)}</span> },
    { key: 'result', label: 'Result', align: 'right', render: (r) => <Result r={r} /> },
  ];
  const head = <PageHead title="Activity" actions={d?.total > 0 && <Button icon={Download} href={`/api/activity.csv?${qs({ ...filters, ws: workspaceId })}`} download>Export</Button>} />;
  if (!d && list.error) return <Page>{head}<ErrorState title="The activity did not load" error={list.error} onRetry={list.reload} /></Page>;
  if (d && !d.total && !filtered && q.period === 'all') return <Page>{head}<Empty icon={History} title="Nothing here yet" text="Every step an agent does shows here, with its model, time and cost." action={<Button kind="primary" href="/?new=1">New project</Button>} /></Page>;
  return (
    <Page>
      {head}
      <NearLimit className={s.near} />
      <div className={s.top}><Totals d={d} runs={runs.data} from={from} period={q.period} accounts={accounts} near={near.data} />{Array.isArray(runs.data) && runs.data.length > 0 && <Days runs={runs.data} />}</div>
      <div className={s.tools}>
        <Search value={text} onChange={setText} placeholder="Search activity" width="100%" />
        <Select label="Project" value={q.project} onChange={(project) => change({ project })} options={[{ value: '', label: 'All projects' }, ...titles]} className={s.pick} />
        <Select label="AI account" value={q.ai} onChange={(ai) => change({ ai })} options={aiOptions} className={s.pick} />
        <Select label="Result" value={q.result} onChange={(result) => change({ result })} options={RESULTS} />
        <span className={s.gap} />
        <Select label="Period" align="end" value={q.period} onChange={(period) => change({ period })} options={PERIODS} />
      </div>
      {!d ? <Skeleton rows={7} /> : (
        <div className={list.stale ? s.stale : ''} aria-busy={list.stale || undefined}>
          {d.rows.length ? <Table label="Activity" rows={d.rows} columns={columns} onRow={setOpen} rowLabel={(r) => `Details of ${r.name}, ${r.project}`} />
            : <Empty icon={filtered ? SearchX : History} title={filtered ? 'Nothing matches these filters' : `No work ${SAID[q.period] || ''}`} text={filtered ? 'Try other words, fewer filters or a longer period.' : 'Choose a longer period to see earlier work.'}
              action={<Button onClick={() => { setText(''); typed.current = ''; set(filtered ? { q: null, project: null, ai: null, result: null, page: null } : { period: 'all' }); }}>{filtered ? 'Clear filters' : 'Show all time'}</Button>} />}
          <Pager page={d.page} pages={d.pages} limit={d.limit} total={d.total} what="steps" onPage={(page) => { set({ page }, { push: true }); window.scrollTo({ top: 0 }); }} />
        </div>
      )}
      {open && <Details r={open} accounts={accounts} onClose={() => setOpen(null)} />}
    </Page>
  );
}

function costWords(c) { return c.kind === 'paid' && c.usd != null ? `${c.text} paid` : c.kind === 'free' ? 'Free' : c.text; }
function Ai({ r, accounts }) {
  const a = accountOf(r, accounts);
  return <ModelTag name={r.modelName || 'Not known'} connection={a || { id: r.provider, name: COMPANY[r.provider] || upper(r.provider) }} />;
}
function Result({ r }) {
  if (r.backupUsed && r.result === 'done') return <Status tone="turn" pill title={r.backupWhy || undefined}>Backup used</Status>;
  return <Status tone={TONE[r.result] || 'off'} title={r.error || undefined}>{r.result === 'running' ? 'Working' : upper(r.result)}</Status>;
}

function Totals({ d, runs, from, period, accounts, near }) {
  const x = useMemo(() => {
    if (!Array.isArray(runs)) return null;
    const start = from ? new Date(`${from}T00:00:00`).getTime() : 0; const real = runs.filter((r) => r.trigger !== 'test');
    const at = (r) => Date.parse(r.finishedAt || r.updatedAt || r.createdAt); const now = real.filter((r) => at(r) >= start); const done = (l) => l.filter((r) => r.status === 'done').length;
    const closed = now.filter((r) => ['done', 'failed', 'interrupted', 'cancelled'].includes(r.status)).length;
    const span = Number(period); const before = span ? done(real.filter((r) => at(r) < start && at(r) >= start - span * DAY)) : null;
    return { done: done(now), closed, before };
  }, [runs, from, period]);
  if (!d || !x) return <div className={s.totals}><Skeleton height={62} width={420} /></div>;
  const t = d.totals; const ids = [...new Set(d.rows.filter((r) => r.kind !== 'tool' && r.cost.kind !== 'paid').map((r) => connectionLabel(accountOf(r, accounts) || r.provider).name))];
  const cells = [
    ['Projects finished', x.done, x.closed ? `${Math.round((x.done / x.closed) * 100)}% of ${x.closed} that ended${x.before == null ? '' : x.before === x.done ? '. Same as before' : `. ${x.done > x.before ? 'Up' : 'Down'} from ${x.before}`}` : 'None ended in this time'],
    ['Agent time', took(t.ms) || '0 min', `${t.rows.toLocaleString('en-US')} step${t.rows === 1 ? '' : 's'}${t.failed ? `, ${t.failed} failed` : ''}${t.backups ? `, ${t.backups} with a backup` : ''}`],
    ['Plan use', ids.length ? andList(ids.slice(0, 3)) : 'None', t.planUsd ? `Worth ${usd(t.planUsd)} at API prices${near ? `, ${usd(near.usd)} in the last ${near.hours} hours` : ''}` : null],
    ['Paid use', `${usd(t.paidUsd)}${t.paidUnknown ? ' or more' : ''}`, [t.paidUnknown ? `${t.paidUnknown} step${t.paidUnknown > 1 ? 's' : ''} without a price` : '', t.credits ? `${t.credits.toLocaleString('en-US')} voice credits` : ''].filter(Boolean).join(', ') || 'Outside your plans'],
  ];
  return <dl className={s.totals}>{cells.map(([k, v, note]) => <div key={k}><dt>{k}</dt><dd>{v}</dd>{note && <dd className={s.note}>{note}</dd>}</div>)}</dl>;
}

function Details({ r, accounts, onClose }) {
  const rows = [
    ['Result', <Result key="r" r={r} />], ['Project', r.project], ['Part of', r.stepName], ['Agent', r.agent?.name || 'No agent. A program on this computer did it.'], r.item && ['Scene', r.item],
    r.kind !== 'tool' && ['Model', <Ai key="m" r={r} accounts={accounts} />], r.asked && r.asked !== r.model && ['Asked for', r.asked],
    r.backupUsed && ['Why the backup', r.backupWhy || 'The reason was not kept.'], ['Started', moment(r.at) || 'Not kept'], ['Took', r.result === 'running' ? 'Still working' : took(r.ms) || 'Not kept'],
    ['Cost', costWords(r.cost)], r.cost.kind === 'plan' && r.cost.usd > 0 && ['At API prices', `${usd(r.cost.usd)}. You do not pay this; your plan covers it.`], r.cost.credits > 0 && ['Voice credits', r.cost.credits.toLocaleString('en-US')],
  ].filter(Boolean);
  return (
    <Drawer title={upper(r.name)} sub={r.project} onClose={onClose} footer={<><Button onClick={onClose}>Close</Button><Button kind="primary" href={r.href}>Open the step</Button></>}>
      {r.error && <div className={s.error}><Note tone="bad" title="What went wrong">{r.error}</Note></div>}
      <dl className={s.details}>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    </Drawer>
  );
}
