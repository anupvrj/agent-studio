'use client';
import React, { useState } from 'react';
import { Button, Checkbox, Dialog, Note, Search, Skeleton, refreshApi, useApi } from '@/components/kit';
import { api } from '@/lib/api';
import { count } from '@/lib/ago';
import { agentTitle } from '@/lib/agents';
import s from './Apps.module.css';

/** Chips of the agents that may use an app, and a dialog to change them. It writes the agent's own `apps` list. */
export function AgentsWithAccess({ appId, appName }) {
  const { data, error, reload } = useApi('/api/agents');
  const [open, setOpen] = useState(false);
  const mine = (data || []).filter((a) => a.apps?.includes(appId));
  return (
    <section>
      <h3 className={s.h3}>Agents with access</h3>
      {!data ? (error ? <p className={s.bad}>{error.message} <Button size="sm" onClick={reload}>Try again</Button></p> : <Skeleton lines={1} height={30} />) : (
        <div className={s.chips}>
          {mine.map((a) => <span key={a.name} className={s.chip} title={a.description}>{agentTitle(a.name)}</span>)}
          {!mine.length && <span className={s.quiet}>No agent uses it yet.</span>}
          <Button kind="ghost" size="sm" onClick={() => setOpen(true)} aria-label={`Change which agents may use ${appName}`}>Change</Button>
        </div>
      )}
      {open && <Pick agents={data} mine={mine.map((a) => a.name)} appId={appId} appName={appName} onClose={() => setOpen(false)} />}
    </section>
  );
}

function Pick({ agents, mine, appId, appName, onClose }) {
  const [on, setOn] = useState(mine); const [q, setQ] = useState(''); const [busy, setBusy] = useState(false); const [bad, setBad] = useState('');
  const changed = agents.filter((a) => on.includes(a.name) !== mine.includes(a.name));
  const outside = changed.filter((a) => a.builtOutside || a.editedOutside);
  const words = q.trim().toLowerCase(); const list = agents.filter((a) => !words || `${a.name} ${a.description}`.toLowerCase().includes(words));
  const save = async () => {
    setBusy(true); setBad(''); let done = 0;
    try {
      for (const x of changed) {
        const a = await api.get(`/api/agents/${encodeURIComponent(x.name)}`); // the newest file, not the one from when this opened
        await api.post('/api/agents', { previousName: a.name, agent: { ...a, apps: on.includes(a.name) ? [...new Set([...(a.apps || []), appId])] : (a.apps || []).filter((y) => y !== appId) } }); done += 1;
      }
      onClose();
    } catch (e) { setBad(`${done ? `${count(done, 'agent')} changed, then: ` : ''}${e.message}`); setBusy(false); }
    refreshApi('/api/agents'); refreshApi('/api/google');
  };
  return (
    <Dialog title={`Who may use ${appName}?`} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" busy={busy} disabled={!changed.length} onClick={save}>Save</Button></>}>
      <div className={s.stack}>
        {agents.length > 8 && <Search value={q} onChange={setQ} placeholder="Search agents" width="100%" />}
        <div className={s.pickList}>
          {list.map((a) => <Checkbox key={a.name} checked={on.includes(a.name)} onChange={(v) => setOn(v ? [...on, a.name] : on.filter((x) => x !== a.name))} label={agentTitle(a.name)} hint={a.goal || a.description} />)}
          {!list.length && <p className={s.quiet}>No agent matches.</p>}
        </div>
        {outside.length > 0 && <Note tone="turn" title={`${outside.map((a) => agentTitle(a.name)).join(', ')} was written outside the Studio`}>Saving writes the agent file again in the Studio’s own form. Its words are kept.</Note>}
        {bad && <Note tone="bad" title="Not everything was saved">{bad}</Note>}
      </div>
    </Dialog>
  );
}
