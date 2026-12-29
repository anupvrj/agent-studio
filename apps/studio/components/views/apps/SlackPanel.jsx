'use client';
import React, { useState } from 'react';
import { ExternalLink, Lock } from 'lucide-react';
import { AppLogo, Button, Confirm, Drawer, ErrorState, Field, Input, Note, Skeleton, Status, Switch, refreshApi, useApi } from '@/components/kit';
import { api } from '@/lib/api';
import s from './Apps.module.css';

/** Slack: make your own Slack app from a ready link, paste its token, choose one place, get "it is your turn" messages there. */
export function SlackPanel({ onClose }) {
  const { data: k, error, reload, setData } = useApi('/api/slack');
  const [work, setWork] = useState(''); const [token, setToken] = useState(''); const [to, setTo] = useState('');
  const [bad, setBad] = useState({}); const [sent, setSent] = useState(false); const [ask, setAsk] = useState(false); const [again, setAgain] = useState(false);
  const act = async (name, go) => {
    setWork(name); setBad({}); setSent(false);
    try { setData(await go()); refreshApi('/api/apps'); setWork(''); return true; } catch (e) { setBad({ [name]: e.message }); setWork(''); reload(); return false; }
  };
  const saveToken = async (e) => { e.preventDefault(); if (token.trim() && await act('token', () => api.post('/api/slack/token', { token: token.trim() }))) { setToken(''); setAgain(false); } };
  // The first time a place is chosen the messages are turned on with it: that is what this panel is for.
  const savePlace = async (e) => { e.preventDefault(); if (to.trim() && await act('place', () => api.put('/api/slack', { to: to.trim(), ...(k.to ? {} : { on: true }) }))) setTo(''); };
  const test = async () => { if (await act('test', () => api.post('/api/slack/test'))) setSent(true); };
  const off = async () => { if (await act('out', async () => { await api.post('/api/apps/slack/disconnect'); return api.get('/api/slack'); })) setAsk(false); };

  const ready = k?.saved && k.to && !k.ended; const form = k && (!k.saved || k.ended || again);
  return (
    <Drawer title="Slack" icon={<AppLogo id="slack" name="Slack" size="xl" />} onClose={onClose}
      sub={k && <Status tone={k.ended ? 'turn' : ready ? 'ok' : 'off'} pill={k.ended}>{k.ended ? 'Sign-in ended' : ready ? 'Connected' : k.saved ? 'Choose a place' : 'Not connected'}</Status>}
      footerStart={k?.saved && <Button kind="danger" onClick={() => setAsk(true)}>Disconnect</Button>}
      footer={ready && <Button busy={work === 'test'} onClick={test}>Send a test message</Button>}>
      {error && !k ? <ErrorState error={error} onRetry={reload} title="Could not load Slack" /> : !k ? <Skeleton rows={3} height={80} /> : (
        <div className={s.panel}>
          <div aria-live="polite">
            {bad.test || bad.out ? <Note tone="bad" title="That did not work">{bad.test || bad.out}</Note>
              : sent ? <Note tone="ok" title="Sent">Look in Slack for the message from Agent Studio.</Note>
                : k.lastError && !bad.token && !bad.place ? <Note tone="turn" title="The last message was not sent">{k.lastError}</Note> : null}
          </div>
          <section>
            <h3 className={s.h3}>What it does</h3>
            <ul className={s.may}><li>Sends you a message when a project waits for you.</li><li>Writes only to the one place you choose. It can’t read your Slack.</li><li>Agents can’t use it. The message names the project and nothing else from it.</li></ul>
          </section>

          {ready && !again && (
            <section>
              <h3 className={s.h3}>Messages</h3>
              <div className={s.between}><span>Tell me when it is my turn</span><Switch label="Tell me when it is my turn" checked={k.on} disabled={!!work} onChange={(on) => act('on', () => api.put('/api/slack', { on }))} /></div>
              {bad.on && <p className={s.bad} role="alert">{bad.on}</p>}
              <dl className={s.facts}>
                {k.team && <div><dt>Workspace</dt><dd>{k.team}</dd></div>}
                <div><dt>Goes to</dt><dd>{k.kind === 'you' ? 'Your direct messages' : 'A channel'} <span className={s.quiet}>({k.to})</span></dd></div>
              </dl>
            </section>
          )}

          {form && (
            <section>
              <h3 className={s.h3}>Create your Slack app</h3>
              <ol className={s.guide}>
                <li><b>Make the app</b><p>Slack opens with everything filled in. Choose your workspace, then Create.</p><Button href={k.createUrl} target="_blank" rel="noreferrer" iconEnd={ExternalLink}>Create it in Slack</Button>
                  <details className={s.details}><summary>What the app may do</summary><p>One permission, chat:write: send messages as itself.</p><pre>{k.manifest}</pre></details></li>
                <li><b>Install it</b><p>In the app’s settings choose Install App, then Allow. Some workspaces ask an admin first.</p></li>
                <li><b>Paste its bot token here</b><p>You find it in the app’s settings, under OAuth & Permissions. It starts with xoxb-.</p>
                  <form onSubmit={saveToken} className={s.inline}><Field label="Bot token" error={bad.token || null}><Input type="password" value={token} onChange={setToken} autoComplete="off" spellCheck={false} /></Field><Button type="submit" kind="primary" busy={work === 'token'} disabled={!token.trim()}>Check and save</Button></form></li>
              </ol>
              <p className={s.lockLine}><Lock size={16} strokeWidth={1.75} aria-hidden />The token is encrypted on this computer and never shown again.</p>
              {again && !k.ended && <Button kind="ghost" onClick={() => setAgain(false)}>Keep the token I have</Button>}
            </section>
          )}

          {k.saved && !k.ended && !again && (
            <section>
              <h3 className={s.h3}>{k.to ? 'Send them somewhere else' : 'Where should it write to you?'}</h3>
              <form onSubmit={savePlace} className={s.inline}>
                <Field label="Member ID or channel" error={bad.place || null}
                  hint="For direct messages: open your profile in Slack, choose the three dots, then Copy member ID. For a channel: paste its link, and add the app to the channel first.">
                  <Input value={to} onChange={setTo} placeholder={k.to || 'U012AB3CD'} autoComplete="off" spellCheck={false} />
                </Field>
                <Button type="submit" kind={k.to ? 'default' : 'primary'} busy={work === 'place'} disabled={!to.trim()}>Save</Button>
              </form>
              <p className={s.quiet}>Everyone in a channel can read the project’s name. <button type="button" className={s.textButton} onClick={() => setAgain(true)}>Use another token</button></p>
            </section>
          )}
        </div>
      )}
      {ask && <Confirm danger title="Disconnect Slack?" text="The token is removed from this computer and the messages stop. The app stays in your Slack workspace until you remove it there." confirmLabel="Disconnect" busy={work === 'out'} onConfirm={off} onClose={() => setAsk(false)} />}
    </Drawer>
  );
}
