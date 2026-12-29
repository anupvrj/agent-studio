'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { CreditCard, FileText, Pencil, Send, Share2 } from 'lucide-react';
import { Button, Card, ErrorState, Note, Row, Select, Skeleton, Status, useApi } from '@/components/kit';
import Approval from '@/components/views/home/Approval';
import { count } from '@/lib/ago';
import { agentWords } from '@/lib/automation';
import { useLiveApi } from '@/lib/live';
import { ago } from '@/lib/words';
import s from './Settings.module.css';

const GROUPS = [['In your studio', [['read', FileText, 'Only from apps you turned on'], ['draft', Pencil, 'Scripts, designs, email drafts']]], ['Outside your studio', [['send', Send, 'Comments and messages in your apps'], ['publish', Share2, 'Posts on your channels'], ['spend', CreditCard, 'HeyGen, ElevenLabs, paid AI models']]]];
export const CHOICE = { allow: 'Allow', ask: 'Ask me first', never: 'Never' };
const SAID = { allow: 'Agents may do this without asking.', ask: 'Agents ask you first.', never: 'Agents may never do this.' };
const SHELL = /\s*Commands an agent runs on your computer stay in a sandbox:.*$/s; // the same words end every limit; they are said once, below

export const permissionOptions = (info) => info.choices.map((c) => ({ value: c, label: CHOICE[c] }));
/** What agents may do: one line for each kind of action. Also used by the first start. */
export function PermissionRows({ d, save }) {
  return GROUPS.map(([name, rows], i) => (
    <React.Fragment key={name}>
      {i > 0 && <h3 className={s.part}>{name}</h3>}
      {rows.map(([k, Icon, sub]) => {
        const info = d.permissionInfo[k]; const own = info.limits.replace(SHELL, '');
        return (
          <Row key={k} icon={<span className={s.icon}><Icon size={18} strokeWidth={1.75} aria-hidden /></span>} title={info.label}
            sub={<>{sub}<details className={s.covers}><summary aria-label={`What “${info.label}” covers`}>What this covers</summary><p>{own}</p>{info.note && <p>Sending always waits for your OK, so this can not be set to “Allow”.</p>}</details></>}>
            <span className={s.pick}><Select width="100%" label={info.label} value={d.permissions[k]} options={permissionOptions(info)} onChange={(v) => save({ permissions: { [k]: v } }, `${info.label}: ${SAID[v]}`)} /></span>
          </Row>
        );
      })}
    </React.Fragment>
  ));
}

export default function Permissions({ d, save }) {
  const guard = useApi('/api/guard');
  return (
    <>
      <Card band title={GROUPS[0][0]} className={s.group}>
        <PermissionRows d={d} save={save} />
        <p className={s.foot}><b>{d.permissionOther.label}.</b> {d.permissionOther.text} These choices apply to every agent.</p>
      </Card>
      {guard.data ? <Commands g={guard.data} /> : guard.error ? <Card><ErrorState error={guard.error} onRetry={guard.reload} title="The agents did not load" /></Card> : <Skeleton height={180} />}
      <Recent />
    </>
  );
}

// ---------- agents that run commands ----------
function Commands({ g }) {
  const all = useApi('/api/agents'); const [more, setMore] = useState(false); const n = g.agents.length; const others = all.data ? all.data.length - n : null;
  const free = g.agents.filter((a) => !a.fenced); const list = more ? g.agents : g.agents.slice(0, 6);
  return (
    <Card band title="Agents that run commands on your computer" className={s.group}>
      {free.length > 0 && <div className={s.inside}><Note tone="turn" title={free.length === n ? 'There is no sandbox here' : `${count(free.length, 'agent works', 'agents work')} without a sandbox`}>{g.sandbox.why ? `${g.sandbox.why} ` : ''}Their commands can reach your files and other programs. The Studio does not give {free.length === 1 ? 'it' : 'them'} tools that send, publish or use credits.</Note></div>}
      {n > free.length && <div className={s.inside}><p className={s.text}>Their commands run in a sandbox. There they can write only in the project folder, a temporary folder and, for a few agents, the library. They can not read your keys, answer requests for you or change these settings.</p>
        <p className={s.text}>They can use the internet, and the Studio can not check what a command sends there. They can also read other files on this computer.</p></div>}
      {!n ? <p className={s.foot}>No agent can run commands.</p> : <ul className={s.list}>{list.map((a) => (
        <li key={a.name}><span><Link href={`/agents/${encodeURIComponent(a.name)}`}>{agentWords(a.name)}</Link>{a.localPorts && <><br /><small>May use programs that run on this computer, to check and render videos.</small></>}</span><Status tone={a.fenced ? 'ok' : 'turn'}>{a.fenced ? 'In a sandbox' : 'No sandbox'}</Status></li>))}</ul>}
      {n > 6 && <div className={s.more}><Button size="sm" kind="ghost" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Show fewer' : `Show all ${n}`}</Button></div>}
      {others > 0 && <p className={s.foot}>{n ? `The other ${count(others, 'agent')} can not run commands.` : `All ${others} agents work without commands.`} You choose this on each agent’s page.</p>}
    </Card>
  );
}

// ---------- requests ----------
const END = { done: ['ok', 'Allowed once'], running: ['work', 'Doing it now'], failed: ['bad', 'It did not work'], denied: ['off', 'Not allowed'], expired: ['off', 'Too late'], cancelled: ['off', 'Project stopped'], unknown: ['turn', 'Not sure it happened'] };
function Recent() {
  const { data, error, reload } = useLiveApi('/api/approvals', ['approval']); const [n, setN] = useState(8); const [hidden, setHidden] = useState([]);
  if (!data) return error ? <Card><ErrorState error={error} onRetry={reload} title="The requests did not load" /></Card> : <Skeleton height={120} />;
  const open = data.open.filter((a) => !hidden.includes(a.id));
  return (
    <Card band title="Requests from agents" className={s.group}>
      {open.length > 0 && <div className={s.inside}>{open.map((a) => <Approval key={a.id} a={a} onChange={reload} onHide={(id) => setHidden((l) => [...l, id])} />)}</div>}
      {data.recent.length > 0 ? <ul className={s.list} aria-label="Answered requests">{data.recent.slice(0, n).map((a) => { const [tone, text] = END[a.status] || ['off', a.status]; return <li key={a.id}><span>{a.what}<br /><small>{[a.projectTitle, a.agent && agentWords(a.agent), ago(a.decidedAt || a.createdAt)].filter(Boolean).join(', ')}</small></span><Status tone={tone}>{text}</Status></li>; })}</ul>
        : !open.length && <p className={s.foot}>{data.open.length ? 'The hidden request still waits. It is on Home, and here when you load the page again. ' : 'Nothing yet. '}When an agent wants to do something you set to “Ask me first”, it shows here and on Home.</p>}
      {data.recent.length > n && <div className={s.more}><Button size="sm" kind="ghost" onClick={() => setN(n + 20)}>Show more</Button></div>}
    </Card>
  );
}
