'use client';
import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { MessageCircle } from 'lucide-react';
import { Button, Card, Dialog, Empty, ErrorState, Note, Page, PageHead, Select, Skeleton, splitRef, connectionLabel, useApi, useToast } from '@/components/kit';
import { useStudio } from '@/components/Shell';
import { api } from '@/lib/api';
import { andList } from '@/lib/studio';
import { talkFirst, LENGTHS } from '@/lib/drafts';
import { lengthWords, took } from '@/lib/words';
import Brief from './Brief';
import Look from './Look';
import StepTable from './StepTable';
import s from './Plan.module.css';

export default function Plan() { return <Suspense fallback={null}><Gate /></Suspense>; }

/** /new without a draft is the start form, and that is Home. */
function Gate() {
  const id = useSearchParams().get('draft'); const router = useRouter();
  useEffect(() => { if (!id) router.replace('/?new=1'); }, [id, router]);
  return id ? <Check key={id} id={id} /> : null;
}

function Check({ id }) {
  const router = useRouter(); const toast = useToast();
  const draft = useApi(`/api/drafts/${id}`); const planned = useApi(`/api/drafts/${id}/plan`);
  const [saving, setSaving] = useState(0); const [starting, setStarting] = useState(''); const [twin, setTwin] = useState(null); const [bad, setBad] = useState('');
  const d = draft.data; const plan = planned.data;

  // Changes go one after another, so a slow answer never puts an older plan back.
  const line = useRef(Promise.resolve());
  const save = (body) => {
    setSaving((n) => n + 1); setBad('');
    const job = line.current.then(async () => {
      try { planned.setData(await api.put(`/api/drafts/${id}/plan`, body)); return true; }
      catch (e) { toast(e.message, 'error'); return false; }
      finally { setSaving((n) => n - 1); }
    });
    line.current = job; return job;
  };
  const changed = (next) => { draft.setData(next); return planned.reload(); };

  const start = async (anyway) => {
    setStarting('start'); setBad('');
    await line.current;
    try { const r = await api.post(`/api/drafts/${id}/start`, anyway ? { anyway: true } : {}); router.push(r.href); }
    catch (e) { setStarting(''); if (e.data?.needsAnyway) setTwin({ ...e.data.twin, message: e.message }); else { setTwin(null); setBad(e.message); planned.reload(); } }
  };
  const talk = async () => {
    setStarting('talk'); setBad(''); await line.current;
    try { router.push(await talkFirst(id)); } catch (e) { setStarting(''); setBad(e.message); }
  };

  const gone = [draft.error, planned.error].find((e) => e && !(d && plan));
  if (gone) return <Page>{gone.status === 404 ? <Empty title="This draft is not here any more" text="It may have started already, or it was moved to the trash." action={<><Button href="/projects">See projects</Button><Button kind="primary" href="/?new=1">New project</Button></>} /> : <ErrorState title="The plan did not load" error={gone} onRetry={() => { draft.reload(); planned.reload(); }} />}</Page>;
  const head = <PageHead title="Check the plan, then start" sub="Nothing runs until you press Start." actions={<Button kind="ghost" href={`/?draft=${id}`}>Back to brief</Button>} />;
  if (!d || !plan) return <Page>{head}<div className={s.grid}><div className={s.main}><Skeleton height={156} /><Skeleton height={320} /></div><div className={s.side}><Skeleton height={328} /><Skeleton height={180} /></div></div></Page>;

  const lengths = [...new Set([...LENGTHS, plan.lengthSec])].sort((a, b) => a - b).map((v) => ({ value: v, label: lengthWords(v) }));
  const picked = plan.workflow.picked;
  return (
    <Page>
      {head}
      <div className={s.grid}>
        <div className={s.main}>
          <Brief draft={d} onSaved={changed} />
          <div className={s.choices}>
            <Choice label="Workflow"><Select label="Workflow" wide value={picked ? plan.workflow.id : 'auto'} onChange={(v) => save({ workflow: v })}
              options={[{ value: 'auto', label: picked ? 'Pick for me' : `Pick for me: ${plan.workflow.name}`, hint: 'From what you gave' }, ...plan.workflows.map((w) => ({ value: w.id, label: w.name, hint: `${w.steps} step${w.steps === 1 ? '' : 's'}` }))]} /></Choice>
            <Choice label="Length"><Select label="Length" wide value={plan.lengthSec} onChange={async (v) => { if (await save({ lengthSec: v })) draft.reload(); }} options={lengths} /></Choice>
            <Choice label="While it works"><Select label="While it works" wide value={plan.mode} onChange={(v) => save({ mode: v })}
              options={[{ value: 'ask', label: 'Ask me', hint: 'Stops at every checkpoint below' }, { value: 'auto', label: 'Autonomous', hint: 'Decides alone. Still asks before voice credits and at the storyboard' }]} /></Choice>
          </div>
          <StepTable plan={plan} save={save} />
        </div>
        <aside className={s.side} aria-label="Summary">
          <Look plan={plan} save={save} />
          <Total plan={plan} saving={saving > 0} starting={starting} bad={bad} onStart={() => start()} onTalk={talk} />
        </aside>
      </div>
      {twin && (
        <Dialog title="You already have this video" sub={twin.message} onClose={() => setTwin(null)}
          footer={<><Button busy={starting === 'start'} onClick={() => start(true)}>Start a second one</Button><Button kind="primary" data-autofocus href={twin.href}>Open the first one</Button></>} />
      )}
    </Page>
  );
}

const Choice = ({ label, children }) => <div className={s.choice}><span aria-hidden>{label}</span>{children}</div>;

/** What it takes, what is in the way, and the two ways to go on. */
function Total({ plan, saving, starting, bad, onStart, onTalk }) {
  const { connections } = useStudio(); const apps = useApi(plan.voiceCredits ? '/api/apps' : null);
  const live = plan.rows.filter((r) => !r.skipped && r.canPickModel);
  const { uses, blocks } = useMemo(() => {
    const by = new Map();
    for (const r of live) { const c = splitRef(r.modelRef).connection; if (!by.has(c)) by.set(c, []); by.get(c).push(r); }
    const find = (id) => connections.list?.find((c) => c.id === id); const out = [];
    for (const [id, rows] of by) {
      const c = find(id); if (!c || ['ready', 'checking'].includes(c.status)) continue;
      const alone = rows.filter((r) => { const b = splitRef(r.backupRef).connection; return !b || find(b)?.status !== 'ready'; });
      const names = (l) => andList(l.length > 5 ? [...l.slice(0, 4).map((r) => r.name), `${l.length - 4} more steps`] : l.map((r) => r.name));
      out.push(alone.length ? { id, title: `${connectionLabel(c).name} is not signed in`, text: `Needed for: ${names(alone)}.`, href: `/ai-models?tab=connections&connect=${id}`, go: 'Sign in' } : { id, soft: true, title: `${connectionLabel(c).name} is not signed in`, text: `The backup does this work: ${names(rows)}.`, href: `/ai-models?tab=connections&connect=${id}`, go: 'Sign in' });
    }
    return { uses: [...by.keys()].map((id) => find(id) || { id, pays: /-key$/.test(id) ? 'paid' : 'plan' }), blocks: out };
  }, [plan.rows, connections.list]); // eslint-disable-line react-hooks/exhaustive-deps
  const voiceOff = Array.isArray(apps.data) && apps.data.find((a) => a.id === 'elevenlabs' && !a.connected);
  const plans = uses.filter((c) => c.pays !== 'paid').map((c) => connectionLabel(c).name); const paid = uses.filter((c) => c.pays === 'paid').map((c) => connectionLabel(c).name);
  const unknown = plan.minutesUnknown.length;
  return (
    <Card>
      <dl className={s.totals}>
        <div><dt>Time</dt><dd title={unknown ? `No earlier run says how long ${unknown} of the steps take` : undefined}>{plan.minutes == null ? 'Not known yet' : `${unknown ? 'Over' : 'About'} ${took(Math.max(1, plan.minutes) * 60000)}`}</dd></div>
        <div><dt>AI</dt><dd>{!uses.length ? 'None needed' : <>{plans.length > 0 && <span>In your {andList(plans)} plan{new Set(plans).size > 1 ? 's' : ''}</span>}{paid.length > 0 && <span>Paid per use: {andList(paid)}</span>}</>}</dd></div>
        <div><dt>Voice credits</dt><dd title={plan.voiceCredits?.how}>{plan.voiceCredits ? `About ${plan.voiceCredits.about.toLocaleString('en-US')}` : 'None'}</dd></div>
        <div><dt>You approve</dt><dd>{plan.checkpoints ? `${plan.checkpoints} time${plan.checkpoints > 1 ? 's' : ''}` : 'Nothing'}</dd></div>
      </dl>
      {(plan.problems.length > 0 || bad || blocks.length > 0 || voiceOff) && (
        <div className={s.notes}>
          {plan.problems.map((p) => <Note key={p} tone="bad" title="Fix this first" action={/what the video is about/.test(p) ? undefined : <Button size="sm" href={`/workflows/${plan.workflow.id}`}>Open the workflow</Button>}>{p}</Note>)}
          {bad && <Note tone="bad" title="It did not start">{bad}</Note>}
          {blocks.map((b) => <Note key={b.id} tone={b.soft ? 'info' : 'turn'} title={b.title} action={<Button size="sm" href={b.href}>{b.go}</Button>}>{b.text}</Note>)}
          {voiceOff && <Note tone="turn" title="ElevenLabs is not connected" action={<Button size="sm" href="/apps?app=elevenlabs">Connect</Button>}>The audio step needs it to speak your script. You can start now and connect it before that step.</Note>}
        </div>
      )}
      <Button kind="primary" wide className={s.start} disabled={!plan.canStart || !!starting || saving} busy={starting === 'start'} onClick={onStart}>Start project</Button>
      <Button kind="ghost" wide icon={MessageCircle} disabled={!plan.canStart || !!starting} busy={starting === 'talk'} onClick={onTalk}>Talk it through first</Button>
      <p className={s.foot}>The Studio asks its questions in a chat, then plans with your answers.</p>
    </Card>
  );
}
