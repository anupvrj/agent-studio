'use client';
import React from 'react';
import Link from 'next/link';
import { ChevronRight, X } from 'lucide-react';
import { ErrorState, IconButton, Skeleton } from '@/components/kit';
import { useProject } from '@/components/ProjectShell';
import { ResultIcon } from './ResultCard';
import { useRoom } from './Room';
import { useLive } from './use';
import s from './Results.module.css';

/** Everything the project made, the newest step first. */
export default function Results() {
  const { id, href } = useProject(); const { close } = useRoom(); const { data, error, reload } = useLive(`/api/projects/${encodeURIComponent(id)}/chat`);
  const list = [...(data?.results || [])].reverse();
  return (
    <div className={s.results}>
      <header><h2>Results</h2><IconButton icon={X} label="Close the results" onClick={close} /></header>
      {error && !data ? <ErrorState error={error} onRetry={reload} /> : !data ? <div className={s.none}><Skeleton rows={4} /></div> : !list.length ? <p className={s.none}>What the agents make shows here.</p> : (
        <ul>{list.map((r) => <li key={r.key}><Link href={`${href(r.step)}${r.key === r.step ? '' : `?show=${encodeURIComponent(r.key)}`}`}><ResultIcon icon={r.icon} /><b>{r.name}</b><span>{r.approved ? 'Approved' : r.fact}</span><ChevronRight size={16} strokeWidth={1.75} aria-hidden /></Link></li>)}</ul>)}
    </div>
  );
}
