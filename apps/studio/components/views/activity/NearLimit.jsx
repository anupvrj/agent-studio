'use client';
import React from 'react';
import { Button, Note } from '@/components/kit';
import { useLiveApi } from '@/lib/live';

/** A warning when the agents used a lot in the last hours, before a plan is full. Shows nothing otherwise. */
export default function NearLimit({ className }) {
  const { data: d } = useLiveApi('/api/usage/window', ['run'], 20000);
  if (!d || !(d.usd >= d.warnAt)) return null;
  return <div className={className}><Note tone="turn" title="Close to your plan’s limit" action={<Button size="sm" href="/ai-models?tab=connections">See accounts</Button>}>In the last {d.hours} hours your agents used ${d.usd.toFixed(2)} of AI, counted at API prices. When a plan is full, steps wait or use their backup.</Note></div>;
}
