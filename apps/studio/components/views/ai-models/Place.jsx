'use client';
import React, { useState } from 'react';
import { Button, Dialog, ErrorState, Note, Skeleton, useApi, useToast } from '@/components/kit';
import { api } from '@/lib/api';
import { connectionsChanged } from './Connections';
import s from './AiModels.module.css';

/** Claude's sign-in is either the one of Claude Code on this computer, or one that only the Studio uses. */
export function Place({ c, onClose, onSignIn }) {
  const toast = useToast();
  const { data, error, reload } = useApi('/api/connections/claude-plan/place');
  const [busy, setBusy] = useState(false);
  const to = c.place === 'separate' ? 'shared' : 'separate';
  const go = async () => {
    setBusy(true);
    try {
      const r = await api.put('/api/connections/claude-plan/place', { place: to }); connectionsChanged();
      if (to === 'separate' && r.connection?.status !== 'ready') { toast('Now sign in once for Agent Studio.'); onSignIn(); } else { toast(to === 'separate' ? 'The Studio has its own Claude sign-in.' : 'The Studio shares Claude Code’s sign-in again.'); onClose(); }
    } catch (e) { toast(e.message, 'error'); setBusy(false); }
  };
  return (
    <Dialog title={to === 'separate' ? 'Separate sign-in for Agent Studio' : 'Share the sign-in with Claude Code'} onClose={onClose}
      sub={to === 'separate' ? 'The Studio gets its own Claude sign-in. Signing out here then never touches Claude Code on this computer.' : 'The Studio uses the same sign-in as Claude Code on this computer again.'}
      footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" busy={busy} disabled={!data || !!data.blocked} onClick={go}>{to === 'separate' ? 'Use a separate sign-in' : 'Share the sign-in'}</Button></>}>
      {error && !data ? <ErrorState error={error} onRetry={reload} title="Could not read what this changes" /> : !data ? <Skeleton lines={3} /> : data.blocked ? <Note tone="turn" title="Not possible right now">{data.blocked}</Note>
        : (
          <div className={s.stack}>
            {to === 'separate' && data.losses?.length > 0 && <><b>What changes for your agents</b><ul className={s.losses}>{data.losses.map((x) => <li key={x}>{x}</li>)}</ul></>}
            {to === 'separate' && <p>You sign in once more, for the Studio only. Claude Code on this computer stays signed in.</p>}
          </div>
        )}
    </Dialog>
  );
}
