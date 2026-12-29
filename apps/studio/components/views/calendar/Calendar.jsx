'use client';
import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, Drawer, ErrorState, IconButton, Note, Page, PageHead, Skeleton } from '@/components/kit';
import { useWorkspace } from '@/components/Shell';
import { qs } from '@/lib/api';
import { useLiveApi, useQuery } from '@/lib/live';
import { Mark } from '../zernio/Channel';
import { WEEKS, dayKey, daysFrom, monday, spread } from './days';
import s from './Calendar.module.css';

const SHOW = 3; const NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const day = (d, o) => d.toLocaleDateString('en-GB', o); const time = (at) => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const KIND = { post: 'Post', automation: 'Automation', turn: 'Your turn' };
/** What stands under the title: "18:30, Instagram and LinkedIn". */
const under = (i) => {
  if (i.kind === 'turn') return i.text; const where = i.channels.map((c) => c.name).join(' and ');
  if (i.kind === 'post') return [i.status === 'failed' ? 'Not posted' : i.status === 'done' ? `Posted ${time(i.at)}` : time(i.at), where].filter(Boolean).join(', ');
  return i.many || (i.status === 'done' ? `Started ${time(i.at)}` : time(i.at));
};

export default function Calendar() { return <Suspense fallback={null}><Weeks /></Suspense>; }

/** Three weeks of one workspace: posts, automations, and what waits for the user (that stands on today). */
function Weeks() {
  const ws = useWorkspace(); const [q, set] = useQuery({ from: '' }); const [open, setOpen] = useState(null);
  const now = new Date(); const home = monday(now); const from = /^\d{4}-\d\d-\d\d$/.test(q.from) ? monday(new Date(`${q.from}T00:00`)) : home; const days = daysFrom(from, WEEKS * 7); const last = days.at(-1);
  const cal = useLiveApi(`/api/calendar?${qs({ from: dayKey(from), to: dayKey(last) })}`, ['run', 'approval']); const d = cal.data;
  const go = (n) => set({ from: dayKey(new Date(from.getFullYear(), from.getMonth(), from.getDate() + n * 7 * WEEKS)) });
  const by = spread(d?.items || [], d?.waiting || [], now); const span = `${day(from, { day: 'numeric', month: 'short' })} to ${day(last, { day: 'numeric', month: 'short' })}`; const none = d && !d.items.length && !d.waiting.length;
  return (
    <Page>
      <PageHead title="Calendar" sub={ws.many ? `Posts and automations of ${ws.name}` : 'Your posts and automations'} actions={<><Button onClick={() => set({ from: '' })} disabled={dayKey(from) === dayKey(home)}>Today</Button><span className={s.move}><IconButton icon={ChevronLeft} label="Three weeks earlier" onClick={() => go(-1)} /><b aria-live="polite">{span}</b><IconButton icon={ChevronRight} label="Three weeks later" onClick={() => go(1)} /></span></>} />
      {!d ? (cal.error ? <ErrorState title="The calendar did not load" error={cal.error} onRetry={cal.reload} /> : <Skeleton height={560} label="Loading the calendar" />) : (
        <div className={cal.stale ? s.stale : ''} aria-busy={cal.stale || undefined}>
          <ul className={s.legend} aria-hidden>{Object.entries(KIND).map(([k, w]) => <li key={k}><i className={s[k]} />{w}</li>)}</ul>
          {none && <div className={s.none}><Note title="Nothing is planned in these weeks">Schedule a finished reel from its Deliver page, or make an automation that starts by itself.</Note></div>}
          <div className={s.names} aria-hidden>{NAMES.map((n) => <span key={n}>{n}</span>)}</div>
          <ol className={s.grid}>{days.map((x) => {
            const key = dayKey(x); const l = by[key] || []; const today = key === dayKey(now);
            return (
              <li key={key} className={`${s.day} ${today ? s.today : ''} ${l.length ? '' : s.empty}`}>
                <span className={s.date}><span className={s.short} aria-hidden>{x.getDate()}</span>{x.getDate() === 1 && <span className={s.month} aria-hidden>{day(x, { month: 'short' })}</span>}<span className={s.full}>{day(x, { weekday: 'long', day: 'numeric', month: 'long' })}{today ? ', today' : ''}</span></span>
                {l.length > 0 && <ul>{l.slice(0, l.length > SHOW ? SHOW - 1 : SHOW).map((i) => <li key={i.id}><Item i={i} /></li>)}{l.length > SHOW && <li><button type="button" className={s.more} onClick={() => setOpen(x)}>{l.length - SHOW + 1} more</button></li>}</ul>}
              </li>);
          })}</ol>
        </div>)}
      {open && <Drawer title={day(open, { weekday: 'long', day: 'numeric', month: 'long' })} onClose={() => setOpen(null)} footer={<Button onClick={() => setOpen(null)}>Close</Button>}><ul className={s.list}>{(by[dayKey(open)] || []).map((i) => <li key={i.id}><Item i={i} wide /></li>)}</ul></Drawer>}
    </Page>
  );
}

function Item({ i, wide }) {
  const look = `${s.item} ${s[i.kind]} ${i.status === 'failed' ? s.failed : ''} ${i.status === 'done' ? s.past : ''} ${wide ? s.wide : ''}`;
  const body = <><span className="sr-only">{KIND[i.kind]}: </span><b>{i.title}</b><span className={s.under}>{wide && i.channels?.map((c) => <Mark key={c.platform} platform={c.platform} name={c.name} />)}{under(i)}</span></>;
  return i.href ? <Link href={i.href} className={look} title={`${i.title}. ${under(i)}`}>{body}</Link> : <span className={look} title="This project is in another workspace now">{body}</span>;
}
