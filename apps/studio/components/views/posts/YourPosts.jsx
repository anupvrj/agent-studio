'use client';
import React, { useEffect, useState } from 'react';
import { ChartNoAxesColumn, ExternalLink, LayoutGrid, List as ListIcon } from 'lucide-react';
import { Button, Drawer, Empty, ErrorState, Note, PageHead, Select, Skeleton } from '@/components/kit';
import { useLiveApi } from '@/lib/live';
import { qs } from '@/lib/api';
import { moment, took } from '@/lib/words';
import { useWorkspace } from '@/components/Shell';
import { Mark } from '../zernio/Channel';
import Lesson from './Lesson';
import Card from './Card';
import List from './List';
import Dates, { spell, valid } from './Dates';
import z from '../zernio/Zernio.module.css';
import s from './Lessons.module.css';

const PERIODS = [{ value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }, { value: '180', label: 'Last 180 days' }];
const LOOK = 'studio:posts-look'; const LOOKS = [['grid', 'Grid', LayoutGrid], ['list', 'List', ListIcon]]; const PAGE = 40; const n = (x) => (x == null ? '–' : x.toLocaleString('en-US'));
const made = (r) => <span className={r.madeIn === 'Studio' ? z.studio : z.before}>{r.madeIn}</span>;
const STATE = { ready: ['ready', 'Ready'], kept: ['ready', 'Kept'], no: ['wait', 'Not right'], waiting: ['wait', 'Waiting'] };

/** Every post on the user's channels, also the ones from before the Studio, and what each reel taught. Zernio is asked at most once an hour. */
export default function YourPosts({ q, set }) {
  const ws = useWorkspace();
  const own = valid(q.from, q.to); const [ask, setAsk] = useState(false); const days = PERIODS.some((p) => p.value === q.days) ? q.days : '180'; const [open, setOpen] = useState(null); const [shown, setShown] = useState(PAGE);
  const [look, setLook] = useState('grid'); useEffect(() => { if (localStorage.getItem(LOOK) === 'list') setLook('list'); }, []); const pick = (v) => { setLook(v); localStorage.setItem(LOOK, v); };
  const list = useLiveApi(`/api/lessons/posts?${qs({ ...(own ? { from: q.from, to: q.to } : { days }), channel: q.channel })}`, []); const d = list.data;
  const head = <PageHead title="Your posts" />;
  if (!d) return <>{head}{list.error ? <ErrorState title="Your posts did not load" error={list.error} onRetry={list.reload} /> : <Skeleton rows={7} />}</>;
  if (!d.connected) return <>{head}<Empty icon={ChartNoAxesColumn} title="See how your posts do" text="Connect Zernio, and every reel and post on your channels shows here with its numbers, also the older ones." action={<Button kind="primary" href="/apps?app=zernio">Connect Zernio</Button>} /></>;
  if (!d.channels.length) return <>{head}<Empty icon={ChartNoAxesColumn} title="No channel yet" text="Add a channel, and its posts show here." action={<Button kind="primary" href="/apps?app=zernio">Add a channel</Button>} /></>;
  const twice = (c) => d.channels.filter((x) => x.platform === c.platform).length > 1; const u = d.usual; const row = open && d.rows.find((r) => r.id === open);
  const channels = [...d.channels.map((c) => ({ value: c.id, label: twice(c) ? `${c.name} ${c.handle}` : c.name })), ...(d.channels.length > 1 ? [{ value: 'all', label: 'All channels' }] : [])];
  const count = d.sums.reels === d.sums.posts ? `${d.sums.reels} reel${d.sums.reels === 1 ? '' : 's'}` : `${d.sums.posts} posts`; const some = d.rows.some((r) => r.key);
  const tiles = [['Views', n(d.sums.views), count], ['Skipped in 3 seconds', u && some ? `${Math.round(u.skip)}%` : '–', 'Your usual reel'], ['Watched', u?.watch != null && some ? `${Math.round(u.watch / 1000)} s` : '–', 'Your usual reel'], ['Shares', n(d.sums.shares), count]];
  return (
    <>
      <PageHead title="Your posts" sub={`${ws.many ? `Only the channels of ${ws.name}. ` : ''}${d.from ? spell(d.from, d.to) : `Last ${d.days} days`}`} actions={<>{d.known > 0 && <Button onClick={() => set({ view: 'lessons' }, { push: true })}>{d.lessons === 1 ? '1 lesson in use' : `${d.lessons} lessons in use`}</Button>}<Select label="Channel" align="end" value={d.channel || 'all'} onChange={(channel) => set({ channel })} options={channels} /><Select label="Period" align="end" value={own ? 'own' : days} onChange={(v) => (v === 'ask' ? setAsk(true) : set({ days: v, from: '', to: '' }))} options={[...PERIODS, ...(own ? [{ value: 'own', label: spell(q.from, q.to) }] : []), { value: 'ask', label: 'Custom dates…' }]} /><span className={s.looks} role="group" aria-label="Show as">{LOOKS.map(([v, label, Icon]) => <button key={v} type="button" aria-pressed={look === v} aria-label={label} title={label} onClick={() => pick(v)}><Icon size={18} strokeWidth={1.75} aria-hidden /></button>)}</span></>} />
      {d.old && <div className={z.gapNote}><Note tone="turn" title="Zernio did not answer" action={<Button size="sm" onClick={list.reload}>Try again</Button>}>These are the numbers from {moment(d.at)}.</Note></div>}
      <div className={list.stale ? z.stale : ''} aria-busy={list.stale || undefined}>
        <dl className={z.tiles}>{tiles.map(([label, value, sub]) => <div key={label}><dt>{label}</dt><dd>{value}</dd><dd className={z.change}>{sub}</dd></div>)}</dl>
        {d.unlisted?.length > 0 && <div className={z.gapNote}><Note title="Older LinkedIn posts can not be listed">LinkedIn does not let other apps list the posts of a personal profile. Reels you post from the Studio show here, and their numbers follow. A company page shows all its posts.</Note></div>}
        {d.rows.length ? look === 'list' ? <List rows={d.rows} usual={u} channel={!d.channel && d.channels.length > 1} states={STATE} onOpen={setOpen} /> : <><ul className={s.grid}>{d.rows.slice(0, shown).map((r) => <Card key={r.id} r={r} state={STATE[r.lesson]} onOpen={() => setOpen(r.id)} />)}</ul>{d.rows.length > shown && <div className={s.more}><Button onClick={() => setShown(shown + PAGE)}>Show more</Button></div>}</> : <Empty icon={ChartNoAxesColumn} title={d.from ? `No posts in ${spell(d.from, d.to)}` : `No posts in the last ${d.days} days`} text="A channel you just added can take a few minutes to show its older posts." action={<Button onClick={list.reload}>Look again</Button>} />}
        <p className={z.note}>{u && some && `Skipped means left in the first 3 seconds. Green is better than your usual ${Math.round(u.skip)}%, orange is worse. `}Numbers refresh every hour.{d.more && ' Only the newest 2,000 posts are counted.'}</p>
      </div>
      {ask && <Dates from={own ? q.from : ''} to={own ? q.to : ''} onClose={() => setAsk(false)} onPick={(from, to) => { setAsk(false); set({ from, to }); }} />}
      {row && <Details key={row.id} r={row} usual={u} onClose={() => setOpen(null)} reload={list.reload} />}
    </>
  );
}

function Details({ r, usual, onClose, reload }) {
  const m = r.numbers; const [all, setAll] = useState(true);
  const rows = [['Views', n(m.views)], ['Reach', n(m.reach)], ['Likes', n(m.likes)], ['Saves', n(m.saves)], ['Shares', n(m.shares)], ['Comments', n(m.comments)], ['Average watch time', m.averageWatchTime == null ? '–' : took(m.averageWatchTime)], r.seconds && ['Length', took(r.seconds * 1000)], ['Posted', moment(r.at)], ['Made in', made(r)]].filter(Boolean);
  const day = new Date(r.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return (
    <Drawer title={r.title} sub={[r.channel, day, r.seconds && `${Math.round(r.seconds)} seconds`].filter(Boolean).join(', ')} icon={<Mark platform={r.platform} name={r.channel} />} onClose={onClose} footer={<>{r.project && <Button href={`/projects/${encodeURIComponent(r.project)}/deliver`}>Open the project</Button>}{r.url && <Button href={r.url} target="_blank" rel="noreferrer" iconEnd={ExternalLink}>Open on {r.channel}</Button>}</>}>
      {r.key && <Lesson r={r} usual={usual} reload={reload} />}
      {r.key && <Button size="sm" kind="ghost" className={s.all} aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Hide the numbers' : 'All numbers'}</Button>}
      {all && <><dl className={z.details}>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><p className={z.note}>“–” means the channel does not report this number, or has not sent it yet.</p></>}
    </Drawer>
  );
}
