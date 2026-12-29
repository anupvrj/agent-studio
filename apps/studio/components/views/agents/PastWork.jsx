'use client';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Empty, ErrorState, ModelTag, Skeleton, Status, Table, useApi } from '@/components/kit';
import { ago } from '@/lib/ago';
import { onStream } from '@/lib/stream';
import s from './Agents.module.css';

const TONE = { done: ['ok', 'Done'], 'asked you': ['turn', 'Asked you'], failed: ['bad', 'Failed'], stopped: ['off', 'Stopped'], working: ['work', 'Working'], 'handed on': ['ok', 'Handed on'] };
const took = (ms) => { const x = Math.round((ms || 0) / 1000); return !x ? '' : x < 60 ? `${x} s` : x < 3600 ? `${Math.round(x / 60)} min` : `${Math.floor(x / 3600)} h ${Math.round((x % 3600) / 60)} min`; };
const upper = (t) => String(t || '').replace(/^./, (c) => c.toUpperCase());

/** What this agent really did, newest first, from the Studio's activity. */
export default function PastWork({ name }) {
  const router = useRouter(); const [page, setPage] = useState(1);
  const { data, error, reload } = useApi(`/api/activity?agent=${encodeURIComponent(name)}&limit=25&page=${page}`);
  useEffect(() => onStream('run', reload), [reload]);
  if (!data) return error ? <ErrorState error={error} onRetry={reload} title="Could not load the past work" /> : <Skeleton rows={4} height={56} />;
  if (!data.rows.length) return <Empty title="No work yet" text="When this agent works in a project, every step it did is listed here." />;
  const columns = [
    { key: 'work', label: 'Work', render: (r) => <span className={s.agentWords}><b>{upper(r.name || r.stepName)}{r.item != null ? `, part ${Number(r.item) + 1 || r.item}` : ''}</b><small>{r.project}</small></span> },
    { key: 'model', label: 'Model', width: 196, render: (r) => <span><ModelTag name={r.modelName} connection={r.connection || { claude: 'claude-plan', openai: 'codex-plan', openrouter: 'openrouter-key', gemini: 'gemini' }[r.provider]} />{r.backupUsed && <small className={s.sub}>The backup did it{r.backupWhy ? `: ${r.backupWhy}` : ''}</small>}</span> },
    { key: 'cost', label: 'Cost', width: 124, render: (r) => <span className={s.dim}>{r.cost?.text}</span> },
    { key: 'took', label: 'Took', width: 90, render: (r) => <span className={s.dim}>{took(r.ms)}</span> },
    { key: 'at', label: 'When', width: 120, render: (r) => <span className={s.dim}>{ago(r.at)}</span> },
    { key: 'result', label: 'Result', width: 124, render: (r) => { const [tone, text] = TONE[r.result] || ['off', upper(r.result)]; return <span title={r.error || undefined}><Status tone={tone}>{text}</Status></span>; } },
  ];
  return (
    <>
      <Table label="Past work" rows={data.rows} columns={columns} onRow={(r) => router.push(r.href)} rowLabel={(r) => `Open ${r.name} in ${r.project}`} />
      {data.pages > 1 && <div className={s.pages}><span>{data.total} pieces of work</span><Button size="sm" disabled={page < 2} onClick={() => setPage(page - 1)}>Newer</Button><Button size="sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Older</Button></div>}
    </>
  );
}
