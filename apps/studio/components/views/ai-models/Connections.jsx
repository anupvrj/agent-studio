'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { TriangleAlert } from 'lucide-react';
import { Beta, Button, Card, Checkbox, ErrorState, Field, Input, Menu, Note, Skeleton, Status, Tile, connectionLabel, refreshApi, useApi, useToast } from '@/components/kit';
import { useStudio } from '@/components/Shell';
import { andList } from '@/lib/studio';
import { api } from '@/lib/api';
import { onStream } from '@/lib/stream';
import { ago } from '@/lib/ago';
import { MAIN, STATE, describe, isKey, titleOf, usd, usedText, usedTip } from './connections';
import { SignIn } from './SignIn';
import { SignOut } from './SignOut';
import { Place } from './Place';
import { Account } from './Account';
import { StepsTable, usePickedWorkflow, useStepRows } from './StepsTable';
import s from './AiModels.module.css';

/** Everything that shows a connection's state asks again. */
export function connectionsChanged() { refreshApi('/api/connections'); refreshApi('/api/providers'); refreshApi('/api/model-options'); }

export default function Connections() {
  const { connections } = useStudio();
  const list = connections.list;
  const router = useRouter(); const params = useSearchParams();
  const [signIn, setSignIn] = useState(null); // { id, now }
  const [out, setOut] = useState(null);
  const [place, setPlace] = useState(false); const [account, setAccount] = useState(false);
  const { workflow } = usePickedWorkflow();
  const steps = useStepRows(workflow);

  // /ai-models?connect=codex-plan opens that sign-in. It never starts by itself: a link must not open a sign-in page.
  const want = params.get('connect');
  const known = !!list?.some((c) => c.id === want);
  useEffect(() => { if (want && known) setSignIn({ id: want }); }, [want, known]);
  const closeSignIn = useCallback(() => { setSignIn(null); if (want) router.replace('/ai-models', { scroll: false }); }, [want, router]);

  if (!list) return connections.error ? <div className={s.top}><ErrorState error={connections.error} onRetry={connections.reload} title="Could not read your AI connections" /></div> : <Loading />;

  const by = Object.fromEntries(list.map((c) => [c.id, c]));
  const shown = [...MAIN.map((id) => by[id]).filter(Boolean), ...list.filter((c) => !MAIN.includes(c.id) && c.status !== 'off' && c.status !== 'checking')];
  const addable = list.filter((c) => !shown.includes(c));
  const ended = list.filter((c) => c.status === 'expired');
  const fine = list.filter((c) => c.status === 'ready');
  const nothing = !fine.length && !ended.length && !list.some((c) => c.status === 'checking');
  const backup = steps.rows.filter((r) => ended.some((c) => c.id === r.connection));
  const switched = backup.filter((r) => r.state === 'backup').length; const waiting = backup.length - switched;

  return (
    <div className={s.top}>
      {ended.length > 0 && (
        <Note tone="turn" icon={TriangleAlert} title={ended.length === 1 ? (isKey(ended[0]) ? `Your ${ended[0].name} needs a new key` : `${ended[0].name} needs you to sign in again`) : `${andList(ended.map((c) => c.name))} need you to sign in again`}
          action={<Button kind="primary" onClick={() => setSignIn({ id: ended[0].id, now: !isKey(ended[0]) })}>{isKey(ended[0]) ? 'Add a new key' : `Sign in to ${ended[0].name}`}</Button>}>
          {[switched && `${switched === 1 ? 'One step uses' : `${switched} steps use`} a backup.`, waiting && `${waiting === 1 ? 'One step waits' : `${waiting} steps wait`} for you.`, fine.length && `${andList(fine.map((c) => c.name))} ${fine.length === 1 ? 'works' : 'work'} as usual.`].filter(Boolean).join(' ')}
        </Note>
      )}
      {nothing && <Note tone="info" title="Connect one AI to start">Any one of these is enough. You can add the others later.</Note>}
      <PlanLimit ready={by['claude-plan']?.status === 'ready'} />
      <div className={s.cards}>{shown.map((c) => <ConnectionCard key={c.id} c={c} onSignIn={(now) => setSignIn({ id: c.id, now })} onSignOut={() => setOut(c)} onPlace={() => setPlace(true)} onAccount={() => setAccount(true)} />)}</div>

      {addable.length > 0 && (
        <div className={s.bandRow}>
          <div className={s.bandWords}><b>{addable.some(isKey) ? 'Prefer to pay per use?' : 'Use Gemini too?'}</b><span>{addable.some(isKey) ? 'API keys are their own connections, so they never replace your plan sign-in.' : 'It is its own connection, like the others.'}</span></div>
          <div className={s.bandButtons}>{addable.map((c) => <Button key={c.id} onClick={() => setSignIn({ id: c.id })}>{isKey(c) ? `Add ${c.name}` : `Connect ${c.name}`}</Button>)}</div>
        </div>
      )}

      <section aria-labelledby="steps-h">
        <div className={s.h2row}><h2 id="steps-h">Models by step{workflow ? <small>{workflow.name}</small> : null}</h2><Link className={s.link} href="/ai-models?tab=steps">Edit all steps</Link></div>
        <StepsTable workflow={workflow} data={steps} limit={3} onConnect={(id) => setSignIn({ id })} />
      </section>

      <PaidUse openai={by['openai-key']?.status === 'ready'} />

      {signIn && by[signIn.id] && <SignIn key={signIn.id} c={by[signIn.id]} now={signIn.now} onClose={closeSignIn} />}
      {place && by['claude-plan'] && <Place c={by['claude-plan']} onClose={() => setPlace(false)} onSignIn={() => { setPlace(false); setSignIn({ id: 'claude-plan', now: true }); }} />}
      {account && <Account onClose={() => setAccount(false)} />}
      {out && <SignOut c={by[out.id] || out} onClose={() => setOut(null)} />}
    </div>
  );
}

const Loading = () => <div className={s.top} role="status"><span className="sr-only">Checking your AI connections</span><div className={s.cards}>{[0, 1, 2].map((i) => <Card key={i} className={s.connection}><Skeleton lines={7} /></Card>)}</div></div>;

function ConnectionCard({ c, onSignIn, onSignOut, onPlace, onAccount }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [tested, setTested] = useState(null);
  const key = isKey(c); const [tone, words] = STATE[c.status] || STATE.checking;
  const byKey = key || (c.id === 'gemini' && /key/i.test(c.account || ''));
  const test = async () => {
    setBusy(true); setTested(null);
    try { const r = await api.post(`/api/connections/${c.id}/test`); setTested(r); if (!r.ok) toast(r.error, 'error'); else toast(r.detail || `${c.name} works.`); }
    catch (e) { setTested({ ok: false, error: e.message }); toast(e.message, 'error'); }
    setBusy(false); connectionsChanged();
  };
  const startAgain = async () => {
    setBusy(true);
    try { await api.post(`/api/connections/${c.id}/start`); toast('The Studio uses Claude again.'); } catch (e) { toast(e.message, 'error'); }
    setBusy(false); connectionsChanged();
  };
  const expired = c.status === 'expired'; const on = c.status === 'ready' || c.status === 'problem';
  return (
    <Card className={s.connection} tone={expired ? 'turn' : undefined} aria-label={titleOf(c)}>
      <header className={s.cHead}><Tile letter={connectionLabel(c).letter} size="lg" /><h3>{titleOf(c)}{c.beta && <> <Beta /></>}</h3><Status tone={tone} pill={expired}>{expired && key ? 'New key needed' : words}</Status></header>
      <p className={s.about}>{describe(c)}</p>
      <dl className={s.facts}>
        <div><dt>Pays with</dt><dd title={c.paysText}>{c.pays === 'plan' && c.id !== 'gemini' ? 'Your plan' : c.paysText || '–'}</dd></div>
        <div><dt>Used by</dt><dd title={usedTip(c.usedBy)}>{usedText(c.usedBy)}</dd></div>
        {c.pays === 'paid' && c.status !== 'expired' ? <div><dt>Monthly limit</dt><dd>{c.limitUsd == null ? 'No limit' : usd(c.limitUsd)}</dd></div>
          : expired ? <div><dt>Last worked</dt><dd>{ago(c.lastWorkedAt) || 'Not known'}</dd></div>
            : <div><dt>Last checked</dt><dd>{ago(c.checkedAt) || 'Not yet'}</dd></div>}
      </dl>
      <div className={s.cButtons}>
        {expired ? <Button kind="primary" onClick={() => onSignIn(!key)}>{key ? 'Add a new key' : 'Sign in'}</Button>
          : on ? <>
            <Button busy={busy} onClick={test} title={byKey ? 'Free check of the key' : 'Asks one short question on your plan'}>{busy ? 'Testing' : 'Test'}</Button>
            <Button onClick={onSignOut}>{byKey ? 'Remove key' : 'Sign out'}</Button>
          </>
            : c.stopped ? <Button kind="primary" busy={busy} onClick={startAgain}>Use Claude again</Button>
            : <Button kind={c.status === 'off' ? 'primary' : 'default'} disabled={c.status === 'checking'} onClick={() => onSignIn(!key && c.installed !== false && c.id !== 'gemini')}>{c.installed === false ? 'How to install' : key ? 'Add key' : 'Sign in'}</Button>}
        {(on || expired || c.place) && !c.old && <span className={s.more}><Menu label={`More for ${titleOf(c)}`} items={[
          on && { label: byKey ? 'Replace key' : 'Switch account', onSelect: () => onSignIn(false) },
          expired && { label: byKey ? 'Remove key' : 'Sign out', onSelect: onSignOut },
          c.id === 'claude-plan' && on && { label: 'Account details', onSelect: onAccount },
          c.place && { label: c.place === 'separate' ? 'Share the sign-in with Claude Code' : 'Separate sign-in for Agent Studio', onSelect: onPlace },
          { label: 'Check again', onSelect: () => api.get('/api/connections?fresh=1').then(connectionsChanged, (e) => toast(e.message, 'error')) }]} /></span>}
      </div>
      <p className="sr-only" role="status">{tested ? (tested.ok ? `${c.name} works.` : tested.error) : ''}</p>
    </Card>
  );
}

/** The 5-hour limit is Anthropic's; the Studio can only see its own part of it, so this says "may". */
function PlanLimit({ ready }) {
  const { data: u, reload } = useApi(ready ? '/api/usage/window' : null);
  useEffect(() => onStream('run', reload), [reload]);
  if (!ready || !u || u.usd < u.warnAt) return null;
  return <Note tone="turn" icon={TriangleAlert} title="You may be near your Claude plan’s limit">In the last {u.hours} hours agents did {u.steps} steps, worth {usd(u.usd)} at API prices. You are not charged this, but Claude can pause until the limit resets. Steps with a backup carry on.</Note>;
}

/** The rules for models that cost money. The first one is fixed in the engine, so it is shown as fixed. */
function PaidUse({ openai }) {
  const toast = useToast();
  const { data, setData } = useApi('/api/settings');
  const [text, setText] = useState(''); const [busy, setBusy] = useState(false);
  const saved = data?.monthlyPaidUsd == null ? '' : String(data.monthlyPaidUsd);
  const last = useRef(null);
  useEffect(() => { if (data && last.current !== saved) { last.current = saved; setText(saved); } }, [data, saved]);
  if (!data) return null;
  const bad = text.trim() !== '' && !(Number(text) >= 0);
  const save = async (e) => {
    e.preventDefault(); if (bad) return; setBusy(true);
    try { setData(await api.put('/api/settings', { monthlyPaidUsd: text.trim() === '' ? null : Number(text) })); toast('Monthly limit saved.'); connectionsChanged(); } catch (x) { toast(x.message, 'error'); }
    setBusy(false);
  };
  return (
    <Card title="Paid use" sub="For API keys and OpenRouter" className={s.paid}>
      <div className={s.paidGrid}>
        <form onSubmit={save} className={s.limit}>
          <Field label="Monthly limit in dollars" error={bad ? 'Write a number, or leave it empty for no limit.' : null}><Input value={text} onChange={setText} inputMode="decimal" placeholder="No limit" /></Field>
          <Button type="submit" busy={busy} disabled={bad || text.trim() === saved}>Save</Button>
        </form>
        <div>
          <Checkbox checked disabled onChange={() => {}} label="Ask me before switching from a plan to paid use" hint="Always on, so a backup can never cost money without your yes." />
        </div>
      </div>
      <p className={s.small}>{usd(data.paidThisMonthUsd)} used this month{data.paidUnknown ? ', plus work without a reported price' : ''}. {openai ? 'Work on your OpenAI API key is not in this sum, because Codex reports tokens and no price. ' : 'Work on an OpenAI API key can’t be counted, because Codex reports tokens and no price. '}Set a limit at OpenAI for that.</p>
    </Card>
  );
}
