'use client';
import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { FileText, Film, Image as ImageIcon, Link2, Music, Palette, Search, Zap } from 'lucide-react';
import { api } from '@/lib/api';
import { AppLogo, Button, Dialog, ErrorState, Field, Radio, Select, Skeleton, Status, Tile, useApi } from '@/components/kit';
import { openFile } from '@/components/FileViewer';
import { useProject } from '@/components/ProjectShell';
import { Frame } from './StepFrame';
import { ResultRow, Rows } from './Rows';
import { Rich } from './StepChat';
import { cap, eta, plural, size, useNow, useStepCtx } from './use';
import s from './Brief.module.css';

const LOGO = ['instagram', 'youtube']; const kindOf = (l) => (/^https?:\/\/(www\.)?instagram\.com\//.test(l.url) ? 'instagram' : l.kind); const LINK_NAME = { instagram: 'Instagram', youtube: 'YouTube', tiktok: 'TikTok', web: 'Web page' };
const fileIcon = (f) => (/\.(png|jpe?g|webp|gif)$/i.test(f.name) ? ImageIcon : /\.(mp4|mov|m4v|webm)$/i.test(f.name) ? Film : /\.(mp3|wav|m4a)$/i.test(f.name) ? Music : FileText);
const SHAPE = { '9:16': 'Vertical, 9:16', '16:9': 'Wide, 16:9', '1:1': 'Square, 1:1', '4:5': 'Portrait, 4:5' };
const length = (n) => (n >= 90 && n % 60 === 0 ? plural(n / 60, 'minute') : `${Math.round(n)} seconds`);
const short = (u) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

const ICON = { hooks: Zap, style: Palette, look: Palette, research: Search, breakdown: Film, intake: Film, transcribe: FileText };
const STATE = { failed: ['Stopped', 'bad'], needs_input: ['Your turn', 'turn'], pending: ['Later'], blocked: ['Later'], cancelled: ['Stopped'] };

/** What the video will be, in a few rows. The words behind a row show when it is opened. */
export default function Brief() {
  const show = useSearchParams().get('show');
  const { data, run } = useStepCtx(); const c = data.content; const running = data.running || []; const t = useNow(running.length > 0);
  const things = [...(c.links || []).map((l) => ({ key: l.url, icon: Link2, logo: LOGO.includes(kindOf(l)) && kindOf(l), title: LINK_NAME[kindOf(l)] || 'Link', sub: short(l.url), href: l.url })),
    ...(c.attachments || []).map((f) => ({ key: f.name, icon: fileIcon(f), title: f.name, sub: size(f.size), file: f })),
    ...(c.references || []).map((r, i) => ({ key: `r${i}`, icon: Film, title: 'Reference', sub: r.name || r.title || short(r.url || String(r)), file: r.url ? { name: r.name || r.title || 'Reference', url: r.url } : null }))];
  const facts = [['Length', c.lengthSec ? length(c.lengthSec) : null], ['Shape', SHAPE[c.shape] || c.shape], ['Look', c.look ? (typeof c.look === 'string' ? cap(c.look.replace(/-/g, ' ')) : c.look.name || null) : null]].filter(([, v]) => v);
  const more = [['Workflow', c.workflow?.name], ['Kind of video', c.videoType ? cap(String(c.videoType).replace(/-/g, ' ').replace(/\bai\b/g, 'AI')) : null], ['Decisions', c.mode === 'auto' ? 'The agents decide alone' : c.mode === 'ask' ? 'They ask you' : null]].filter(([, v]) => v);
  const notes = (c.notes || []).filter((n) => !n.skipped); const from = c.facts && notes.find((n) => c.facts.url.includes(`stage=${n.stageId}&`) || c.facts.url.endsWith(`stage=${n.stageId}`));
  const state = (n) => { const r = running.find((x) => x.stageId === n.stageId); return r ? [eta(r, t).short, 'work'] : n.status === 'done' ? [n.fact || 'Ready'] : STATE[n.status] || ['Later']; };
  return (
    <Frame chat={{ placeholder: 'Reply, or add a link or file' }}>
      <div className={s.brief}>
        {run ? <Rows>{facts.map(([k, v]) => <ResultRow key={k} name={k} fact={v} />)}<ResultRow name="Your words" fact="Read">{c.text && <div className={s.words}><Rich text={c.text} /></div>}{more.length > 0 && <dl className={s.facts}>{more.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}</ResultRow></Rows> : <Intake />}
        {things.length > 0 && <section><h3>Links and files</h3><ul className={s.things}>{things.map((x) => { const inner = <>{x.logo ? <AppLogo id={x.logo} size={32} /> : <Tile icon={x.icon} size="md" />}<span><b>{x.title}</b><span>{x.sub}</span></span></>; return <li key={x.key}>{x.href ? <a href={x.href} target="_blank" rel="noreferrer">{inner}</a> : x.file?.url ? <button type="button" onClick={() => openFile(x.file)}>{inner}</button> : <div>{inner}</div>}</li>; })}</ul></section>}
        {(notes.length > 0 || c.facts) && <Rows label="Getting ready">
          {notes.map((n) => { const [fact, tone] = state(n); const done = n.status === 'done'; return <ResultRow key={n.stageId} start={show === n.stageId} icon={ICON[n.stageId] || FileText} name={cap(n.name)} fact={fact} tone={tone} text={done ? n.short : null} files={done ? n.files : []} stage={n.stageId}>{n === from && <Facts f={c.facts} />}</ResultRow>; })}
          {c.facts && !from && <ResultRow icon={Search} name="Facts" fact={`${c.facts.verified} of ${c.facts.total} checked`}><Facts f={c.facts} /></ResultRow>}
        </Rows>}
      </div>
    </Frame>
  );
}

const CHECK = { verified: ['ok', 'Checked'], partly: ['turn', 'Partly true'], unverified: ['turn', 'Not checked'], 'single-source': ['turn', 'One source only'], false: ['bad', 'Wrong'], disputed: ['turn', 'Disputed'] };
/** The facts with where each one comes from, loaded when they are opened. */
function Facts({ f }) {
  const [open, setOpen] = useState(false); const { data, error, reload } = useApi(open ? f.url : null);
  const list = useMemo(() => { const l = Array.isArray(data) ? data : data?.facts || data?.claims; return Array.isArray(l) ? l : []; }, [data]);
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>Facts and sources</Button>
      {open && <Dialog width={620} title="Facts and sources" sub={`${f.verified} of ${f.total} are checked`} onClose={() => setOpen(false)} footer={<Button onClick={() => setOpen(false)}>Close</Button>}>
        {error ? <ErrorState error={error} onRetry={reload} /> : !data ? <Skeleton lines={4} /> : (
          <ul className={s.claims}>{list.map((x, i) => { const st = CHECK[String(x.status || x.verdict).toLowerCase()]; const url = [x.source, x.url, ...(x.sources || []).map((y) => y.url || y)].find((u) => /^https?:/.test(u || '')); return <li key={x.id || i}><span>{x.claim || x.text || x.fact}</span><span>{st && <Status tone={st[0]}>{st[1]}</Status>}{url && <a href={url} target="_blank" rel="noreferrer">{new URL(url).hostname.replace('www.', '')}</a>}</span></li>; })}</ul>)}
      </Dialog>}
    </>
  );
}

/** Before the first run: which workflow, who decides, and a skill for this video only. Saved on the chat. */
function Intake() {
  const { chat } = useProject(); const { act, busy } = useStepCtx();
  const flows = useApi('/api/pipelines'); const skills = useApi('/api/skills');
  const list = useMemo(() => (skills.data || []).filter((x) => x.enabled !== false).map((x) => ({ value: x.name, label: cap(x.name.replace(/-/g, ' ')), hint: x.source === 'learned' ? 'A look you taught it' : (x.description || '').slice(0, 80), learned: x.source === 'learned' })).sort((a, b) => b.learned - a.learned || a.label.localeCompare(b.label)), [skills.data]);
  if (!chat) return null;
  const save = (patch) => act('intake', () => api.put(`/api/chats/${encodeURIComponent(chat.id)}`, patch), 'Saved');
  return (
    <section className={s.intake}>
        <Field label="Workflow"><Select wide value={chat.pipelineId || 'auto'} onChange={(pipelineId) => save({ pipelineId })} disabled={!!busy} options={[{ value: 'auto', label: 'Pick for me' }, ...(flows.data || []).map((p) => ({ value: p.id, label: p.name }))]} /></Field>
        <Field label="Look or skill for this video"><Select wide value={chat.style || ''} onChange={(style) => save({ style })} disabled={!!busy} options={[{ value: '', label: 'The Studio decides' }, ...list]} /></Field>
        <Radio label="Who decides" value={chat.mode === 'auto' ? 'auto' : 'ask'} disabled={!!busy} onChange={(mode) => save({ mode })} options={[{ value: 'ask', label: 'Ask me', hint: 'You approve the script, the look and the video' }, { value: 'auto', label: 'Decide alone', hint: 'The agents finish without asking' }]} />
    </section>
  );
}
