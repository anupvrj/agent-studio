'use client';
import React from 'react';
import { Button, Dialog, ErrorState, Skeleton, useApi } from '@/components/kit';
import s from './AiModels.module.css';

const day = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** Who is signed in to Claude. Only what Claude Code reports: a line it does not know is left out. */
export function Account({ onClose }) {
  const { data: a, error, reload } = useApi('/api/account');
  const rows = a ? [['Account', a.email], ['Signed in with', a.method === 'claude.ai' ? 'Claude account' : a.method === 'console' ? 'Anthropic Console' : a.method], ['Plan', a.billing === 'api' ? 'Pay per use' : a.plan], ['Organisation', a.org], ['Sign-in ends', a.expiresAt && day(a.expiresAt)]].filter(([, v]) => v) : [];
  return (
    <Dialog title="Claude account" onClose={onClose} footer={<Button onClick={onClose}>Close</Button>}>
      {error && !a ? <ErrorState error={error} onRetry={reload} /> : !a ? <Skeleton lines={3} /> : <ul className={s.writers}>{rows.map(([k, v]) => <li key={k}><span>{k}</span><b>{v}</b></li>)}</ul>}
    </Dialog>
  );
}
