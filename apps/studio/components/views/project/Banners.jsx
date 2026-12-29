'use client';
import React, { useState } from 'react';
import { Pause } from 'lucide-react';
import { Button, Confirm } from '@/components/kit';
import { call, useStepCtx } from './use';

export const working = (run) => !!run && (run.status === 'running' || run.stages.some((x) => x.status === 'running'));

/** Pause, while agents work. Asked once only when something that costs credits is cut off. */
export function StopButton({ size }) {
  const { run, data, base, act, busy } = useStepCtx(); const [ask, setAsk] = useState(false);
  if (!working(run)) return null;
  const pause = async () => { await act('stop', () => call('POST', `${base}/stop`, {}), 'Paused. Press Continue to go on.'); setAsk(false); };
  return (
    <>
      <Button size={size} icon={Pause} busy={busy === 'stop' && !ask} onClick={() => (data?.running?.some((r) => r.costs) ? setAsk(true) : pause())}>Pause</Button>
      {ask && <Confirm title="Pause now?" text="A step uses paid credits right now. What it already used is not given back. Everything that is done is kept." confirmLabel="Pause" busy={busy === 'stop'} onConfirm={pause} onClose={() => setAsk(false)} />}
    </>
  );
}
