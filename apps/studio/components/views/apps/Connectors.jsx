'use client';
import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button, Confirm, Dialog, ErrorState, Field, Input, Note, Radio, Skeleton, Status, Table, useApi, useToast } from '@/components/kit';
import { useStudio } from '@/components/Shell';
import { api } from '@/lib/api';
import { ago } from '@/lib/ago';
import s from './Apps.module.css';

const WHERE = { account: 'Claude account', user: 'This computer', project: 'This project', local: 'This computer', plugin: 'A Claude plugin' };
const SAY = { connected: ['ok', 'Connected'], 'needs-auth': ['turn', 'Needs sign-in'], failed: ['bad', 'Not working'], pending: ['work', 'Waiting'], 'not-configured': ['off', 'Not set up'] };
const bare = (u) => String(u || '').replace(/\/$/, '');

/** Connectors of the person's own Claude account. They only help agents that run on Claude, so they come last and load when asked: the check starts every server and takes up to 30 seconds. */
export function Connectors() {
  const toast = useToast(); const { connections } = useStudio();
  const [open, setOpen] = useState(false); const [adding, setAdding] = useState(false); const [gone, setGone] = useState(null);
  const { data, error, reload, setData } = useApi(open ? '/api/connectors' : null);
  const [checking, setChecking] = useState(false); const [job, setJob] = useState(null); const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const claude = connections.list?.find((c) => c.id === 'claude-plan')?.status === 'ready';
  const fresh = async () => { setChecking(true); try { setData(await api.get('/api/connectors?fresh=1')); } catch (e) { toast(e.message, 'error'); } setChecking(false); };
  const follow = (id) => {
    const tick = async () => {
      try { const j = await api.get(`/api/account/jobs/${id}`); setJob(j); if (!j.done) { timer.current = setTimeout(tick, 1200); return; } if (j.ok) { toast('Done.'); setJob(null); } fresh(); }
      catch (e) { toast(e.message, 'error'); setJob(null); }
    };
    tick();
  };
  const add = async (body) => { const r = await api.post('/api/connectors/add', body); setAdding(false); follow(r.id); };
  const remove = async () => { try { const r = await api.post('/api/connectors/remove', { name: gone.name, scope: gone.scope }); follow(r.id); } catch (e) { toast(e.message, 'error'); } setGone(null); };
  const running = job && !job.done;
  return (
    <section className={s.connectors} aria-labelledby="con-h">
      <button type="button" className={s.fold} aria-expanded={open} onClick={() => setOpen(!open)}><span><h2 id="con-h">From your Claude account</h2><span>Connectors you added in Claude. Only agents that run on Claude can use them.</span></span><ChevronDown size={18} strokeWidth={1.75} className={open ? s.up : ''} aria-hidden /></button>
      {open && (
        <div className={s.stack}>
          <div className={s.line}><Button size="sm" busy={checking} disabled={!claude || !data} onClick={fresh}>{checking ? 'Checking' : 'Check again'}</Button><Button size="sm" disabled={!claude || running} onClick={() => setAdding(true)}>Add connector</Button><span className={s.quiet}>{!claude ? 'Sign in to Claude first.' : checking || (!data && !error) ? 'This takes about 20 seconds.' : data?.checkedAt ? `Checked ${ago(data.checkedAt)}` : ''}</span></div>
          {job && <Note tone={job.done && !job.ok ? 'bad' : 'info'} title={job.done ? 'That did not work' : 'Claude Code is working on it'} action={running ? <Button size="sm" onClick={() => api.post(`/api/account/jobs/${job.id}/cancel`).catch(() => {})}>Cancel</Button> : <Button size="sm" onClick={() => setJob(null)}>Close</Button>}>
            {job.lines?.slice(-3).join(' ')}{running && job.links?.[0] && <> <a href={job.links[0]} target="_blank" rel="noreferrer">Open the sign-in page</a></>}</Note>}
          {error && !data ? <ErrorState error={error} onRetry={reload} title="Could not read your connectors" /> : !data ? <Skeleton rows={4} /> : (
            <>
              {data.error && <Note tone="bad" title="Claude Code reported a problem">{data.error}</Note>}
              <Table label="Connectors from your Claude account" rows={data.connectors} rowKey={(c) => `${c.scope}:${c.name}`} empty={<p className={s.quiet}>No connectors yet.</p>} columns={[
                { key: 'name', label: 'Name', render: (c) => <span className={s.cName} title={c.tools}><b>{c.name}</b><small>{c.target}</small></span> },
                { key: 'scope', label: 'Comes from', width: 170, render: (c) => WHERE[c.scope] || c.scope },
                { key: 'status', label: 'Status', width: 170, render: (c) => { const [t, w] = SAY[c.status] || ['off', c.status]; return <Status tone={t} title={c.detail || undefined}>{w}</Status>; } },
                { key: 'go', label: 'Actions', hideLabel: true, width: 110, align: 'right', render: (c) => (['user', 'project', 'local'].includes(c.scope) ? <Button size="sm" disabled={running} onClick={() => setGone(c)} aria-label={`Remove ${c.name}`}>Remove</Button> : null) }]} />
              <p className={s.quiet}>Remove connectors of your Claude account at claude.ai, Settings, Connectors. If one needs a sign-in, run <code>/mcp</code> in Claude Code.</p>
            </>
          )}
        </div>
      )}
      {adding && <Add have={(data?.connectors || []).map((c) => bare(c.target))} onAdd={add} onClose={() => setAdding(false)} />}
      {gone && <Confirm danger title={`Remove ${gone.name}?`} text="Agents on Claude lose its tools, and so does Claude Code on this computer." confirmLabel="Remove" onConfirm={remove} onClose={() => setGone(null)} />}
    </section>
  );
}

function Add({ have, onAdd, onClose }) {
  const { data: presets } = useApi('/api/connectors/presets');
  const [pick, setPick] = useState('own'); const [name, setName] = useState(''); const [url, setUrl] = useState(''); const [scope, setScope] = useState('account'); const [bad, setBad] = useState(''); const [busy, setBusy] = useState(false);
  const p = presets?.find((x) => x.id === pick);
  const save = async (e) => { e?.preventDefault(); setBusy(true); setBad(''); try { await onAdd(p ? { name: scope === 'user' ? p.id : p.name, url: p.url, scope } : { name, url, scope }); } catch (x) { setBad(x.message); setBusy(false); } };
  return (
    <Dialog title="Add a Claude connector" sub="For agents on Claude only. If the app is on this page, connect it there instead, so every AI can use it." onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" busy={busy} disabled={!p && (!name.trim() || !url.trim())} onClick={save}>Add connector</Button></>}>
      <form onSubmit={save} className={s.stack}>
        <Radio label="Connector" value={pick} onChange={setPick} options={[...(presets || []).map((x) => ({ value: x.id, label: x.name, hint: have.includes(bare(x.url)) ? 'Already added' : x.cost, disabled: have.includes(bare(x.url)) })), { value: 'own', label: 'Another one' }]} />
        {!p && <><Field label="Name"><Input value={name} onChange={setName} maxLength={48} /></Field><Field label="Address" hint="It starts with https://"><Input value={url} onChange={setUrl} inputMode="url" spellCheck={false} /></Field></>}
        <Radio label="Where" row value={scope} onChange={setScope} options={[{ value: 'account', label: 'My Claude account' }, { value: 'user', label: 'This computer only' }]} />
        {bad && <Note tone="bad" title="Not added">{bad}</Note>}
        <p className={s.quiet}>Only add servers you trust.</p>
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
