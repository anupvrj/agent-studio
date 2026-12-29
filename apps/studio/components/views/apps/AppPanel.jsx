'use client';
import React, { useState } from 'react';
import { AppLogo, Button, Confirm, Drawer, Field, Input, Note, Status, refreshApi, useApi, useToast } from '@/components/kit';
import { api } from '@/lib/api';
import { ago, count } from '@/lib/ago';
import { AgentsWithAccess } from './AgentsWithAccess';
import { MAY, STATE, stateOf } from './catalog';
import s from './Apps.module.css';

const HOW = { oauth: 'With its own sign-in', apiKey: 'With an API key', claude: 'With its own sign-in' };
const howOf = (a) => (a.viaClaude ? [a.route === 'own' ? 'With its own sign-in' : 'Through your Claude account', a.hasApiKey && (a.keyIsToken ? 'an access token' : 'an API key')].filter(Boolean).join(' and ') : a.keyIsToken && a.method === 'apiKey' ? 'With an access token' : HOW[a.method] || 'Yes');

/** Everything about one app: what it may do, who may use it, the sign-in or the key, a test, and disconnect. */
export function AppPanel({ a, busy, onConnect, onStop, said, setSaid, onClose }) {
  const toast = useToast();
  const [work, setWork] = useState(''); const [tested, setTested] = useState(null); const [ask, setAsk] = useState(false);
  const [key, setKey] = useState(''); const [bad, setBad] = useState(''); const [keyOpen, setKeyOpen] = useState(a.keyOnly && !a.connected);
  const state = busy ? 'busy' : stateOf(a); const [tone, words] = STATE[state];
  const word = a.keyOnly || a.keyIsToken ? 'Access token' : 'API key';
  const changed = () => refreshApi('/api/apps');
  const test = async () => {
    setWork('test'); setTested(null); setSaid(null);
    try { const r = await api.post(`/api/apps/${a.id}/test`); setTested({ ok: true, tools: r.tools || [] }); } catch (e) { setTested({ ok: false, error: e.message }); }
    setWork(''); changed();
  };
  const save = async (e) => {
    e?.preventDefault(); if (!key.trim()) return; setWork('key'); setBad('');
    try { await api.post(`/api/apps/${a.id}/key`, { apiKey: key.trim() }); setKey(''); setKeyOpen(false); setSaid({ tone: 'ok', text: 'Key saved. Agents can use it now.' }); changed(); } catch (x) { setBad(x.message); }
    setWork('');
  };
  const remove = async () => {
    setWork('out');
    try { await (a.custom ? api.del(`/api/apps/custom/${a.id}`) : api.post(`/api/apps/${a.id}/disconnect`)); changed(); setAsk(false); setTested(null); if (a.custom) { toast(`${a.name} removed.`); onClose(); } else setSaid({ tone: 'ok', text: `${a.name} is disconnected.` }); } catch (e) { setAsk(false); setSaid({ tone: 'bad', text: e.message }); }
    setWork('');
  };
  const may = MAY[a.id] || (a.custom ? ['Whatever this app’s server offers. Only connect servers you trust.'] : [a.description]);
  const signIn = a.keyOnly || a.claudeRoute ? null : <Button kind="primary" busy={!!busy} onClick={() => onConnect(a)}>{state === 'ended' ? 'Sign in' : 'Connect'}</Button>;
  const ways = (
      <>
        {a.claudeRoute && <ClaudeWays a={a} busy={busy} onConnect={onConnect} />}
        {a.apiKey && (
          <section>
            {!a.claudeRoute && <h3 className={s.h3}>{word}</h3>}
            {a.claudeRoute && <WayHead n={3} title={a.keyIsToken ? `Use a ${a.name} access token` : `Use an ${a.name} API key`} who="Works with agents on Claude, Codex and Gemini." on={a.hasApiKey} />}
            {a.hasApiKey && !keyOpen ? <p className={s.quiet}>A key is saved. <button type="button" className={s.textButton} onClick={() => setKeyOpen(true)}>Replace it</button></p>
              : !keyOpen ? <Button className={a.claudeRoute ? s.way : undefined} onClick={() => setKeyOpen(true)}>{a.keyIsToken ? 'Use an access token' : 'Use an API key'}</Button>
                : (
                  <form onSubmit={save} className={s.stack}>
                    <Field label={word} hint={`You find it at ${a.apiKey.where.replace(/ > /g, ', ')}.`} error={bad || null}><Input type="password" value={key} onChange={setKey} autoComplete="off" spellCheck={false} /></Field>
                    <p className={s.quiet}>The check is free. The key is encrypted on this computer, is never shown again, and agents can’t read it.{a.id === 'elevenlabs' ? ' The fast voice-over step uses it too.' : ''}</p>
                    <div className={s.line}><Button type="submit" kind={a.keyOnly ? 'primary' : 'default'} busy={work === 'key'} disabled={!key.trim()}>Check and save</Button>{(!a.keyOnly || a.hasApiKey) && <Button kind="ghost" onClick={() => { setKeyOpen(false); setKey(''); setBad(''); }}>Cancel</Button>}</div>
                  </form>
                )}
          </section>
        )}
      </>
  );
  const foot = busy || a.connected || (state === 'ended' && signIn) || signIn;
  return (
    <Drawer title={a.name} sub={<Status tone={tone} pill={tone === 'turn'}>{words}</Status>} icon={<AppLogo id={a.id} name={a.name} size="xl" />} onClose={onClose}
      footerStart={(a.connected || a.custom || state === 'ended') && <Button kind="danger" onClick={() => setAsk(true)}>{a.custom && !a.connected ? 'Remove' : 'Disconnect'}</Button>}
      footer={!foot ? undefined : busy ? <Button onClick={onStop}>Stop waiting</Button> : <>
        {a.connected && <Button busy={work === 'test'} onClick={test}>Test connection</Button>}
        {(!a.connected || state === 'ended') && signIn}
      </>}>
      <div className={s.panel}>
        {said && said.text !== a.lastError && <div role="status"><Note tone={said.tone} title={said.text} /></div>}
        {busy && <Note tone="info" title={`Finish in the ${a.name} tab`}>Sign in there and allow access. This page notices it by itself.</Note>}
        {a.lastError && !busy && <Note tone={state === 'ended' ? 'turn' : 'bad'} title={state === 'ended' ? 'Sign in again' : 'The last try failed'}>{a.lastError}</Note>}
        {tested && !tested.ok && tested.error !== a.lastError && <Note tone="bad" title="The test failed">{tested.error}</Note>}
        {tested?.ok && <Note tone="ok" title={`${a.name} works`}>{tested.tools.length ? `${count(tested.tools.length, 'action')} for agents.` : 'It answered.'}</Note>}
        {!a.connected && a.claudeRoute && ways}
        <section>
          <h3 className={s.h3}>What agents may do</h3>
          <ul className={s.may}>{may.map((x) => <li key={x}>{x}</li>)}</ul>
          {tested?.tools?.length > 0 && <details className={s.details}><summary>All actions</summary><p>{tested.tools.map((t) => String(t).replace(/^.*?__/, '').replace(/_/g, ' ')).join(', ')}</p></details>}
        </section>
        <AgentsWithAccess appId={a.id} appName={a.name} />
        <UsedBy id={a.id} />
        <section>
          <h3 className={s.h3}>Connection</h3>
          <dl className={s.facts}>
            <div><dt>Connected</dt><dd>{a.connected ? howOf(a) : 'No'}</dd></div>
            {a.connected && a.connectedAt && <div><dt>Since</dt><dd>{ago(a.connectedAt)}</dd></div>}
            {a.tools != null && <div><dt>Actions for agents</dt><dd>{a.tools}</dd></div>}
            {a.cost && <div><dt>Cost</dt><dd>{a.cost}</dd></div>}
            {a.custom && <div><dt>Address</dt><dd>{a.url}</dd></div>}
          </dl>
        </section>
        {(a.connected || !a.claudeRoute) && ways}
      </div>
      {ask && <Confirm danger title={a.custom ? `Remove ${a.name}?` : `Disconnect ${a.name}?`} text={`${a.custom ? 'The app and its sign-in are removed from this Studio.' : a.route === 'account' ? `The Studio stops using it${a.hasApiKey ? ' and its key is removed from this computer' : ''}. The connection in your Claude account stays.` : 'Its sign-in and key are removed from this computer.'} Agents can’t use it until you connect it again. Nothing changes at ${a.name}.`} confirmLabel={a.custom ? 'Remove' : 'Disconnect'} busy={work === 'out'} onConfirm={remove} onClose={() => setAsk(false)} />}
    </Drawer>
  );
}

const WayHead = ({ n, title, who, on }) => <><h3 className={s.h3}>{n}. {title}{on && <span className={s.used}><Status tone="ok">In use</Status></span>}</h3><p className={s.quiet}>{who}</p></>;

/** The two ways that go through Claude Code. The key is the third, and the only one other AIs can use. */
function ClaudeWays({ a, busy, onConnect }) {
  const own = a.viaClaude && a.route === 'own'; const acc = a.viaClaude && a.route === 'account';
  const found = useApi(acc ? null : `/api/apps/${a.id}/account`);
  return (
    <>
      <section>
        <WayHead n={1} title={`Sign in to ${a.name}`} who={`Opens ${a.name}’s own sign-in page. Works with agents on Claude.`} on={own} />
        {!own && <Button className={s.way} kind={a.connected ? 'default' : 'primary'} busy={!!busy} onClick={() => onConnect(a)}>Connect</Button>}
      </section>
      <section>
        <WayHead n={2} title="Use your Claude account" who={`The ${a.name} connection you already have at claude.ai. Works with agents on Claude.`} on={acc} />
        {!acc && (found.data?.connected ? <Button className={s.way} disabled={!!busy} onClick={() => onConnect(a, 'account')}>Use the {a.name} connection from your Claude account</Button>
          : <p className={s.quiet} role="status">{found.loading || (!found.data && !found.error) ? 'Looking in your Claude account. This takes about 20 seconds.' : found.data?.found ? 'It is there, but it needs a new sign-in at claude.ai, Settings, Connectors.' : found.data?.known ? `Your Claude account has no ${a.name} connection.` : 'Could not look in your Claude account just now.'}</p>)}
      </section>
    </>
  );
}

/** The workflows whose agents have this app. */
function UsedBy({ id }) {
  const agents = useApi('/api/agents'); const flows = useApi('/api/pipelines');
  if (!agents.data || !flows.data) return null;
  const names = new Set(agents.data.filter((a) => a.apps?.includes(id)).map((a) => a.name));
  const used = flows.data.filter((p) => p.stages?.some((x) => names.has(x.agent)));
  return <section><h3 className={s.h3}>Used by</h3><p className={used.length ? s.text : s.quiet}>{used.length ? `Workflows: ${used.map((p) => p.name || p.id).join(', ')}` : 'No workflow uses it yet.'}</p></section>;
}
