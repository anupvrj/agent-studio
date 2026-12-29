'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { Button, Confirm, Empty, ErrorState, Menu, Note, Page, PageHead, Skeleton, Status, Switch, refreshApi, useApi, useToast } from '@/components/kit';
import { api, qs } from '@/lib/api';
import { count } from '@/lib/ago';
import { agentTitle } from '@/lib/agents';
import { SOURCE } from './data';
import { FileDrawer } from './FileDrawer';
import { ofName } from './Skills';
import s from './Agents.module.css';

const TEXT = /\.(md|txt|json|ya?ml|sh|py|js|html|css)$/i;
export const size = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);

export default function SkillPage({ name }) {
  const id = useSearchParams().get('id'); const { data, error, reload } = useApi('/api/skills');
  const k = id ? data?.find((x) => x.id === id) : ofName(data, name);
  return (
    <Page>
      <Link href="/agents?tab=skills" className={s.backLink}><ArrowLeft size={16} aria-hidden />Skills</Link>
      {k ? <Skill key={k.id} k={k} reload={reload} /> : !data ? (error ? <ErrorState error={error} onRetry={reload} title="Could not load this skill" /> : <><PageHead title={name} /><Skeleton rows={4} /></>)
        : <Empty title="This skill does not exist" text="It may have been renamed or removed." action={<Button href="/agents?tab=skills">See all skills</Button>} />}
    </Page>
  );
}

function Skill({ k, reload }) {
  const router = useRouter(); const toast = useToast();
  const files = useApi(`/api/skills/files?${qs({ id: k.id })}`);
  const [file, setFile] = useState(null); const [busy, setBusy] = useState(''); const [news, setNews] = useState(null); const [ask, setAsk] = useState(false);
  const act = async (what, fn, ok) => { setBusy(what); try { const r = await fn(); if (ok) toast(ok); setBusy(''); return r; } catch (e) { toast(e.message, 'error'); setBusy(''); return null; } };
  const o = k.origin; const fixed = k.source === 'user' || k.source === 'project';
  const flip = async (on) => { await act('flip', () => api.post('/api/skills/enable', { id: k.id, enabled: on }), `${k.name} is ${on ? 'on' : 'off'}.`); reload(); };
  const remove = async () => { if (await act('remove', () => api.del(`/api/skills?${qs({ id: k.id })}`), `${k.name} removed. It is in .studio/trash.`)) { refreshApi('/api/skills'); router.push('/agents?tab=skills'); } };
  return (
    <>
      <PageHead title={k.name} sub={k.description || 'No description'} actions={<>
        {fixed ? <Status tone="ok">Always on</Status> : <span className={s.origin}><span>{k.enabled ? 'On' : 'Off'}</span><Switch label={`Turn ${k.name} ${k.enabled ? 'off' : 'on'}`} checked={k.enabled} disabled={!!busy} onChange={flip} /></span>}
        {!k.readOnly && <Menu label="More" kind="default" items={[{ label: 'Remove skill', icon: Trash2, danger: true, onSelect: () => setAsk(true) }]} />}
      </>} />
      <div className={s.packs}>
        {k.nameTaken && !k.enabled && <Note tone="info" title="Another skill with this name is on">Turn that one off first to use this one.</Note>}
        {k.source === 'user' && <Note tone="info" title="This skill is on your computer, not in the Studio">It is in ~/.claude/skills, so every Claude Code session can use it. Change it there.</Note>}
        {o?.source === 'github' && (
          <Note tone={o.flagsAtImport > 0 ? 'turn' : 'info'} title={o.flagsAtImport > 0 ? `${count(o.flagsAtImport, 'warning')} when it was imported` : 'Imported from GitHub'}
            action={<Button busy={busy === 'news'} onClick={async () => setNews(await act('news', () => api.post('/api/skills/check-updates', { id: k.id })))}>Check for updates</Button>}>
            From <a href={o.url} target="_blank" rel="noreferrer">{o.owner}/{o.repo}</a>{o.path && o.path !== '.' ? `, folder ${o.path}` : ''}, version {o.sha?.slice(0, 10)}.
            {news && (news.upToDate ? ' It is up to date.' : <> There is a newer version. <a href={news.compareUrl} target="_blank" rel="noreferrer">See what changed</a>, then <Link href="/agents?tab=skills&view=import">import it again</Link>.</>)}
          </Note>
        )}
        <section><h3 className={s.h3}>Used by</h3>{k.usedBy?.length ? <div className={s.chips}>{k.usedBy.map((a) => <Link key={a} className={s.chipLink} href={`/agents/${a}`}>{agentTitle(a)}</Link>)}</div> : <p className={s.quiet}>No agent loads it by itself. Choose it in an agent, under “Skills and rules”.</p>}</section>
        <section>
          <h3 className={s.h3}>Files</h3>
          {!files.data ? (files.error ? <ErrorState error={files.error} onRetry={files.reload} /> : <Skeleton rows={2} />) : (
            <ul className={s.files}>{files.data.map((f) => <li key={f.path}><button type="button" className={s.textButton} onClick={() => setFile({ path: f.path })}>{f.path}</button><small>{size(f.size)}</small>{!k.readOnly && TEXT.test(f.path) && <Button size="sm" onClick={() => setFile({ path: f.path, edit: true })} aria-label={`Edit ${f.path}`}>Edit</Button>}</li>)}</ul>
          )}
          <p className={s.after}>{SOURCE[k.source]?.[1]}.</p>
        </section>
      </div>
      {file && <FileDrawer path={file.path} edit={file.edit} load={() => api.get(`/api/skills/file?${qs({ id: k.id, path: file.path })}`)} onClose={() => setFile(null)}
        onSave={file.edit ? async (content) => { await api.put('/api/skills/file', { id: k.id, path: file.path, content }); toast(`${file.path} saved.`); reload(); files.reload(); } : undefined} />}
      {ask && <Confirm danger busy={busy === 'remove'} title={`Remove ${k.name}?`} text="It moves to .studio/trash." confirmLabel="Remove skill" onConfirm={remove} onClose={() => setAsk(false)}>{k.usedBy?.length > 0 && <Note tone="turn" title={`${count(k.usedBy.length, 'agent')} will lose it`}>{k.usedBy.map(agentTitle).join(', ')}</Note>}</Confirm>}
    </>
  );
}
