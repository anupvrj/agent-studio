'use client';
import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRightLeft, Clapperboard, FolderOpen, Pencil, Play, Plus, SearchX, Pause, Trash2 } from 'lucide-react';
import { Button, Confirm, Dialog, Empty, ErrorState, Field, Input, Menu, Page, PageHead, ProgressSegments, Search, Select, Skeleton, Status, Table, Tabs, useApi, useToast } from '@/components/kit';
import { api, qs } from '@/lib/api';
import { useLiveApi, useQuery } from '@/lib/live';
import { ago, moment } from '@/lib/words';
import { useWorkspace } from '@/components/Shell';
import { MoveTo } from '@/components/Workspaces';
import Pager from './Pager';
import Thumb from './Thumb';
import { about, nextWords, segs, STEP, TRIGGER } from './words';
import s from './Projects.module.css';

const TABS = [['all', 'All'], ['waiting', 'Waiting for you'], ['working', 'Working'], ['delivered', 'Delivered'], ['fix', 'Needs a fix'], ['stopped', 'Stopped'], ['draft', 'Drafts']];
const LENGTHS = [{ value: '', label: 'Any length' }, { value: 'short', label: 'Up to 30 seconds' }, { value: 'medium', label: '31 to 60 seconds' }, { value: 'long', label: 'Over 60 seconds' }];
const SORTS = [{ value: 'updated', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' }, { value: 'title', label: 'Name, A to Z' }, { value: 'length', label: 'Longest first' }];
const NONE = { filter: 'all', search: '', length: '', workflow: '', sort: 'updated', page: '1' };
const EMPTY = {
  waiting: ['Nothing waits for you', 'When a step is ready to check, its project shows here.'], working: ['Nothing is working', 'Projects show here while an agent works on them.'],
  delivered: ['Nothing delivered yet', 'Finished videos show here.'], fix: ['Nothing needs a fix', 'Projects show here when a step failed.'], stopped: ['Nothing is stopped', 'Projects you stop show here.'], draft: ['No drafts', 'Briefs you have not started yet show here.'],
};

export default function Projects() { return <Suspense fallback={null}><List /></Suspense>; }

function List() {
  const router = useRouter(); const toast = useToast(); const ws = useWorkspace();
  const [q, set] = useQuery(NONE); const [text, setText] = useState(q.search); const typed = useRef(q.search);
  const [ask, setAsk] = useState(null); // { kind: 'rename' | 'stop' | 'delete' | 'drop', p, name, needsStop }
  const [busy, setBusy] = useState('');
  const flows = useApi('/api/pipelines');
  const list = useLiveApi(`/api/projects?${qs({ ...q, limit: 30 })}`, ['run', 'chat']);
  const drafts = useLiveApi('/api/drafts', ['reconnect']);

  // The search goes to the address a moment after the last key; Back in the browser brings the old words back.
  useEffect(() => { if (text === typed.current) return undefined; const t = setTimeout(() => { typed.current = text.trim(); set({ search: text.trim(), page: null }); }, 250); return () => clearTimeout(t); }, [text, set]);
  useEffect(() => { if (q.search !== typed.current) { typed.current = q.search; setText(q.search); } }, [q.search]);
  const change = (patch) => set({ ...patch, page: null });

  const d = list.data; const counts = d?.counts; const briefs = Array.isArray(drafts.data) ? drafts.data : drafts.data?.drafts || [];
  const draftCount = (counts?.draft || 0) + briefs.length;
  const tabs = TABS.filter(([v]) => !['fix', 'stopped', 'draft'].includes(v) || v === q.filter || (v === 'draft' ? draftCount : counts?.[v])).map(([value, label]) => ({ value, label, count: !counts ? undefined : value === 'draft' ? draftCount : counts[value] }));
  const filtered = q.search || q.length || q.workflow;
  const shownBriefs = q.filter === 'draft' && !q.length && !q.workflow ? briefs.filter((b) => !q.search || b.title.toLowerCase().includes(q.search.toLowerCase())) : [];
  const names = Array.isArray(flows.data) ? flows.data : [];

  const act = async (what, job, said, or) => {
    setBusy(what);
    try { await job(); setAsk(null); if (said) toast(said); list.reload(); drafts.reload(); }
    catch (e) { if (e.data?.needsStop) setAsk((a) => ({ ...a, kind: 'delete', needsStop: true })); else if (!or?.(e)) toast(e.message, 'error'); }
    setBusy('');
  };
  const url = (p) => `/api/projects/${encodeURIComponent(p.id)}`;
  // Cut off while it could use credits: asked once more.
  const goOn = (p, confirm) => act('go', () => api.post(`${url(p)}/continue`, { confirm }), 'The project works again.', (e) => e.data?.needsConfirm && setAsk({ kind: 'again', p, text: e.message }));
  const menu = (p) => [
    { label: 'Rename', icon: Pencil, onSelect: () => setAsk({ kind: 'rename', p, name: p.title }) },
    ...(p.next.kind === 'continue' ? [{ label: 'Continue the work', icon: Play, onSelect: () => goOn(p) }] : []),
    ...(p.runId ? [{ label: 'Open folder', icon: FolderOpen, onSelect: () => act('folder', () => api.post(`/api/runs/${encodeURIComponent(p.runId)}/reveal`), 'The folder is open in Finder.') }] : []),
    ...(p.status === 'working' || (p.runId && p.status === 'waiting') ? [{ label: 'Pause', icon: Pause, onSelect: () => setAsk({ kind: 'stop', p }) }] : []),
    ...(ws.many ? [{ label: 'Move to another workspace', icon: ArrowRightLeft, onSelect: () => setAsk({ kind: 'move', p }) }] : []),
    '-', { label: 'Move to trash', icon: Trash2, danger: true, onSelect: () => setAsk({ kind: 'delete', p, needsStop: p.status === 'working' }) },
  ];

  const columns = [
    { key: 'title', label: 'Project', width: '31%', render: (p) => <Name picture={p.thumbnail} title={p.title} sub={[about(p), TRIGGER[p.trigger]].filter(Boolean).join(' · ')} /> },
    { key: 'progress', label: 'Progress', width: '31%', render: (p) => <div className={s.progress}><ProgressSegments items={segs(p)} label={progress(p)} /></div> },
    { key: 'next', label: 'Next', render: (p) => { const n = nextWords(p); return <Status tone={n.tone} pill={n.pill} title={n.title} className={s.next}>{n.text}</Status>; } },
    { key: 'updated', label: 'Updated', width: 116, render: (p) => <span className={s.when} title={moment(p.updatedAt)}>{ago(p.updatedAt)}</span> },
    { key: 'go', label: 'Actions', hideLabel: true, width: 172, align: 'right', render: (p) => <div className={s.acts}><Button href={p.next.href} className={s.go} aria-label={`${goWord(p)}: ${p.title}`}>{goWord(p)}</Button><Menu label={`More for ${p.title}`} items={menu(p)} /></div> },
  ];
  const head = <PageHead title="Projects" actions={<Button kind="primary" icon={Plus} href="/?new=1">New project</Button>} />;
  if (!d && list.error) return <Page>{head}<ErrorState title="Your projects did not load" error={list.error} onRetry={list.reload} /></Page>;
  if (counts && !counts.all && !briefs.length) return <Page>{head}<Empty icon={Clapperboard} title="No projects yet" text="Describe a video on Home. Your agents plan it, make it, and show you each step." action={<Button kind="primary" href="/?new=1">Make your first video</Button>} /></Page>;
  const nothing = d && !d.projects.length && !shownBriefs.length;
  return (
    <Page>
      {head}
      <Tabs label="Projects by state" value={q.filter} onChange={(filter) => set({ filter, page: null }, { push: true })} items={tabs} className={s.tabs} />
      <div className={s.tools}>
        <Search value={text} onChange={setText} placeholder="Search projects" width="100%" />
        <div>
          {names.length > 1 && <Select label="Workflow" align="end" value={q.workflow} onChange={(workflow) => change({ workflow })} options={[{ value: '', label: 'Any workflow' }, ...names.map((w) => ({ value: w.id, label: w.name }))]} className={s.flow} />}
          <Select label="Length" align="end" value={q.length} onChange={(length) => change({ length })} options={LENGTHS} />
          <Select label="Sort" align="end" value={q.sort} onChange={(sort) => change({ sort })} options={SORTS} />
        </div>
      </div>
      {!d ? <Skeleton rows={7} /> : (
        <div className={list.stale ? s.stale : ''} aria-busy={list.stale || undefined}>
          {shownBriefs.length > 0 && (
            <ul className={s.briefs} aria-label="Briefs that have not started">
              {shownBriefs.map((b) => <li key={b.id}><Name title={b.title} sub="Brief, not started yet" /><span className={s.when}>{ago(b.updatedAt)}</span><div className={s.acts}><Button href={b.href} className={s.go} aria-label={`Continue: ${b.title}`}>Continue</Button><Menu label={`More for ${b.title}`} items={[{ label: 'Edit the brief', icon: Pencil, href: `/?draft=${b.id}` }, '-', { label: 'Move to trash', icon: Trash2, danger: true, onSelect: () => setAsk({ kind: 'drop', p: b }) }]} /></div></li>)}
            </ul>
          )}
          {nothing ? (filtered ? <Empty icon={SearchX} title={q.search ? `Nothing matches “${q.search}”` : 'Nothing matches these filters'} text="Try other words or fewer filters." action={<Button onClick={() => { setText(''); typed.current = ''; set({ search: null, length: null, workflow: null, page: null }); }}>Clear filters</Button>} />
            : <Empty title={EMPTY[q.filter]?.[0] || 'No projects here'} text={EMPTY[q.filter]?.[1]} action={q.filter !== 'all' && <Button onClick={() => change({ filter: 'all' })}>See all projects</Button>} />)
            : d.projects.length > 0 && <Table label="Projects" rows={d.projects} columns={columns} onRow={(p) => router.push(p.next.href)} rowLabel={(p) => `Open ${p.title}`} />}
          <Pager page={d.page} pages={d.pages} limit={d.limit} total={d.total} what="projects" onPage={(page) => { set({ page }, { push: true }); window.scrollTo({ top: 0 }); document.querySelector('main')?.scrollTo?.({ top: 0 }); }} />
        </div>
      )}

      {ask?.kind === 'move' && <MoveTo what="project" item={ask.p} onClose={() => setAsk(null)} onMoved={(w) => { const t = ask.p.title; setAsk(null); toast(`“${t}” is in ${w.name} now.`); window.dispatchEvent(new Event('studio:workspaces')); list.reload(); }} />}
      {ask?.kind === 'rename' && (
        <Dialog title="Rename project" onClose={() => setAsk(null)} footer={<><Button onClick={() => setAsk(null)}>Cancel</Button><Button kind="primary" form="rename" type="submit" busy={busy === 'name'} disabled={!ask.name.trim()}>Save</Button></>}>
          <form id="rename" onSubmit={(e) => { e.preventDefault(); if (ask.name.trim() && !busy) act('name', () => api.patch(url(ask.p), { title: ask.name.trim() }), 'Renamed.'); }}><Field label="Name"><Input data-autofocus value={ask.name} maxLength={80} onChange={(name) => setAsk({ ...ask, name })} /></Field></form>
        </Dialog>
      )}
      {ask?.kind === 'again' && <Confirm title="Use credits again?" text={ask.text} confirmLabel="Yes, go on" busy={busy === 'go'} onConfirm={() => goOn(ask.p, true)} onClose={() => setAsk(null)} />}
      {ask?.kind === 'stop' && <Confirm title="Pause this project?" text={`“${ask.p.title}” pauses now. What is finished stays, and you can continue any time.`} confirmLabel="Pause project" busy={busy === 'stop'} onClose={() => setAsk(null)} onConfirm={() => act('stop', () => api.post(`${url(ask.p)}/stop`), 'Stopped. You can continue it any time.')} />}
      {ask?.kind === 'delete' && <Confirm danger title={ask.needsStop ? 'Stop it and move it to the trash?' : 'Move to the trash?'} text={ask.needsStop ? `“${ask.p.title}” is working right now. It stops first, then its whole folder moves to the Studio’s trash.` : `“${ask.p.title}” and its whole folder move to the Studio’s trash.`} confirmLabel={ask.needsStop ? 'Stop and move to trash' : 'Move to trash'} busy={busy === 'delete'} onClose={() => setAsk(null)} onConfirm={() => act('delete', () => api.del(`${url(ask.p)}${ask.needsStop ? '?stop=1' : ''}`), 'Moved to the trash.')} />}
      {ask?.kind === 'drop' && <Confirm danger title="Move this brief to the trash?" text={`“${ask.p.title}” has not started, so only the brief and its files go.`} confirmLabel="Move to trash" busy={busy === 'drop'} onClose={() => setAsk(null)} onConfirm={() => act('drop', () => api.del(`/api/drafts/${ask.p.id}`), 'Moved to the trash.')} />}
    </Page>
  );
}

const progress = (p) => (p.status === 'draft' ? 'Brief' : Object.values(p.segments).every((x) => x === 'done') ? 'All steps done' : p.status === 'delivered' ? 'All its steps done' : STEP[p.currentStep] || '');
/** Buttons here open the step where the choice is made; nothing starts from the list by accident. */
const goWord = (p) => ({ approve: 'Review', answer: p.next.action || 'Answer', fix: 'Fix' })[p.next.kind] || 'Open';
function Name({ picture, title, sub }) {
  return <span className={s.name}><Thumb picture={picture} className={s.thumb} /><span><b title={title}>{title}</b>{sub && <small>{sub}</small>}</span></span>;
}
