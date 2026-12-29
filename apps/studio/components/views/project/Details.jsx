'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { FolderOpen, RotateCcw } from 'lucide-react';
import { qs } from '@/lib/api';
import { COST_TIP, apiValue, paidText, valueText } from '@/lib/cost';
import { PROJECT_STEPS } from '@/lib/project';
import { usePlan } from '@/lib/plan';
import { onStream } from '@/lib/stream';
import { Button, Checkbox, Drawer, Empty, ErrorState, ModelTag, Page, Select, Skeleton, Status, Table, Tabs, Textarea, splitRef, useApi } from '@/components/kit';
import { openFile } from '@/components/FileViewer';
import { useProjectActions } from '@/components/ProjectShell';
import { ShareDialog } from './Dialogs';
import { StopButton, working } from './Banners';
import TurnCard, { useCard } from './Card';
import { Rich } from './StepChat';
import { BY, call, cap, eta, minutes, plural, size, useNow, useStepCtx, when } from './use';
import s from './Details.module.css';

const STEP = Object.fromEntries(PROJECT_STEPS);
const STATE = { done: ['ok', 'Done'], running: ['work', 'Working'], needs_input: ['turn', 'Asks you'], waiting_approval: ['turn', 'Waits for your approval'], pending: ['off', 'Later'], blocked: ['off', 'Later'], failed: ['bad', 'Stopped'], rejected: ['bad', 'Stopped'], cancelled: ['off', 'Stopped by you'], skipped: ['off', 'Not needed'] };
const RUN = { done: ['ok', 'Done'], running: ['work', 'Working'], needs_you: ['turn', 'Waits for you'], failed: ['bad', 'Stopped'], cancelled: ['off', 'Stopped by you'], interrupted: ['off', 'Stopped when the Studio closed'] };
const stateOf = (x) => (x.stale ? ['turn', 'Out of date'] : x.skipped ? ['off', 'Not needed'] : STATE[x.status] || ['off', x.status]);
const lasted = (a, b) => { if (!a) return ''; const m = Math.round(((b ? Date.parse(b) : Date.now()) - Date.parse(a)) / 60000); return m < 1 ? 'less than a minute' : m < 60 ? plural(m, 'minute') : `${Math.floor(m / 60)} h ${m % 60} min`; };

export default function Details() {
  const { data, run, base, act, busy} = useStepCtx(); const q = useSearchParams().get('stage');
  const [tab, setTab] = useState('steps'); const [open, setOpen] = useState(q); const live = working(run); const t = useNow(live); const plan = usePlan();
  const card = useCard(); const [share, setShare] = useState(false); useProjectActions({ share: run ? () => setShare(true) : null });
  useEffect(() => { if (q) setOpen(q); }, [q]);
  if (!run) return <Page><Empty title="Nothing has run yet" text="The steps, their cost and their log show here once the project starts." /></Page>;
  const raw = new Map(run.stages.map((x) => [x.id, x])); const at = data.stages.find((x) => x.id === open);
  // A step that asks is not a stopped project, whatever the engine calls the run.
  const asks = !live && data.stages.some((x) => ['needs_input', 'waiting_approval'].includes(x.status));
  const [tone, word] = (asks && RUN.needs_you) || RUN[run.status] || ['off', run.status];
  const model = (x) => { const m = x.model; if (!m) return null; if (m.kind === 'tool') return <span className={s.dim}>Script, no AI</span>; const used = m.usedName || m.askedName; return <span className={s.model}><ModelTag name={used} connection={m.connection || splitRef(m.asked).connection} />{m.backupUsed && <Status tone="turn" title={m.backupWhy || undefined}>Backup</Status>}{m.paid && <span className={s.tag}>Paid per use</span>}</span>; };
  return (
    <Page>
      <header className={s.head}>
        <div><div className={s.title}><h2>Details</h2><Status tone={tone}>{word}</Status></div>
          <p>{[data.stages.length && `${data.stages.filter((x) => x.status === 'done').length} of ${data.stages.length} steps done`, run.startedAt && `started ${when(run.startedAt)}`, run.startedAt && (live || !run.finishedAt || new Date(run.finishedAt) - new Date(run.startedAt) < DAY / 2 ? (live || run.finishedAt) && `${live ? 'going for' : 'took'} ${lasted(run.startedAt, run.finishedAt)}` : `last worked on ${when(run.finishedAt)}`), run.trigger && !['manual', 'chat'].includes(run.trigger) && 'started by an automation'].filter(Boolean).join(', ')}</p>
          <p title={COST_TIP}>{valueText(run)}. {paidText(run, plan)}.{data.progress?.minutesLeft && live ? ` ${cap(minutes(data.progress.minutesLeft))} left.` : ''}</p></div>
        <div className={s.buttons}><StopButton /><Folder /></div>
      </header>
      {card.item && <div className={s.card}><TurnCard card={card} /></div>}
      <div className={s.tabs}><Tabs label="Details" value={tab} onChange={setTab} items={[{ value: 'steps', label: 'Steps' }, { value: 'log', label: 'Log' }, { value: 'cost', label: 'Cost' }, { value: 'files', label: 'Files' }, { value: 'brief', label: 'Full brief' }]} /></div>
      {tab === 'steps' && <Table label="Steps" onRow={(x) => setOpen(x.id)} rows={data.stages.map((x) => ({ ...x, key: x.id }))} columns={[
        { key: 'name', label: 'Step', render: (x) => <span className={s.step}><b>{cap(x.name)}</b><span>{STEP[x.step]}{x.agent?.name && x.model?.kind !== 'tool' ? `, ${x.agent.name}` : ''}</span></span> },
        { key: 'state', label: 'State', render: (x) => { const [a, b] = stateOf(x); const r = data.running.find((y) => y.stageId === x.id); return <span className={s.state}><Status tone={a}>{b}</Status>{r && <small>{eta(r, t).text}</small>}{x.items?.length > 0 && <small>{x.items.filter((i) => i.status === 'done').length} of {x.items.length} parts</small>}{x.reused && <small>Kept from before</small>}</span>; } },
        { key: 'model', label: 'Model', render: model },
        { key: 'time', label: 'Time', render: (x) => <span className={s.num}>{x.minutes != null ? (x.minutes < 1 ? 'under 1 min' : `${Math.round(x.minutes)} min`) : ''}</span> },
        ...(data.stages.some((x) => x.version) ? [{ key: 'version', label: 'Version', render: (x) => <span className={s.num}>{x.version || ''}</span> }] : [])]} />}
      {tab === 'log' && <Log run={run} stages={data.stages} live={live} />}
      {tab === 'cost' && <Cost run={run} stages={data.stages} raw={raw} />}
      {tab === 'files' && <Files list={data.content.files || []} />}
      {tab === 'brief' && <div className={s.brief}><Rich text={data.content.goal || 'This project has no written brief.'} /></div>}
      {share && <ShareDialog run={run} onClose={() => setShare(false)} />}
      {at && <Stage key={at.id} x={at} raw={raw.get(at.id)} files={data.content.files?.find((f) => f.stageId === at.id)} model={model(at)} live={live} onClose={() => setOpen(null)} />}
    </Page>
  );
}

function Folder({ stage, small }) {
  const { run, toast } = useStepCtx(); const [busy, setBusy] = useState(false);
  return <Button size={small ? 'sm' : 'md'} icon={FolderOpen} busy={busy} onClick={async () => { setBusy(true); try { await call('POST', `/api/runs/${encodeURIComponent(run.id)}/reveal`, stage ? { stage } : {}); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); } }}>Open folder</Button>;
}

const KIND = { error: 'Problem', result: 'Result', gate: 'You', tool: 'Tool', toolresult: 'Answer', text: 'Agent', info: 'Studio', system: 'Studio' };
const toView = (el) => el?.scrollIntoView({ block: 'nearest' });
const DAY = 864e5;

/** The run's log, live. Shows the last lines first; earlier ones on request. */
function Log({ run, stages, live, only }) {
  const [log, setLog] = useState(null); const [error, setError] = useState(null); const [stage, setStage] = useState(only || ''); const [all, setAll] = useState(false); const [follow, setFollow] = useState(true); const [n, setN] = useState(200); const box = useRef(null);
  const load = useRef(null); load.current = () => { setError(null); return call('GET', `/api/runs/${encodeURIComponent(run.id)}/log`).then((l) => setLog((old) => { const seen = new Set(l.map((e) => e.seq)); return [...l, ...(old || []).filter((e) => !seen.has(e.seq))].sort((a, b) => a.seq - b.seq); }), setError); };
  useEffect(() => {
    load.current();
    const offs = [onStream('log', ({ runId, entry }) => { if (runId === run.id) setLog((l) => (!l || l.some((e) => e.seq === entry.seq) ? l : [...l, entry])); }), onStream('reconnect', () => load.current())];
    return () => offs.forEach((off) => off());
  }, [run.id]);
  const shown = useMemo(() => (log || []).filter((e) => (!stage || e.stage === stage) && (all || e.kind !== 'toolresult')), [log, stage, all]);
  useEffect(() => { if (follow && box.current) box.current.scrollTop = box.current.scrollHeight; }, [shown, follow]);
  const name = Object.fromEntries(stages.map((x) => [x.id, x.name]));
  return (
    <section>
      <div className={s.logTools}>{!only && <Select size="sm" label="Step" value={stage} onChange={setStage} options={[{ value: '', label: 'Every step' }, ...stages.map((x) => ({ value: x.id, label: cap(x.name) }))]} />}<span /><Checkbox checked={all} onChange={setAll} label="Tool answers" /><Checkbox checked={follow} onChange={setFollow} label="Follow" /></div>
      {error && !log ? <ErrorState error={error} onRetry={() => load.current()} /> : !log ? <Skeleton lines={6} /> : (
        <div className={s.log} ref={box} tabIndex={0} role="log" aria-live="off" aria-label="Log">
          {shown.length > n && <Button size="sm" onClick={() => { setFollow(false); setN(n + 500); }}>Show {Math.min(500, shown.length - n)} earlier lines</Button>}
          {shown.slice(-n).map((e) => <div key={e.seq} className={`${s.entry} ${e.kind === 'error' ? s.bad : ''} ${e.kind === 'tool' || e.kind === 'toolresult' ? s.soft : ''}`}><time>{new Date(e.t).toLocaleTimeString(undefined, { hour12: false })}</time>{!only && !stage && <b>{cap(name[e.stage] || e.stage || 'Project')}</b>}<i>{KIND[e.kind] || e.kind}</i><span>{e.text}</span></div>)}
          {!shown.length && <p className={s.dim}>{live ? 'Waiting for the first line.' : 'Nothing was logged here.'}</p>}
        </div>)}
    </section>
  );
}

const k = (n) => (n ? (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n)) : '');
function Cost({ run, stages, raw }) {
  const plan = usePlan(); const rows = stages.filter((x) => { const r = raw.get(x.id); return r && (r.startedAt || r.costUsd || r.costPrev); }).map((x) => ({ ...x, key: x.id, r: raw.get(x.id) }));
  const again = run.stages.reduce((a, x) => a + (x.costPrev || 0), 0); const scripts = run.stages.filter((x) => x.kind === 'tool').length; const num = (f) => (x) => <span className={s.num}>{f(x)}</span>;
  if (!rows.length) return <Empty title="Nothing was used yet" />;
  return (
    <section>
      <p className={s.sum}><b>{valueText(run)}</b>{again > 0 ? `, ${apiValue(again).replace('API value ', '')} of it for work that was made again` : ''}. <b>{paidText(run, plan)}</b>. {scripts > 0 && `${plural(scripts, 'step')} ran as a script, without AI.`}</p>
      <Table label="Cost of each step" rows={rows} columns={[
        { key: 'name', label: 'Step', render: (x) => <b className={s.strong}>{cap(x.name)}{x.r.items?.length ? ` (${x.r.items.length})` : ''}</b> },
        { key: 'as', label: 'Runs as', render: (x) => (x.r.kind === 'tool' && !x.r.toolFallback ? 'Script' : x.r.kind === 'fanout' ? 'Several agents' : x.r.toolFallback ? 'Agent, instead of the script' : 'Agent') },
        { key: 'model', label: 'Model', render: (x) => (x.model?.kind === 'tool' ? '' : x.model?.usedName || '') },
        { key: 'min', label: 'Minutes', render: num((x) => (x.minutes != null ? x.minutes.toFixed(1) : '')) }, { key: 'turns', label: 'Turns', render: num((x) => x.r.usage?.turns || '') },
        { key: 'cache', label: 'Cache read', render: num((x) => k(x.r.usage?.cacheRead)) }, { key: 'out', label: 'Output', render: num((x) => k(x.r.usage?.output)) },
        { key: 'value', label: 'API value', render: num((x) => (x.r.valueUnknown && !x.r.costUsd ? 'Not reported' : `$${(x.r.costUsd || 0).toFixed(2)}`)) }, { key: 'again', label: 'Made again', render: num((x) => (x.r.costPrev ? `$${x.r.costPrev.toFixed(2)}` : '')) },
        { key: 'paid', label: 'Paid', render: num((x) => paidText(x.r).replace('Paid: ', '').replace(/ \(.*/, '')) }]} />
      <p className={s.tip}>{COST_TIP}</p>
    </section>
  );
}

function FileRow({ f, sub }) {
  return <li><button type="button" onClick={() => openFile({ url: f.url, name: f.path, sub })}>{f.path}</button>{f.output && <span className={s.tag}>Result</span>}{/(^|\/)prompt\.md$/.test(f.path) && <span className={s.tag}>What the agent was told</span>}<span className={s.dim}>{size(f.size)}</span></li>;
}
function Files({ list }) {
  if (!list.length) return <Empty title="No files yet" text="Every step writes its files into its own folder." />;
  return <div className={s.folders}>{list.map((x) => <details key={x.stageId} open={list.length < 4}><summary><b>{cap(x.name)}</b><span>{x.folder}, {plural(x.files.length, 'file')}{x.files.length === 200 ? ' or more' : ''}</span></summary><div className={s.inFolder}><Folder small stage={x.stageId} /><ul className={s.files}>{x.files.map((f) => <FileRow key={f.path} f={f} sub={cap(x.name)} />)}</ul></div></details>)}</div>;
}

/** One step in full: what it did, every part, version and file, and its own log. */
function Stage({ x, raw, files, model, live, onClose }) {
  const { base, act, busy, change, run, data, openCompare } = useStepCtx();
  const [item, setItem] = useState(''); const [from, setFrom] = useState(null); const [note, setNote] = useState(''); const [log, setLog] = useState(false);
  const v = useApi(`${base}/steps/details/versions?${qs({ stage: x.id, item })}`); useEffect(() => { v.reload(); }, [run.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const [tone, word] = stateOf(x); const again = !live && !['running', 'pending', 'blocked', 'waiting_approval', 'needs_input'].includes(x.status) && !x.skipped;
  const agent = raw?.kind !== 'tool' || raw?.toolFallback; const canBranch = agent && (item || raw?.kind !== 'fanout'); const list = v.data?.list || [];
  const rerun = (it) => change({ title: `Run ${it || x.name} again?`, note: agent ? { label: 'Anything to do differently?', placeholder: 'You can leave this empty' } : undefined, impact: { action: 'stage', stage: x.id }, always: true, confirmLabel: 'Run it again', send: ({ note: words }) => call('POST', `${base}/retry`, { stage: x.id, note: words || undefined, item: it || undefined }), done: 'It runs again' });
  const move = (way) => act(way, () => call('POST', `${base}/steps/${x.step}/${way}`, { stage: x.id, item: item || undefined }), way === 'undo' ? 'Went back one version' : 'Went forward one version');
  const use = (n) => change({ title: `Use version ${n}?`, impact: { action: 'version', stage: x.id }, hand: true, confirmLabel: `Use version ${n}`, send: () => call('POST', `${base}/restore`, { stage: x.id, version: n, item: item || undefined }), done: `Version ${n} is in use` });
  const branch = async () => { if (await act('branch', () => call('POST', `${base}/branch`, { stage: x.id, version: from, note, item: item || undefined }), `Trying another direction from version ${from}`)) { setFrom(null); setNote(''); } };
  const keys = v.data?.items?.length ? v.data.items.map((i) => i.item) : Object.keys(raw?.vers?.items || {});
  return (
    <Drawer width={720} title={cap(x.name)} sub={<Status tone={tone}>{word}</Status>} onClose={onClose} footerStart={<Folder stage={x.id} />} footer={again && <Button icon={RotateCcw} kind="primary" onClick={() => rerun()}>Run again from here</Button>}>
      <div className={s.stage}>
        <dl className={s.facts}>
          <div><dt>Agent</dt><dd>{x.model?.kind === 'tool' ? 'A script on this computer' : <a href={`/agents/${encodeURIComponent(x.agent?.id || '')}`}>{x.agent?.name}</a>}</dd></div>
          {x.model?.kind !== 'tool' && <div><dt>Model used</dt><dd>{x.model?.usedName ? model : 'Not used yet'}</dd></div>}
          {x.model?.kind !== 'tool' && x.model?.askedName && <div><dt>Model asked for</dt><dd><ModelTag name={x.model.askedName} connection={splitRef(x.model.asked).connection} /></dd></div>}
          {x.model?.backupUsed && <div><dt>Why the backup</dt><dd>{x.model.backupWhy || 'The first choice was not available.'}</dd></div>}
          {x.startedAt && <div><dt>Started</dt><dd>{when(x.startedAt)}{x.finishedAt ? `, took ${lasted(x.startedAt, x.finishedAt)}` : ''}</dd></div>}
          {x.usualMinutes && <div><dt>Usually takes</dt><dd>{minutes(x.usualMinutes)}</dd></div>}
          {(x.costUsd > 0 || raw?.paidUsd > 0) && <div><dt>Cost</dt><dd title={COST_TIP}>{valueText(raw)}. {paidText(raw)}</dd></div>}
          {x.stale && <div><dt>Out of date</dt><dd>Made from an earlier version of {(x.stale.why || []).map((w) => String(w).split('.')[0]).join(', ')}</dd></div>}
        </dl>
        {x.error && x.status !== 'needs_input' && <p className={s.error} role="alert">{data.failed?.find((f) => f.stageId === x.id)?.why || 'This step stopped.'}</p>}
        {x.short && <section><h3>What it did</h3><p>{x.short}</p></section>}
        {x.items?.length > 0 && <section><h3>Its parts</h3><ul className={s.items}>{x.items.map((i) => { const [a, b] = STATE[i.status] || ['off', i.status]; return <li key={i.id}><b>{i.id}</b><span>{i.summary}</span><Status tone={a}>{b}</Status>{!live && ['done', 'failed', 'cancelled'].includes(i.status) && <Button size="sm" onClick={() => rerun(i.id)}>Run again</Button>}</li>; })}</ul></section>}
        <section>
          <div className={s.vHead}><h3>Versions</h3>{keys.length > 0 && <Select size="sm" label="Which part" value={item} onChange={(y) => { setItem(y); setFrom(null); }} options={[{ value: '', label: 'The whole step' }, ...keys.map((y) => ({ value: y, label: y }))]} />}<span />{v.data?.canUndo && !live && <Button size="sm" busy={busy === 'undo'} onClick={() => move('undo')}>Undo</Button>}{v.data?.canRedo && !live && <Button size="sm" busy={busy === 'redo'} onClick={() => move('redo')}>Redo</Button>}{list.length > 1 && <Button size="sm" onClick={() => openCompare(x.id)}>Compare</Button>}</div>
          {!v.data ? (v.error ? <ErrorState error={v.error} onRetry={v.reload} /> : <Skeleton lines={2} />) : !list.length ? <p className={s.dim}>{v.data.note || 'No versions yet.'}</p> : (
            <ul className={s.versions}>{list.map((y) => <li key={y.v} className={y.current ? s.used : ''}><b>{y.v}</b><span><span>{y.summary || 'No summary'}</span><small>{[cap(BY[y.by] || y.by || ''), when(y.at), y.costUsd ? apiValue(y.costUsd) : ''].filter(Boolean).join(', ')}</small></span>{y.current ? <Status tone="ok">In use</Status> : !live && <Button size="sm" onClick={() => use(y.v)}>Use this</Button>}{canBranch && y.canBranch && !live && <Button size="sm" aria-expanded={from === y.v} onClick={() => setFrom(from === y.v ? null : y.v)}>Another direction</Button>}</li>)}</ul>)}
          {from && <div className={s.branch} ref={toView}><Textarea label="Another direction" rows={2} grow autoFocus value={note} onChange={setNote} placeholder={`Starting from version ${from}, what should be different?`} /><Button kind="primary" busy={busy === 'branch'} disabled={!note.trim()} onClick={branch}>Try it</Button></div>}
        </section>
        <details className={s.command} open={!!x.error && x.status !== 'needs_input'}><summary>Technical details</summary><div className={s.stage}>
        {x.error && x.status !== 'needs_input' && <pre>{x.error}</pre>}
        {x.summary && <section><h3>The agent's own notes</h3><Rich text={x.summary} /></section>}
        {files?.files.length > 0 && <section><h3>Files</h3><ul className={s.files}>{files.files.slice(0, 40).map((f) => <FileRow key={f.path} f={f} sub={cap(x.name)} />)}</ul>{files.files.length > 40 && <p className={s.dim}>{files.files.length - 40} more in the Files tab</p>}</section>}
        <section><Button size="sm" aria-expanded={log} onClick={() => setLog(!log)}>{log ? 'Hide the log' : 'Show the log of this step'}</Button>{log && <div className={s.gap}><Log run={run} stages={data.stages} live={live} only={x.id} /></div>}</section>
        {raw?.command && <section><h3>The command that ran</h3><pre>{raw.command}</pre></section>}
        </div></details>
      </div>
    </Drawer>
  );
}
