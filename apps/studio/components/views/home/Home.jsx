'use client';
import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Camera, Check, Cloud, FileText, Sparkles, TvMinimalPlay, X } from 'lucide-react';
import { Button, ErrorState, Page, Skeleton, Soon, Status, useApi } from '@/components/kit';
import { useStudio } from '@/components/Shell';
import { api, qs } from '@/lib/api';
import { BRIEF } from '@/lib/workspace';
import { onStream } from '@/lib/stream';
import { useLiveApi } from '@/lib/live';
import { ago, moment } from '@/lib/words';
import Thumb from '@/components/views/projects/Thumb';
import { nextWords, STEP } from '@/components/views/projects/words';
import NearLimit from '@/components/views/activity/NearLimit';
import Approval from './Approval';
import BriefBox from './BriefBox';
import { dayKey, daysFrom } from '../calendar/days';
import s from './Home.module.css';

const IDEAS = [
  { icon: Sparkles, label: 'Explain a topic', text: 'Explain what Claude Skills are in 90 seconds, for developers new to AI agents' },
  { icon: TvMinimalPlay, label: 'Turn a YouTube video into a reel', text: 'Turn this YouTube video into a 60 second reel: https://www.youtube.com/watch?v=' },
  { icon: Camera, label: 'Make one like this reel', text: 'Make a video like this reel, same pacing and style, about resume mistakes: https://www.instagram.com/reel/' },
  { icon: FileText, label: 'Use my own script', text: 'I attached my script. Keep my words, design the scenes and use my voice.' },
];
const DAY = 86400000; const SHOW = 5;

export default function Home() { return <Suspense fallback={null}><Start /></Suspense>; }

function Start() {
  const params = useSearchParams(); const router = useRouter(); const draftId = params.get('draft'); const isNew = params.get('new');
  const [text, setText] = useState(''); const [focus, setFocus] = useState(0); const [ideas, setIdeas] = useState(false);
  const [draft, setDraft] = useState(draftId ? undefined : null); // undefined = still loading
  const home = useLiveApi('/api/home?recent=12');
  const fixes = useLiveApi('/api/projects?filter=fix&limit=5', ['run']);

  // "Back to brief" opens the saved draft here again. Without one, words typed before leaving the page come back.
  useEffect(() => {
    if (!draftId) { setDraft((d) => (d === undefined ? null : d)); setText((t) => t || sessionStorage.getItem(BRIEF) || ''); return; }
    api.get(`/api/drafts/${draftId}`).then((d) => { setText(d.text); setDraft(d); setFocus((n) => n + 1); }).catch(() => { setDraft(null); router.replace('/'); });
  }, [draftId, router]);
  useEffect(() => { if (!draftId && draft === null) sessionStorage.setItem(BRIEF, text); }, [text, draft, draftId]);
  // "New project" opens /?new=1: an empty box with the cursor in it.
  useEffect(() => { if (!isNew) return; setDraft(null); setIdeas(true); setFocus((n) => n + 1); router.replace('/', { scroll: false }); }, [isNew, router]);

  const d = home.data; const empty = d && !d.counts.all && !d.drafts.length;
  const [hello, setHello] = useState('Welcome');
  useEffect(() => { const h = new Date().getHours(); setHello(h < 5 || h >= 18 ? 'Good evening' : h < 12 ? 'Good morning' : 'Good afternoon'); }, []);
  return (
    <Page className={s.page}>
      <h1>{empty ? 'Make your first video' : hello}</h1>
      {empty && <p className={s.lead}>Say what it is about. Your agents plan it, show you each step, and nothing is posted without you.</p>}
      <div className={s.brief}>{draft === undefined ? <Skeleton height={124} /> : <BriefBox key={draft?.id || 'new'} text={text} setText={setText} draft={draft} focus={focus} />}</div>
      {(empty || ideas) && !text.trim() && <div className={s.ideas} role="group" aria-label="Ideas to start from">{IDEAS.map((x) => <button key={x.label} type="button" title={x.text} onClick={() => { setText(x.text); setFocus((n) => n + 1); }}><x.icon size={16} strokeWidth={1.75} aria-hidden />{x.label}</button>)}</div>}
      {!d ? (home.error ? <ErrorState title="Your projects did not load" error={home.error} onRetry={home.reload} /> : <Loading />)
        : empty ? <FirstSteps /> : <Overview d={d} fixes={fixes.data?.projects} editing={draftId} />}
      {d && <Hosted />}
    </Page>
  );
}

/** What comes next. Hidden for good once it is closed; Settings, Account still says it. */
function Hosted() {
  const [show, setShow] = useState(false); useEffect(() => { try { setShow(!localStorage.getItem('studio:hosted-seen')); } catch { /* not shown */ } }, []);
  if (!show) return null;
  const hide = () => { setShow(false); try { localStorage.setItem('studio:hosted-seen', '1'); } catch { /* shown again next time */ } };
  return (
    <aside className={s.hosted} aria-label="Hosted version, coming soon">
      <Cloud size={20} strokeWidth={1.75} aria-hidden />
      <div><b>Hosted version <Soon /></b><p>For now, your account and projects stay on this computer. When the hosted version is ready, you can choose to sync them.</p></div>
      <button type="button" aria-label="Hide this note" onClick={hide}><X size={16} aria-hidden /></button>
    </aside>
  );
}

function Overview({ d, fixes, editing }) {
  // A chat that never started is not a project yet: it stands with the unfinished briefs.
  const recent = d.recent.filter((p) => p.status !== 'draft').slice(0, 5);
  const drafts = [...d.drafts.filter((x) => x.id !== editing), ...d.recent.filter((p) => p.status === 'draft').map((p) => ({ id: p.id, title: p.title, updatedAt: p.updatedAt, href: p.next.href }))].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return (
    <>
      <NearLimit className={s.near} />
      <div className={s.columns}>
        <Waiting d={d} fixes={fixes} />
        <div className={s.side}><Working list={d.working} /><Planned /><Unfinished drafts={drafts} /></div>
      </div>
      <section className={s.recent} aria-labelledby="recent">
        <header><h2 id="recent">Recent projects</h2><Link href="/projects">See all projects</Link></header>
        {recent.length ? <ul className={s.cards}>{recent.map((p) => <li key={p.id}><Recent p={p} /></li>)}</ul> : <p className={s.quiet}>Your projects show here once you start one.</p>}
      </section>
    </>
  );
}

/** What goes out or starts by itself in the next two weeks. Nothing planned: nothing shown. */
function Planned() {
  const [span, setSpan] = useState(null); useEffect(() => { const n = new Date(); const l = daysFrom(n, 14); setSpan(qs({ from: dayKey(l[0]), to: dayKey(l.at(-1)) })); }, []);
  const { data } = useLiveApi(span && `/api/calendar?${span}`, ['run']); const next = (data?.items || []).filter((i) => i.status === 'planned' && Date.parse(i.at) > Date.now()).slice(0, 3); if (!next.length) return null;
  return (
    <section aria-labelledby="planned"><header className={s.head}><h2 id="planned">Next on the calendar</h2><Link href="/calendar">Open</Link></header>
      <ul className={s.planned}>{next.map((i) => <li key={i.id}><span>{moment(i.at)}</span><div><b>{i.href ? <Link href={i.href}>{i.title}</Link> : i.title}</b><small>{i.kind === 'automation' ? 'Automation' : `Post to ${i.channels.map((c) => c.name).join(' and ')}`}</small></div></li>)}</ul></section>
  );
}

function Recent({ p }) {
  const n = nextWords(p, { ready: true });
  return (
    <Link href={p.next.href} className={s.card} title={p.title}>
      <Thumb picture={p.thumbnail} width={480} className={s.cover} />
      <b>{p.title}</b>
      <Status tone={n.tone} pill={n.pill} title={n.title}>{n.text}</Status>
    </Link>
  );
}

// ---------- waiting for you ----------
function useApprovals() {
  const all = useLiveApi('/api/approvals', ['reconnect']);
  const [mine, setMine] = useState([]); // answered on this page: their result stays until hidden
  const [hidden, setHidden] = useState([]);
  useEffect(() => { try { setHidden(JSON.parse(localStorage.getItem('studio:approvals-seen') || '[]')); } catch { /* start fresh */ } }, []);
  // The event only says that something changed; what it is always comes from the server.
  const { reload } = all;
  useEffect(() => onStream('approval', reload), [reload]);
  const answered = (id) => { if (id) setMine((l) => (l.includes(id) ? l : [...l, id])); return reload(); };
  const hide = (id) => setHidden((l) => { const next = [...l, id].slice(-200); localStorage.setItem('studio:approvals-seen', JSON.stringify(next)); return next; });
  const { open = [], recent = [] } = all.data || {};
  // Trouble is told for a day, also when it happened while nobody was looking. Good news only right after your answer.
  const told = recent.filter((a) => !hidden.includes(a.id) && (mine.includes(a.id) || (['failed', 'expired', 'unknown'].includes(a.status) && Date.now() - Date.parse(a.finishedAt) < DAY)));
  return { open, told, error: all.error, answered, hide, reload };
}

function Waiting({ d, fixes }) {
  const { open, told, error, answered, hide, reload } = useApprovals(); const [all, setAll] = useState(false);
  const rows = useMemo(() => {
    // A step that waits for an app's OK is already on its card.
    const asked = new Set(open.map((a) => `${a.project}:${String(a.step || '').split('#')[0]}`));
    return [
      ...d.waiting.filter((w) => !asked.has(w.id)).map((w) => ({ ...w, sub: [w.title, w.kind === 'question' ? `${w.stepName} question` : null, w.spends && 'Uses credits after you approve', ago(w.since)] })),
      ...(fixes || []).filter((p) => Date.now() - Date.parse(p.updatedAt) < 3 * DAY).map((p) => ({ id: `${p.id}:fix`, bad: true, thumbnail: p.thumbnail, text: p.next.text, sub: [p.title, ago(p.updatedAt)], action: p.next.action || 'Open', href: p.next.href })),
    ];
  }, [d.waiting, fixes, open]);
  const n = open.filter((a) => a.canDecide).length + rows.length; const shown = all ? rows : rows.slice(0, SHOW);
  return (
    <section aria-labelledby="waiting">
      <header className={s.head}><h2 id="waiting">Waiting for you</h2>{n > 0 && <Status tone="turn" pill>{n} item{n > 1 ? 's' : ''}</Status>}</header>
      {error && !open.length && <p className={s.quiet}>Requests from apps did not load. <button type="button" className={s.link} onClick={reload}>Try again</button></p>}
      <div aria-live="polite">{[...open, ...told].map((a) => <Approval key={a.id} a={a} onChange={answered} onHide={hide} />)}</div>
      {!n && !told.length && <p className={s.quiet}><Check size={16} strokeWidth={2} aria-hidden /> All clear. Nothing needs you right now.</p>}
      <ul className={s.rows}>
        {shown.map((w) => (
          <li key={w.id}>
            <Thumb picture={w.thumbnail} className={s.small} />
            <div className={s.words}><h3 className={w.bad ? s.bad : ''} title={w.text}>{w.text}</h3><p>{w.sub.filter(Boolean).join(' · ')}</p></div>
            <Button href={w.href} aria-label={`${w.action}: ${w.text}`}>{w.action}</Button>
          </li>
        ))}
      </ul>
      {rows.length > SHOW && <Button kind="ghost" size="sm" className={s.moreRows} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</Button>}
    </section>
  );
}

// ---------- working now ----------
function Working({ list }) {
  const auto = useApi(list.length ? null : '/api/automations');
  const next = (Array.isArray(auto.data) ? auto.data : auto.data?.automations || []).filter((a) => a.enabled !== false && a.nextRun?.at).sort((a, b) => a.nextRun.at.localeCompare(b.nextRun.at))[0];
  return (
    <section aria-labelledby="working">
      <header className={s.head}><h2 id="working">Working now</h2></header>
      {!list.length && <div className={s.job}><p className={s.idle}>Nothing is working right now.</p>{next && <p className={s.next}>Next automation: <Link href="/automations">{next.name}</Link>, {moment(next.nextRun.at)}</p>}</div>}
      {list.slice(0, 4).map((w) => (
        <article key={w.projectId} className={s.job}>
          <header><h3 title={w.title}>{w.title}</h3><span>{w.minutesLeft != null ? `About ${w.minutesLeft} min left${w.partly ? ' or more' : ''}` : ''}</span></header>
          {w.percent != null && <div className={s.track} role="progressbar" aria-label={`${w.title}: progress`} aria-valuenow={w.percent} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.max(2, w.percent)}%` }} /></div>}
          <footer><Status tone="work" className={s.now}><span title={w.text}>{w.now?.[0]?.retryAt ? `Trying again at ${moment(w.now[0].retryAt).split(', ')[1]}` : w.text}{w.now?.length > 1 ? ` and ${w.now.length - 1} more` : ''}</span></Status><Button href={w.href} aria-label={`Open ${w.title}`}>Open</Button></footer>
        </article>
      ))}
      {list.length > 4 && <Link href="/projects?filter=working" className={s.moreLink}>{list.length - 4} more working</Link>}
    </section>
  );
}

function Unfinished({ drafts }) {
  if (!drafts.length) return null;
  return (
    <section aria-labelledby="drafts" className={s.drafts}>
      <h3 id="drafts">Not started yet</h3>
      <ul>{drafts.slice(0, 3).map((x) => <li key={x.id}><Link href={x.href}><span>{x.title}</span><time>{ago(x.updatedAt)}</time><ArrowRight size={15} strokeWidth={1.75} aria-hidden /></Link></li>)}</ul>
      {drafts.length > 3 && <Link href="/projects?filter=draft" className={s.moreLink}>See all drafts</Link>}
    </section>
  );
}

// ---------- a new studio ----------
function FirstSteps() {
  const studio = useStudio(); const list = studio.connections.list; const meta = studio.meta;
  const ai = list?.some((c) => c.status === 'ready');
  const apps = useApi('/api/apps'); const voice = Array.isArray(apps.data) && apps.data.some((a) => a.connected || a.status === 'connected' || a.state === 'connected');
  const items = [
    { done: meta && !meta.offline && !!meta.claudeVersion, wait: !meta, title: 'Check this computer', text: 'The free programs that build and render your videos.', href: '/setup/computer', go: 'Check' },
    { done: ai, wait: !list, title: 'Connect an AI', text: 'Your Claude or ChatGPT plan, or an API key.', href: '/setup/ai', go: 'Connect' },
    { done: voice, wait: !apps.data, title: 'Connect your apps', text: 'ElevenLabs speaks the script. Canva, Google and others are optional.', href: '/setup/apps', go: 'Connect' },
  ];
  return (
    <div className={s.first}>
      <section aria-labelledby="ready"><h2 id="ready">Get your studio ready</h2>
        <ul>{items.map((x) => <li key={x.title}><span className={`${s.tick} ${x.done ? s.ticked : ''}`} aria-hidden>{x.done && <Check size={14} strokeWidth={2.5} />}</span><div><h3>{x.title}{x.done && <span className="sr-only"> (done)</span>}</h3><p>{x.text}</p></div>{!x.done && !x.wait && <Button href={x.href} aria-label={`${x.go}: ${x.title}`}>{x.go}</Button>}</li>)}</ul></section>
      <section aria-labelledby="how"><h2 id="how">How a video is made</h2>
        <ol>{[['You describe it', 'A sentence is enough. Links, files and a finished script work too.'], ['You check the plan', 'Who does what, how long it takes and what it costs. Change anything.'], ['You approve each step', `${STEP.script}, ${STEP.storyboard.toLowerCase()}, ${STEP.audio.toLowerCase()} and ${STEP.video.toLowerCase()}. Ask for changes in your own words.`]].map(([t, x], i) => <li key={t}><span aria-hidden>{i + 1}</span><div><h3>{t}</h3><p>{x}</p></div></li>)}</ol></section>
    </div>
  );
}

function Loading() {
  return <div className={s.columns}><div><header className={s.head}><h2>Waiting for you</h2></header><Skeleton height={56} lines={3} /></div><div><header className={s.head}><h2>Working now</h2></header><Skeleton height={134} /></div></div>;
}
