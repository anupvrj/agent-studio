'use client';
import React, { useId, useMemo, useState } from 'react';
import Link from 'next/link';
import { Cron } from 'croner';
import { Field, Input, Note, Radio, Select, Skeleton, Textarea } from '@/components/kit';
import { count } from '@/lib/ago';
import { fixHref, lines, readTime, timeWords, WEEK, WHEN, writeTime } from '@/lib/automation';
import s from './Editor.module.css';

const KIND = { any: 'Any file', video: 'Videos', audio: 'Sound files', image: 'Pictures', document: 'Documents' };
const START = { time: { type: 'time', cron: '0 9 * * *' }, gmail: { type: 'gmail', label: '' }, sheet: { type: 'sheet', sheet: '', tab: '' }, folder: { type: 'folder', folder: '', kind: 'any' } };
const nextTimes = (cron) => { try { const c = new Cron(cron, { paused: true }); const l = c.nextRuns(3); c.stop(); return l; } catch { return null; } };

/** What starts the automation, and what each run is about. */
export default function TriggerPanel({ form, set, err, options, said }) {
  const t = form.trigger; const e = (f) => (err?.field === f ? err.text : null); const change = (patch) => set({ trigger: { ...t, ...patch } });
  const [was, setWas] = useState({}); // what was filled in for the other kinds, while the page is open
  const pick = (type) => { if (type === t.type) return; setWas({ ...was, [t.type]: t }); set({ trigger: was[type] || START[type] }); };
  if (!options) return <Skeleton lines={6} />;
  const off = options.triggers.find((x) => x.type === t.type)?.problem; const time = t.type === 'time'; const first = form.steps[0]?.type;
  return (
    <div className={s.fields}>
      <Field label="What starts it" error={e('type')}><Select width="100%" value={t.type} placeholder="Choose one" onChange={pick} options={options.triggers.map((x) => ({ value: x.type, label: x.name, hint: x.problem ? `${x.text} ${x.problem.text}` : x.text }))} /></Field>
      {off && off.text !== said && <Note tone="turn" title={off.text}><Link href={fixHref(off)}>{off.fix?.label || 'Open Apps'}</Link>. You can save this first; it can be turned on when that is done.</Note>}
      {time && <When cron={t.cron} error={e('cron')} onChange={(cron) => change({ cron })} />}
      {t.type === 'gmail' && <Label t={t} labels={options.labels} error={e('label')} onChange={(label) => change({ label })} />}
      {t.type === 'sheet' && <>
        <Field label="Address of the Google Sheet" hint="Open the sheet and copy the address of the page." error={e('sheet')}><Input value={t.sheet} onChange={(sheet) => change({ sheet })} placeholder="https://docs.google.com/spreadsheets/…" spellCheck={false} /></Field>
        <Field label="Tab in the sheet" hint="The first row must hold the names of the columns." error={e('tab')}><Input value={t.tab} onChange={(tab) => change({ tab })} placeholder="Ideas" /></Field></>}
      {t.type === 'folder' && <>
        <Field label="Folder to watch" hint="The full path. In Finder: right click the folder, hold Option, then choose Copy as Pathname." error={e('folder')}><Input value={t.folder} onChange={(folder) => change({ folder })} placeholder="/Users/you/Movies/To edit" spellCheck={false} /></Field>
        <Field label="Which files"><Select width="100%" value={t.kind || 'any'} onChange={(kind) => change({ kind })} options={(options.kinds || Object.keys(KIND)).map((k) => ({ value: k, label: KIND[k] || k }))} /></Field></>}
      {t.type && <Goal form={form} set={set} error={e('goal')} time={time} needed={first === 'workflow'} />}
      {t.type && <Field label="Runs a day at most" hint={time ? 'Leave it empty to allow every time you chose.' : 'More items than this wait until the next day.'} error={e('maxPerDay')}><Input type="number" min={1} max={options.maxPerDay?.max || 200} value={form.maxPerDay} onChange={(v) => set({ maxPerDay: v })} placeholder={time ? '' : String(options.maxPerDay?.default || 10)} className={s.short} /></Field>}
      <p className={s.quiet}>It starts only while the Studio is open and this computer is awake, in the time of this computer. Missed times are not made up for.</p>
    </div>
  );
}

function Label({ t, labels, error, onChange }) {
  const id = useId();
  return <Field label="Gmail label" hint={labels?.length ? 'An email that gets this label starts a run.' : 'The name of the label as it is in Gmail. An email that gets it starts a run.'} error={error}><Input value={t.label} onChange={onChange} placeholder="Briefs" list={labels?.length ? id : undefined} />{labels?.length > 0 && <datalist id={id}>{labels.map((l) => <option key={l} value={l} />)}</datalist>}</Field>;
}

function When({ cron, error, onChange }) {
  const read = useMemo(() => readTime(cron), [cron]); const [own, setOwn] = useState(read.kind === 'own'); const w = own ? { ...read, kind: 'own' } : read;
  const next = nextTimes(cron); const put = (patch) => onChange(writeTime({ ...w, ...patch }, cron));
  const kind = (k) => { setOwn(k === 'own'); if (k !== 'own') put({ kind: k }); };
  const day = (d) => { const days = w.days.includes(d) ? w.days.filter((x) => x !== d) : [...w.days, d]; if (days.length) put({ days }); };
  return (
    <>
      <Field label="When" error={error}><Select width="100%" value={w.kind} onChange={kind} options={WHEN} /></Field>
      {w.kind === 'days' && <div className={s.days} role="group" aria-label="Days">{WEEK.map(([d, name]) => <button key={d} type="button" aria-pressed={w.days.includes(d)} onClick={() => day(d)}>{name}</button>)}</div>}
      {['day', 'weekday', 'days', 'month'].includes(w.kind) && (
        <div className={s.two}>
          {w.kind === 'month' && <Field label="Day of the month"><Select value={w.date} width="100%" onChange={(date) => put({ date })} options={Array.from({ length: 31 }, (_, i) => ({ value: i + 1, label: String(i + 1) }))} /></Field>}
          <Field label="Time"><Input type="time" value={w.time} onChange={(time) => time && put({ time })} /></Field>
        </div>)}
      {w.kind === 'month' && w.date > 28 && <p className={s.quiet}>Months without a day {w.date} are skipped.</p>}
      {w.kind === 'own' && <Field label="Pattern" hint="Minute, hour, day, month, day of the week. For example 0 10 * * 1-5"><Input value={cron} onChange={onChange} spellCheck={false} /></Field>}
      <p className={s.quiet} aria-live="polite">{next?.length ? `Next: ${next.map((d) => timeWords(d)).join('; ')}` : 'This time never comes. Choose another one.'}</p>
    </>
  );
}

function Goal({ form, set, error, time, needed }) {
  const n = lines(form.queue).length;
  if (!time) return <Field label="What should come out of it" hint="Optional. Every run gets this, and what started it." error={error}><Textarea grow rows={2} value={form.goal} onChange={(goal) => set({ goal })} placeholder="A 30 second reel for our channel" /></Field>;
  return (
    <>
      <div className={s.group}><b>What each run is about</b><Radio label="What each run is about" value={form.list ? 'list' : 'same'} onChange={(v) => set({ list: v === 'list' })} options={[{ value: 'same', label: 'The same every time' }, { value: 'list', label: 'A list, one line for each run' }]} /></div>
      {form.list && <Field label="The list" hint={n ? `${count(n, 'run')} left. The top line is next, and leaves the list when its run starts.` : 'One topic on each line. The top line is used first.'} error={error}><Textarea grow rows={4} value={form.queue} onChange={(queue) => set({ queue })} placeholder={'Why cats purr\nHow bees dance'} /></Field>}
      <Field label={form.list ? 'When the list is empty' : 'The goal'} hint={form.list ? (needed ? 'Used when no line is left. If this is empty too, the run does not start.' : 'Optional. Used when no line is left.') : needed ? null : 'Optional when each step has its own instructions.'} error={form.list ? null : error}>
        <Textarea grow rows={2} value={form.goal} onChange={(goal) => set({ goal })} placeholder={form.list ? '' : 'Five ideas for short videos this week'} /></Field>
    </>
  );
}
