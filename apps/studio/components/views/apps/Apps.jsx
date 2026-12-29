'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { AppLogo, Button, Dialog, Empty, ErrorState, Field, Input, Page, PageHead, Search, Select, Skeleton, Status, Tabs, refreshApi, useApi, useToast } from '@/components/kit';
import { api } from '@/lib/api';
import { useWorkspace } from '@/components/Shell';
import { WorkspaceTile } from '@/components/WorkspaceTile';
import w from '@/components/Workspaces.module.css';
import { GooglePanel } from '../google/GooglePanel';
import { SERVICE_IDS } from '../google/useGoogle';
import { AppPanel } from './AppPanel';
import { SlackPanel } from './SlackPanel';
import { ZernioPanel, ZernioCount } from './ZernioPanel';
import { Connectors } from './Connectors';
import { GROUPS, STATE, groupOf, shortOf, stateOf } from './catalog';
import { useConnect } from './useConnect';
import s from './Apps.module.css';

const SORT = [{ value: 'connected', label: 'Connected first' }, { value: 'name', label: 'By name' }];
const RANK = { connected: 0, busy: 0, ended: 1, error: 1, off: 2 };

export default function Apps() {
  const toast = useToast(); const router = useRouter(); const params = useSearchParams(); const ws = useWorkspace();
  const { data: list, error, reload } = useApi('/api/apps');
  const google = useApi('/api/google');
  const [tab, setTab] = useState('all'); const [q, setQ] = useState(''); const [sort, setSort] = useState('connected');
  const [open, setOpen] = useState(''); const [adding, setAdding] = useState(false);
  // With the panel open the words go inside it: a toast would cover the buttons at its foot.
  const [said, setSaid] = useState(null);
  const { busy, connect, stop } = useConnect(list, (text, tone, id) => (open === id ? setSaid({ text, tone }) : toast(text, tone === 'bad' ? 'error' : undefined)));
  const show = (id) => { setSaid(null); setOpen(id); };

  // Back from an app's sign-in (?connected= or ?error=), or a link to one app (?app=google).
  useEffect(() => {
    const ok = params.get('connected'); const bad = params.get('error'); const app = params.get('app');
    if (!ok && !bad && !app) return;
    if (ok) { refreshApi('/api/apps'); } if (bad) toast(bad, 'error');
    if (app || ok) setOpen(app || ok);
    if (ok) setSaid({ tone: 'ok', text: 'Connected. You can close the other tab.' });
    router.replace('/apps', { scroll: false });
  }, [params, router, toast]);

  const apps = useMemo(() => (list || []).map((a) => ({ ...a, state: busy === a.id ? 'busy' : stateOf(a, google.data) })), [list, google.data, busy]);
  const words = q.trim().toLowerCase();
  const fits = (a) => (tab === 'all' || (tab === 'connected' ? a.connected : groupOf(a) === tab)) && (!words || `${a.name} ${a.description} ${shortOf(a)} ${a.id === 'google' ? SERVICE_IDS.join(' ') : ''}`.toLowerCase().includes(words));
  const own = ['zernio', 'google', 'slack'].map((id) => apps.find((a) => a.id === id)).filter((a) => a && fits(a)); const shown = apps.filter((a) => !a.each && fits(a));
  if (sort === 'name') shown.sort((a, b) => a.name.localeCompare(b.name)); else shown.sort((a, b) => RANK[a.state] - RANK[b.state]);
  const tabs = [{ value: 'all', label: 'All' }, { value: 'connected', label: 'Connected', count: apps.filter((a) => a.connected).length }, ...GROUPS.filter(([id]) => id === 'google' || !list || apps.some((a) => groupOf(a) === id)).map(([value, label]) => ({ value, label }))];
  const current = apps.find((a) => a.id === open);

  return (
    <Page>
      <PageHead title="Apps" actions={<Button icon={Plus} onClick={() => setAdding(true)}>Add custom app</Button>} />
      <Tabs label="Apps" items={tabs} value={tab} onChange={setTab} />
      <div className={s.bar}><Search value={q} onChange={setQ} placeholder="Search apps" className={s.search} /><Select label="Sort" value={sort} onChange={setSort} options={SORT} align="end" /></div>
      {error && !list ? <ErrorState error={error} onRetry={reload} title="Could not load your apps" />
        : !list ? <div className={s.grid}>{[...Array(8)].map((_, i) => <div key={i} className={s.card}><Skeleton lines={4} /></div>)}</div>
          : (
            <>
              {own.length > 0 && <section className={s.own} aria-label={ws.many ? `Only in ${ws.name}` : 'Your accounts'}>
                {ws.many && <><h2 className={w.head}><WorkspaceTile icon={ws.icon} size={28} />Only in {ws.name}</h2><p className={w.headSub}>These accounts belong to this workspace. Each workspace signs in to its own.</p></>}
                <ul className={s.rows}>{own.map((a) => <OwnRow key={a.id} a={a} g={google.data} onOpen={() => show(a.id)} />)}</ul></section>}
              {ws.many && shown.length > 0 && <><h2 className={w.head}>Shared by all workspaces</h2><p className={w.headSub}>One sign-in for all of them.</p></>}
              {shown.length > 0 && <ul className={s.grid}>{shown.map((a) => <AppCard key={a.id} a={a} onOpen={() => show(a.id)} onConnect={() => (a.keyOnly || a.noTools ? show(a.id) : connect(a))} />)}</ul>}
              {!shown.length && !own.length && <Empty title={words ? `No app matches “${q.trim()}”` : 'Nothing connected yet'} text={words ? 'Try another word, or add your own app.' : 'Connect an app and it shows up here.'} action={<Button onClick={() => { setQ(''); setTab('all'); }}>Show all apps</Button>} />}
            </>
          )}
      <Connectors />
      {current && (current.id === 'google' ? <GooglePanel onClose={() => setOpen('')} /> : current.id === 'slack' ? <SlackPanel onClose={() => setOpen('')} />
        : current.id === 'zernio' ? <ZernioPanel a={current} busy={busy === 'zernio'} onConnect={connect} onStop={stop} said={said} setSaid={setSaid} onClose={() => setOpen('')} /> : <AppPanel key={current.id} a={current} busy={busy === current.id} onConnect={connect} onStop={stop} said={said} setSaid={setSaid} onClose={() => setOpen('')} />)}
      {adding && <AddApp onClose={() => setAdding(false)} onAdded={(id) => { setAdding(false); refreshApi('/api/apps'); show(id); }} />}
    </Page>
  );
}

const OWN = { zernio: ['Social channels', 'Instagram, LinkedIn and more, through Zernio'], google: ['Google', 'Gmail, Drive, Calendar, Sheets and YouTube'], slack: ['Slack messages', '“It is your turn”, also on your phone'] };
/** An account that every workspace has of its own. */
function OwnRow({ a, g, onOpen }) {
  const ended = a.state === 'ended'; const [title, text] = OWN[a.id]; const [tone, words] = STATE[a.state];
  const said = !a.connected ? words : a.id === 'google' ? g?.email || `${g?.onCount || 0} of ${SERVICE_IDS.length} on` : a.id === 'zernio' ? <ZernioCount /> : words;
  return (
    <li>
      <AppLogo id={a.id} name={a.name} size="lg" />
      <div className={s.gWords}><h3>{title}</h3><p>{text}</p></div>
      <Status tone={tone} pill={tone === 'turn'}>{said}</Status>
      <Button className={s.go} kind={a.connected && !ended ? 'default' : 'primary'} onClick={onOpen} aria-label={`${ended ? 'Sign in to' : a.connected ? 'Manage' : 'Connect'} ${title}`}>{ended ? 'Sign in' : a.connected ? 'Manage' : 'Connect'}</Button>
    </li>
  );
}

function AppCard({ a, onOpen, onConnect }) {
  const [tone, words] = STATE[a.state]; const [kind, label, go] = a.state === 'ended' ? ['primary', 'Sign in', onConnect] : a.connected || a.state === 'busy' ? ['default', 'Manage', onOpen] : ['primary', 'Connect', onConnect];
  return (
    <li className={s.card}>
      <button type="button" className={s.open} onClick={onOpen}><AppLogo id={a.id} name={a.name} size="lg" /><h3>{a.name}</h3></button>
      <p>{shortOf(a)}</p>
      <div className={s.end}><Status tone={tone} pill={tone === 'turn'}>{words}</Status><Button className={s.go} kind={kind} onClick={go} aria-label={`${label} ${a.name}`}>{label}</Button></div>
    </li>
  );
}

function AddApp({ onClose, onAdded }) {
  const [name, setName] = useState(''); const [url, setUrl] = useState(''); const [bad, setBad] = useState(''); const [busy, setBusy] = useState(false);
  const save = async (e) => { e?.preventDefault(); if (!name.trim() || !url.trim()) return; setBusy(true); setBad(''); try { onAdded((await api.post('/api/apps/custom', { name, url })).id); } catch (x) { setBad(x.message); setBusy(false); } };
  return (
    <Dialog title="Add custom app" sub="Any app with an MCP server. Its maker gives you the address." onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" busy={busy} disabled={!name.trim() || !url.trim()} onClick={save}>Add app</Button></>}>
      <form onSubmit={save} className={s.stack}>
        <Field label="Name"><Input value={name} onChange={setName} maxLength={40} placeholder="Airtable" data-autofocus /></Field>
        <Field label="Address" hint="It starts with https://" error={bad || null}><Input value={url} onChange={setUrl} inputMode="url" placeholder="https://mcp.example.com/mcp" spellCheck={false} /></Field>
        <p className={s.quiet}>Only add servers you trust. An agent with this app can do whatever the server lets it do.</p>
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
