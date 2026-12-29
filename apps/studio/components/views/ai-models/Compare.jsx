'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Button, Confirm, Dialog, Drawer, Empty, ErrorState, Field, Note, PageHead, Select, Skeleton, Status, useApi, useToast } from '@/components/kit';
import { useStudio } from '@/components/Shell';
import { api } from '@/lib/api';
import { goalTitle } from '@/lib/project';
import { usd } from './connections';
import s from './AiModels.module.css';

const LIMIT = 2; // LIMIT_USD in server/lib/compare.js, which refuses anything above it
const when = (iso) => new Date(iso).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const cost = (w) => (w.costUsd === 0 ? 'In your plan' : w.costUsd == null ? 'Price not reported' : usd(w.costUsd));
const took = (ms) => { const n = Math.round((ms || 0) / 1000); return n < 60 ? `${n} s` : `${Math.floor(n / 60)} min ${n % 60} s`; };

/** One brief written by several models. The engine sends the names only after the pick, so they can't leak before. */
export default function Compare({ tabs }) {
  const { data: list, error, reload } = useApi('/api/compare');
  const [chosen, setChosen] = useState(''); const [fresh, setFresh] = useState(false);
  const id = list?.some((c) => c.id === chosen) ? chosen : list?.[0]?.id;
  return (
    <>
      <PageHead title="Compare models" sub="Same brief, names hidden. Pick the script you like best." actions={<>
          {list?.length > 1 && <Select label="Comparison" value={id} onChange={setChosen} align="end" options={list.map((c) => ({ value: c.id, label: when(c.createdAt), hint: c.status !== 'ready' ? 'Being written' : c.pick ? `You picked ${c.pick}` : 'Not picked yet' }))} />}
          <Button icon={Plus} onClick={() => setFresh(true)}>New comparison</Button>
      </>} />
      {tabs}
      <div className={s.top}>
      {error && !list ? <ErrorState error={error} onRetry={reload} title="Could not load your comparisons" /> : !list ? <Skeleton rows={2} height={120} />
        : !id ? <Empty title="No comparison yet" text="Let several models write the script for one of your projects. You read them without names and pick the best." action={<Button kind="primary" onClick={() => setFresh(true)}>New comparison</Button>} />
          : <One key={id} id={id} onPicked={reload} />}
      </div>
      {fresh && <NewComparison onClose={() => setFresh(false)} onStarted={async (x) => { await reload(); setChosen(x); setFresh(false); }} />}
    </>
  );
}

function One({ id, onPicked }) {
  const toast = useToast();
  const { data: c, error, reload } = useApi(`/api/compare/${id}`);
  const run = useApi(c?.runId ? `/api/runs/${c.runId}` : null);
  const [sel, setSel] = useState(''); const [ask, setAsk] = useState(false); const [busy, setBusy] = useState(false); const [read, setRead] = useState('');
  const writing = c?.status === 'running';
  useEffect(() => { if (!writing) return undefined; const t = setInterval(() => reload().then((x) => { if (x?.status === 'ready') onPicked(); }), 4000); return () => clearInterval(t); }, [writing, reload]); // eslint-disable-line react-hooks/exhaustive-deps
  if (error && !c) return <ErrorState error={error} onRetry={reload} title="Could not load this comparison" />;
  if (!c) return <Skeleton rows={2} height={160} />;
  if (writing) {
    const ended = c.scripts.filter((x) => x.ok != null).length;
    const stop = async () => { setBusy(true); try { await api.post(`/api/compare/${id}/stop`); await reload(); onPicked(); } catch (e) { toast(e.message, 'error'); } setBusy(false); };
    return <Note tone="info" title={`The scripts are being written: ${ended} of ${c.scripts.length} ready`} action={<Button busy={busy} onClick={stop}>Stop</Button>}>This can take a few minutes. You can leave this page. If you stop, what was already written stays, and may already have cost money.</Note>;
  }
  if (!c.scripts.some((x) => x.ok)) return <Empty title="No script was finished" text="The writers stopped or failed. Check your accounts under Connections, then start a new comparison." />;
  const mine = c.pick || sel; const letter = (l) => `Script ${l}`;
  const brief = goalTitle(run.data?.title || run.data?.goal || '');
  const pick = async () => {
    setBusy(true);
    try { await api.post(`/api/compare/${id}/pick`, { label: sel }); await reload(); onPicked(); setAsk(false); toast(`You picked script ${sel}.`); } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };
  const open = c.scripts.find((x) => x.label === read);
  return (
    <>
      <div className={s.brief}><div><span>Brief</span><b>{brief || (run.error ? 'This project was deleted' : c.runId)}</b></div><span>{c.scripts.length} scripts, cost limit {usd(LIMIT)}</span></div>
      <div className={s.scripts} data-n={c.scripts.length} role="group" aria-label="Scripts">
        {c.scripts.map((x) => {
          const w = c.writers?.[x.label]; const on = mine === x.label; const [first, ...rest] = x.beats || [];
          return (
            <section key={x.label} className={`${s.script} ${on ? s.picked : ''}`} aria-label={letter(x.label)}>
              <header><h3>{letter(x.label)}</h3>{w ? <span title={w.model}>{w.name}</span> : <Status tone="off">Model hidden</Status>}</header>
              {!x.ok ? <p className={s.grey}>This one did not finish.</p> : <>
                <p className={s.meta}>{x.words} words, about {x.seconds} s{w ? `. ${cost(w)}, written in ${took(w.ms)}` : ''}</p>
                <div className={s.words}><p className={s.first}>{first?.say}</p><p className={s.grey}>{rest.map((b) => b.say).join(' ')}</p></div>
                <button type="button" className={s.textButton} onClick={() => setRead(x.label)} aria-label={`Read all of script ${x.label}`}>Read all</button>
              </>}
              {c.pick ? (on ? <Status tone="ok" className={s.yours}>Your pick</Status> : <span className={s.yours} />)
                : <Button wide kind={on ? 'primary' : 'default'} disabled={!x.ok} aria-pressed={on} onClick={() => setSel(on ? '' : x.label)}>{on ? 'Your pick' : 'Pick this one'}</Button>}
            </section>
          );
        })}
      </div>
      {!c.pick && <div className={s.reveal}><span>Names and prices appear after you pick.</span><Button kind="primary" disabled={!sel} onClick={() => setAsk(true)}>Show which model wrote each</Button></div>}
      {ask && <Confirm title={`Pick script ${sel}?`} text="This shows who wrote each script. Your pick can’t be changed after that." confirmLabel={`Pick script ${sel}`} cancelLabel="Keep reading" busy={busy} onConfirm={pick} onClose={() => setAsk(false)} />}
      {open && (
        <Drawer title={letter(open.label)} sub={`${open.words} words, about ${open.seconds} s`} onClose={() => setRead('')} footer={!c.pick && <Button kind="primary" onClick={() => { setSel(open.label); setRead(''); }}>Pick this one</Button>}>
          <ol className={s.beats}>{open.beats.map((b, i) => <li key={i}><p>{b.say}</p>{b.show && <small>On screen: {b.show}</small>}</li>)}</ol>
          {open.full && <details className={s.full}><summary>Full script and notes</summary><pre>{open.full}</pre></details>}
        </Drawer>
      )}
    </>
  );
}

/** Shows who writes, who pays and what it can cost. Nothing is sent before Start. */
function NewComparison({ onClose, onStarted }) {
  const { data: runs, error, reload } = useApi('/api/runs?short=1'); const { connections } = useStudio();
  const good = (runs || []).filter((r) => r.done.includes('script'));
  const [chosen, setChosen] = useState(''); const [busy, setBusy] = useState(false); const [bad, setBad] = useState('');
  const id = chosen || good[0]?.id;
  const { data: q, error: noPrice, reload: price } = useApi(id ? `/api/compare/quote?run=${encodeURIComponent(id)}` : null);
  // Prices and accounts change: look again each time this opens, and when an account is connected.
  useEffect(() => { price(); }, [price, connections.list]);
  const start = async () => {
    setBusy(true); setBad('');
    try { onStarted((await api.post('/api/compare', { runId: id, most: q.most })).id); } catch (e) { setBad(e.message); setBusy(false); price(); }
  };
  const inn = q?.writers.filter((w) => w.ready) || []; const out = q?.writers.filter((w) => !w.ready) || [];
  const each = (w) => (w.most ? `about ${usd(w.likely)}, at most ${usd(w.most)}` : 'In your plan');
  return (
    <Dialog width={560} title="New comparison" sub="Several models write the script of one project again. You read them without names." onClose={onClose}
      footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" busy={busy} disabled={!q || !!q.blocked || !!noPrice} onClick={start}>{q?.most ? `Start for up to ${usd(q.most)}` : 'Start'}</Button></>}>
      {error && !runs ? <ErrorState error={error} onRetry={reload} /> : !runs ? <Skeleton lines={4} /> : !good.length ? <Empty title="No finished script yet" text="A comparison needs a project whose script step is done." />
        : (
          <div className={s.stack}>
            <Field label="Project"><Select value={id} onChange={(v) => { setChosen(v); setBad(''); }} wide options={good.map((r) => ({ value: r.id, label: goalTitle(r.title || r.goal) || r.id }))} /></Field>
            {noPrice && !q ? <ErrorState error={noPrice} onRetry={price} title="Could not work out the price" /> : !q ? <Skeleton lines={5} /> : (
              <>
                <div><b>These models write</b><ul className={s.writers}>
                  {inn.map((w) => <li key={w.name}><span>{w.name}<small>{w.pays}</small></span><span>{each(w)}</span></li>)}
                  {!inn.length && <li><span>None yet</span></li>}
                  <li><b>Together</b><b>{q.most ? `about ${usd(q.likely)}, at most ${usd(q.most)}` : 'Nothing extra'}</b></li>
                  <li><span>Limit for one comparison</span><span>{usd(q.limitUsd)}</span></li>
                </ul></div>
                {out.length > 0 && <div><b>Left out</b><ul className={s.writers}>{out.map((w) => <li key={w.name}><span>{w.name}</span><span>{w.reason}</span></li>)}</ul><Link className={s.leftLink} href="/ai-models" onClick={onClose}>Connect an account</Link></div>}
                {(bad || q.blocked) && <Note tone="turn" title="It can’t start yet">{bad || q.blocked}</Note>}
              </>
            )}
          </div>
        )}
    </Dialog>
  );
}
