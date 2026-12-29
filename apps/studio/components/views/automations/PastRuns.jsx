'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { Button, Drawer, Empty, ErrorState, Note, Skeleton, Status } from '@/components/kit';
import { runWords } from '@/lib/automation';
import { useLiveApi } from '@/lib/live';
import { moment } from '@/lib/words';
import s from './Automations.module.css';

const FROM = { gmail: 'Email', sheet: 'Row', folder: 'File' };
const BIG = 60000;

/** The runs of one automation, newest first. `focus` is a run that just started: it stands on top and follows live. */
export default function PastRuns({ id, name, focus, note, onClose }) {
  const { data, error, reload } = useLiveApi(`/api/automations/${id}/runs`, ['run']);
  const now = focus && data?.find((r) => r.id === focus); const rest = (data || []).filter((r) => r !== now); const [n, setN] = useState(30);
  return (
    <Drawer title={focus ? 'The test' : 'Past runs'} sub={name} onClose={onClose} footer={<Button onClick={onClose}>Close</Button>}>
      {!data ? (error ? <ErrorState error={error} onRetry={reload} title="Could not load the runs" /> : <Skeleton rows={4} height={64} />) : (
        <>
          {focus && note && <p className={s.quiet} style={{ marginBottom: 12 }}>{note}</p>}
          <ul className={s.runs} aria-live="polite">{now ? <Run r={now} focus /> : focus && <li className={s.focus}><Status tone="work">Starting</Status></li>}</ul>
          {focus && rest.length > 0 && <h3 style={{ margin: '20px 0 12px' }}>Before this</h3>}
          {rest.length > 0 ? <ul className={s.runs}>{rest.slice(0, n).map((r, i) => <Run key={r.id || `${r.at}${i}`} r={r} />)}</ul> : !focus && <Empty title="No runs yet" text="Each run shows here, with what came out of it." />}
          {rest.length > n && <Button size="sm" onClick={() => setN(n + 30)}>Show more</Button>}
        </>
      )}
    </Drawer>
  );
}

function Run({ r, focus }) {
  const w = runWords(r);
  return (
    <li className={focus ? s.focus : ''}>
      <header><Status tone={w.tone} pill={w.pill}>{w.text}{r.test && !focus ? ' (test)' : ''}</Status><time dateTime={r.at}>{moment(r.at)}</time></header>
      {r.item?.title && <p>{FROM[r.item.type] || 'Item'}: {r.item.title}</p>}
      {['failed', 'skipped', 'missed'].includes(r.status) && r.text && <p>{r.text}</p>}
      {focus && r.status === 'running' && <p className={s.quiet}>The agents are working. You can close this; the run goes on.</p>}
      {r.result?.text && <p>{r.result.text}</p>}
      {r.id && <Links r={r} open={focus} />}
    </li>
  );
}

/** The text a step wrote opens right here. Anything else is one click away in the project. */
function Links({ r }) {
  const [text, setText] = useState(null); const [bad, setBad] = useState(''); const f = r.result?.file; const readable = /\.(md|txt|json|csv|srt)$/i.test(f || '');
  const read = async () => {
    if (text !== null) { setText(null); return; }
    setBad('');
    try { const a = await fetch(`/api/raw?${new URLSearchParams({ run: r.id, stage: r.result.stage, path: f.slice(f.indexOf('/') + 1) })}`); if (!a.ok) throw new Error(); const t = await a.text(); setText(t.length > BIG ? `${t.slice(0, BIG)}\n…` : t); } catch { setBad('The file could not be read. Open the project to see it.'); }
  };
  return (
    <>
      <div className={s.links}>{readable && <button type="button" aria-expanded={text !== null} onClick={read}>{text === null ? 'Read the result' : 'Hide the result'}</button>}<Link href={`/projects/${encodeURIComponent(r.id)}`}>{r.status === 'waiting' ? 'Look and approve' : 'Open the project'}</Link></div>
      {bad && <Note tone="bad">{bad}</Note>}
      {text !== null && <pre className={s.text} tabIndex={0} aria-label="The result">{text || '(empty)'}</pre>}
    </>
  );
}
