'use client';
import React, { useState } from 'react';
import { Button, Dialog, ErrorState, Skeleton, Tile, useApi, useToast } from '@/components/kit';
import { api } from '@/lib/api';
import { connectionsChanged } from './Connections';
import { agentTitle } from '@/lib/agents';
import { isKey } from './connections';
import s from './AiModels.module.css';

const SHOW = 5;
const WHAT = { step: 'Step', agent: 'Agent', automation: 'Automation' };
const then = (x, name) => (x.then === 'backup' ? 'Will use its backup' : x.then === 'left-out' ? `Will leave ${name} out` : x.asksFirst ? 'Will ask you before it uses its paid backup' : 'Will wait for you');

/** What really stops or switches when this account goes, asked from the engine at that moment. */
export function SignOut({ c, onClose }) {
  const toast = useToast();
  const { data, error, loading, reload } = useApi(c.old ? null : `/api/connections/${c.id}/impact`);
  const [busy, setBusy] = useState(false); const [all, setAll] = useState(false);
  const key = isKey(c) || (c.id === 'gemini' && /key/i.test(c.account || ''));
  // One sign-in for the Studio and Claude Code: signing out reaches further than the Studio, so stopping comes first.
  const shared = c.id === 'claude-plan' && c.place !== 'separate'; const canStop = shared && 'stopped' in c;
  const text = shared ? 'This also signs out Claude Code on this computer, in your terminal and other tools.'
    : c.id === 'claude-plan' ? 'Only Agent Studio signs out. Claude Code on this computer stays signed in.'
    : c.id === 'codex-plan' ? 'Only Agent Studio signs out. Your Codex app stays signed in, and Claude and OpenRouter are not affected.'
      : key ? 'The key is removed from this computer. Your settings and your other connections are kept.' : 'Your settings and your other connections are kept.';
  const go = async (how, done) => {
    setBusy(how);
    try { const r = await api.post(`/api/connections/${c.id}/${how}`); toast(done || r.hint || (key ? 'Key removed.' : `Signed out of ${c.name}.`)); connectionsChanged(); onClose(); }
    catch (e) { toast(e.message, 'error'); setBusy(false); }
  };
  // What waits comes first: that is what the person has to know.
  const list = [...(data || [])].sort((a, b) => (a.then === 'wait' ? 0 : 1) - (b.then === 'wait' ? 0 : 1));
  const rows = all ? list : list.slice(0, SHOW);
  return (
    <Dialog title={key ? `Remove the ${c.name}${/key$/i.test(c.name) ? '' : ' key'}?` : `Sign out of ${c.name}?`} sub={text} onClose={onClose}
      footer={<><Button onClick={onClose} data-autofocus>Cancel</Button>
        <Button kind={shared ? 'danger' : 'primary'} busy={busy === 'signout'} disabled={!!busy} onClick={() => go('signout')}>{key ? 'Remove key' : shared ? 'Sign out everywhere' : `Sign out of ${c.name}`}</Button></>}>
      {canStop && (
        <div className={s.choice}>
          <div><b>Only want the Studio to stop?</b><span>Agents stop using Claude. Your sign-in stays, and you can start again with one click.</span></div>
          <Button kind="primary" busy={busy === 'stop'} disabled={!!busy} onClick={() => go('stop', 'The Studio no longer uses Claude. Your sign-in is unchanged.')}>Stop using Claude in the Studio</Button>
        </div>
      )}
      {list.length > 0 && canStop && <h3 className={s.impactHead}>Either way, this changes</h3>}
      {error && !data ? <ErrorState error={error} onRetry={reload} title="Could not check what uses it" /> : loading && !data && !c.old ? <Skeleton rows={2} />
        : list.length ? (
          <ul className={s.impact}>
            {rows.map((x) => (
              <li key={`${x.type}/${x.id}`}>
                <div><b>{x.type === 'agent' ? agentTitle(x.name) : x.name}</b><span>{WHAT[x.type] ? `${WHAT[x.type]}. ` : ''}{then(x, c.name)}</span></div>
                {x.backup && <span className={s.via}><Tile letter={x.backup.letter} size="sm" />{x.backup.name}</span>}
              </li>
            ))}
            {list.length > SHOW && <li><button type="button" className={s.textButton} onClick={() => setAll(!all)}>{all ? 'Show less' : `Show ${list.length - SHOW} more`}</button></li>}
          </ul>
        ) : <p className={s.none}>Nothing uses it right now.</p>}
    </Dialog>
  );
}
