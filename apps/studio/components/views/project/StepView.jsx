'use client';
import React, { useCallback, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { Button, Empty, ErrorState, Page, useToast } from '@/components/kit';
import { useProject } from '@/components/ProjectShell';
import { ChangeDialog, loadImpact } from './Dialogs';
import { FrameSkeleton } from './StepFrame';
import { StepProvider, call, useAct, useStep } from './use';

const load = (f) => dynamic(f, { loading: () => <FrameSkeleton /> });
const VIEWS = {
  brief: load(() => import('./Brief')), script: load(() => import('./Script')), storyboard: load(() => import('./Storyboard')), audio: load(() => import('./Audio')),
  video: load(() => import('./Video')), deliver: load(() => import('./Deliver')), details: load(() => import('./Details')),
};
const Compare = dynamic(() => import('./Compare'));

/** What every part of a project page can do: act, change (says first what runs again) and compare. Used by the chat and by an opened result, each with its own data. */
export function Provide({ step, data, live, waiting, children }) {
  const project = useProject(); const { id, run } = project; const toast = useToast(); const { error, reload: again } = live;
  const base = `/api/projects/${encodeURIComponent(id)}`;
  const reload = useCallback(() => Promise.all([again(), project.reload()]), [again, project.reload]);
  const [act, busy] = useAct(toast, reload);
  const [ask, setAsk] = useState(null); const [compare, setCompare] = useState(null);

  /** Run a change. If other steps have to be made again because of it, say which ones first. Resolves to true when it was done. */
  const change = useCallback(async (spec) => {
    const run1 = (extra, key) => act(key, () => spec.send(extra), spec.done);
    let loaded = null;
    if (!spec.note) {
      try { loaded = await loadImpact(id, spec.impact); } catch (e) { toast(e.message, 'error'); return false; }
      const stop = loaded.supported === false ? loaded.reason : loaded.blocked; if (stop) { toast(stop, 'error'); return false; }
      if (!spec.always && !loaded.again.length && !loaded.spendsCredits) return !!await run1({ confirm: true }, spec.key || 'change');
    }
    return new Promise((res) => setAsk({ ...spec, loaded, end: (ok) => { setAsk(null); res(ok); }, send: async (extra) => { const r = await run1(extra, extra.update ? 'change-update' : 'change'); if (r) { setAsk(null); res(true); } } }));
  }, [act, id, toast]);
  const openCompare = useCallback((stage) => setCompare(typeof stage === 'string' ? stage : true), []);
  const ctx = useMemo(() => ({ step, data, run, base, reload, act, busy, change, toast, openCompare }), [step, data, run, base, reload, act, busy, change, toast, openCompare]);

  if (!data) {
    const bad = project.error || error; if (bad && /not found/i.test(bad.message || bad)) return <Page><Empty title="There is no such project" text="It may be in the trash, or the link is not complete." action={<Button kind="primary" href="/projects">See all projects</Button>} /></Page>; if (bad) return <Page><ErrorState title="This project did not open" error={bad} onRetry={reload} /></Page>;
    return waiting;
  }
  if (project.loading || (data.runId && !run)) return waiting;
  const withVersions = (run?.stages || []).filter((x) => data.stages?.some((y) => y.id === x.id) && ((x.vers?.count || 0) > 1 || Object.keys(x.vers?.items || {}).length)).map((x) => ({ id: x.id, name: data.stages.find((y) => y.id === x.id).name }));
  const first = compare === true ? (withVersions.find((x) => x.id === data.versions?.stageId) || withVersions[0])?.id : compare;
  return (
    <StepProvider value={ctx}>
      {children}
      {ask && <ChangeDialog id={id} spec={ask} busy={busy} onClose={() => ask.end(false)} />}
      {compare && first && <Compare id={id} stages={withVersions} stage={first} onClose={() => setCompare(null)}
        onRestore={({ stage, version, item, name }) => { setCompare(null); change({ title: `Use version ${version} of ${item || name}?`, impact: { action: 'version', stage }, hand: true, confirmLabel: `Use version ${version}`, send: () => call('POST', `${base}/restore`, { stage, version, item }), done: `Version ${version} is in use` }); }} />}
    </StepProvider>
  );
}

/** One result, opened on the right (or the details, a page of their own). It loads the step and keeps it live; the view only draws. */
export default function StepView({ step }) {
  const live = useStep(step); const View = VIEWS[step];
  return <Provide step={step} data={live.data} live={live} waiting={<FrameSkeleton />}><View key={step} /></Provide>;
}
