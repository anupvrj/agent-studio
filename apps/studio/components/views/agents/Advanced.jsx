'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import { Button, Checkbox, Confirm, Drawer, Field, Input, Note, Select, Skeleton, refreshApi, useApi, useToast } from '@/components/kit';
import { useMeta } from '@/components/Shell';
import { api } from '@/lib/api';
import { agentTitle, refOf } from '@/lib/agents';
import { count } from '@/lib/ago';
import { GUARDS, MODES } from './data';
import { Lines } from './parts';
import s from './Agents.module.css';

const COLOR = { red: 'Red', blue: 'Blue', green: 'Green', yellow: 'Yellow', purple: 'Purple', orange: 'Orange', pink: 'Pink', cyan: 'Cyan' };

export default function Advanced({ a, set, isNew, name, users }) {
  const [open, setOpen] = useState(false); const [file, setFile] = useState(false); const [ask, setAsk] = useState(false); const [busy, setBusy] = useState(false);
  const meta = useMeta(); const router = useRouter(); const toast = useToast(); const limits = useApi('/api/settings').data?.permissionInfo;
  const bash = a.tools.includes('Bash'); const claude = refOf(a).startsWith('claude-');
  // The exact words of the Studio about what commands can get around, from the same place as Settings.
  const shell = limits?.send?.limits?.match(/An agent that may run commands.*$/s)?.[0] || 'An agent that may run commands on your computer can do things the Studio can not check. Allow them only for agents you trust.';
  const groups = [...new Set((meta?.toolChoices || []).map((t) => t.group))];
  const remove = async () => {
    setBusy(true);
    try { await api.del(`/api/agents/${encodeURIComponent(name)}`); refreshApi('/api/agents'); toast(`${agentTitle(name)} removed. The file is in .studio/trash.`); router.push('/agents'); } catch (e) { toast(e.message, 'error'); setBusy(false); }
  };
  const warn = bash && <Note tone="turn" title={a.bashAllow.length ? `This agent may run ${count(a.bashAllow.length, 'kind')} of command on your computer` : 'This agent may run any command on your computer'} action={open ? undefined : <Button onClick={() => setOpen(true)}>Change</Button>}>{shell}</Note>;
  return (
    <section className={s.advanced}>
      {!open && warn}
      <button type="button" className={s.fold} aria-expanded={open} onClick={() => setOpen(!open)}><span><h2>Advanced</h2><small>Tools, commands, limits and the agent’s file</small></span><ChevronDown size={18} className={open ? s.up : ''} aria-hidden /></button>
      {open && (
        <div className={s.advBody}>
          <section>
            <h3>Tools</h3><p className={s.hint}>Only ticked tools can be used in a project.</p>
            <div className={s.tools}>
              {groups.map((g) => (
                <div key={g} role="group" aria-label={g}><h4>{g}</h4>{meta.toolChoices.filter((t) => t.group === g).map((t) => <Checkbox key={t.id} checked={a.tools.includes(t.id)} label={t.label} hint={t.id === 'Bash' ? 'Use with care' : undefined} onChange={(on) => set('tools')(on ? [...a.tools, t.id] : a.tools.filter((x) => x !== t.id))} />)}</div>
              ))}
              {!meta && <Skeleton lines={4} />}
            </div>
          </section>
          {bash && (
            <section className={s.stack}>
              {warn}
              <div><h3>Commands it may run</h3><p className={s.hint}>For example <code>ffmpeg *</code> or <code>npx hyperframes *</code>. {a.bashAllow.length ? 'Simple reading commands are always added.' : 'The list is empty, so every command is allowed.'}</p></div>
              <Lines mono label="A command it may run" value={a.bashAllow} onChange={set('bashAllow')} placeholder="ffmpeg *" />
            </section>
          )}
          <div className={s.columnsEven}>
            <Field label="How it asks" hint={MODES[a.permissionMode]?.[1]}><Select width="100%" value={a.permissionMode} onChange={set('permissionMode')} options={(meta?.permissionModes || [a.permissionMode]).map((m) => ({ value: m, label: MODES[m]?.[0] || m, hint: MODES[m]?.[1] }))} /></Field>
            <Field label="Most turns" hint="Stops the agent after this many turns. Empty means no limit."><Input type="number" min="1" inputMode="numeric" value={a.maxTurns} onChange={set('maxTurns')} placeholder="No limit" /></Field>
          </div>
          {a.permissionMode === 'bypassPermissions' && <Note tone="bad" title="This switches every safety check off">One bad web page or file could then steer the agent. Choose “Edit files freely” instead.</Note>}
          <section>
            <h3>Limits in words</h3><p className={s.hint}>Written into the agent’s instructions. The ticks above are what really stops a tool.</p>
            <Lines label="A limit" value={a.guardrails} onChange={set('guardrails')} placeholder="Never…" />
            <div className={`${s.chips} ${s.gap}`}>{GUARDS.filter((g) => !a.guardrails.includes(g)).map((g) => <button key={g} type="button" className={s.idea} onClick={() => set('guardrails')([...a.guardrails, g])}>+ {g}</button>)}</div>
          </section>
          {claude && <Account value={a.extraTools} onChange={set('extraTools')} />}
          <div className={s.columnsEven}>
            <section><h3>Extra tools</h3><p className={s.hint}>One tool, <code>mcp__server__tool</code>, or a whole server, <code>mcp__server__*</code>.</p><Lines mono label="An extra tool" value={a.extraTools} onChange={set('extraTools')} placeholder="mcp__server__tool" /></section>
            <section><h3>Blocked tools</h3><p className={s.hint}>This agent may never use these, whatever else is set.</p><Lines mono label="A blocked tool" value={a.disallowedTools} onChange={set('disallowedTools')} placeholder="WebFetch" /></section>
          </div>
          <div className={s.columnsEven}>
            <Field label="Colour" hint="How Claude Code shows it in a terminal."><Select width="100%" value={a.color} onChange={set('color')} options={(meta?.colors || ['']).map((c) => ({ value: c, label: COLOR[c] || 'None' }))} /></Field>
          </div>
          <div className={s.endRow}>
            <div><b>The agent’s file</b><p>Exactly what is saved, in <code>.claude/agents/{a.name || 'name'}.md</code>. Claude Code can use it too.</p></div>
            <Button onClick={() => setFile(true)}>Show the file</Button>
          </div>
          {!isNew && <div className={s.endRow}><div><b>Remove this agent</b><p>The file moves to .studio/trash. Finished work stays.</p></div><Button kind="danger" onClick={() => setAsk(true)}>Remove</Button></div>}
        </div>
      )}
      {file && <File a={a} onClose={() => setFile(false)} />}
      {ask && <Confirm danger busy={busy} title={`Remove ${agentTitle(name)}?`} text="Its file moves to .studio/trash, so you can still get it back by hand." confirmLabel="Remove agent" onConfirm={remove} onClose={() => setAsk(false)}>{users.length > 0 && <Note tone="turn" title={`${count(users.length, 'workflow')} will need another agent`}>{users.map((u) => u.name).join(', ')}</Note>}</Confirm>}
    </section>
  );
}

function File({ a, onClose }) {
  const [d, setD] = useState(null); const [bad, setBad] = useState('');
  useEffect(() => { api.post('/api/agents/preview', { agent: a }).then(setD).catch((e) => setBad(e.message)); }, [a]);
  return (
    <Drawer title="The agent’s file" sub={`.claude/agents/${a.name || 'name'}.md, as it is after saving`} width={720} onClose={onClose}>
      {bad ? <Note tone="bad" title="Could not show the file">{bad}</Note> : !d ? <Skeleton lines={10} /> : <div className={s.stack}><pre className={s.file}>{d.markdown}</pre><div><h3 className={s.h3}>Allowed in a project</h3><p className={s.mono}>{d.allowedTools.join(', ') || 'No tools'}</p></div></div>}
    </Drawer>
  );
}

/** Connectors from claude.ai and Claude Code. Asking for them takes about 20 seconds the first time, so only on request. */
function Account({ value, onChange }) {
  const [ask, setAsk] = useState(false); const { data, error, loading, reload } = useApi(ask ? '/api/connectors' : null);
  const list = (data?.connectors || []).filter((c) => c.status === 'connected' || value.some((v) => v.startsWith(c.toolPrefix)));
  return (
    <section>
      <h3>From your Claude account</h3>
      <p className={s.hint}>Connectors of claude.ai and Claude Code. They work only while this agent runs on Claude. The apps above work with every model.</p>
      {!ask ? <Button onClick={() => setAsk(true)}>Look them up</Button>
        : loading ? <p className={s.quiet} role="status">Asking Claude Code. The first time takes about 20 seconds.</p>
          : error || data?.error ? <Note tone="bad" title="Could not read the connectors" action={<Button onClick={reload}>Try again</Button>}>{String(error?.message || data.error).split('\n').find((l) => /error|:/i.test(l) && l.length > 12)?.slice(0, 200)}</Note>
            : !list.length ? <p className={s.quiet}>Nothing is connected there. <Link href="/apps">Connect an app here instead</Link></p>
              : <div className={s.tools}>{list.map((c) => <Checkbox key={`${c.scope}:${c.name}`} label={c.name} hint={c.status === 'connected' ? 'All its tools' : 'Not connected now'} checked={value.includes(c.tools)} onChange={(on) => onChange(on ? [...value, c.tools] : value.filter((v) => v !== c.tools))} />)}</div>}
    </section>
  );
}
