'use client';
import React, { useState } from 'react';
import { Button, Card, Confirm, Dialog, ErrorState, Field, Input, Row, Skeleton, Soon, refreshApi, useApi, useToast } from '@/components/kit';
import { api } from '@/lib/api';
import { ago } from '@/lib/words';
import s from './Settings.module.css';

const low = (t) => (/^(Now|Yesterday)$/.test(t) ? t.toLowerCase().replace('now', 'just now') : t);

/** The owner's account on this computer, and the browsers that are signed in with it. */
export default function Account() {
  const me = useApi('/api/login'); const guard = useApi('/api/guard'); const [edit, setEdit] = useState(null); // name | email | password
  const a = me.data?.account;
  if (!a) return me.error ? <Card><ErrorState error={me.error} onRetry={me.reload} title="Your account did not load" /></Card> : <Skeleton height={236} label="Loading your account" />;
  const change = (what) => <Button aria-label={`Change your ${what}`} onClick={() => setEdit(what)}>Change</Button>;
  return (
    <>
      <Card band title="Your account" className={s.group}>
        <Row title="Name" sub={a.name}>{change('name')}</Row>
        <Row title="Email" sub={a.email}>{change('email')}</Row>
        <Row title="Password" sub={`Last changed ${low(ago(a.passwordAt))}`}>{change('password')}</Row>
        <Row title="Sync with the hosted version" sub="When it is ready, you can choose to sync your account and projects."><Soon /></Row>
        <p className={s.foot}>This account stays on this computer. It works without internet and nothing is sent to us.</p>
      </Card>
      {guard.data ? <Browsers list={guard.data.browsers} reload={guard.reload} /> : guard.error ? <Card><ErrorState error={guard.error} onRetry={guard.reload} title="The browsers did not load" /></Card> : <Skeleton height={140} />}
      {edit && <Change what={edit} a={a} onClose={() => setEdit(null)} />}
    </>
  );
}

const TITLE = { name: 'Change your name', email: 'Change your email', password: 'Change your password' };
const SUB = { email: 'You sign in with it. Nothing is sent to this address.', password: 'All other browsers are signed out.' };
function Change({ what, a, onClose }) {
  const toast = useToast(); const [value, setValue] = useState(what === 'password' ? '' : a[what]); const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState({}); const secret = what === 'password'; const mine = secret ? 'newPassword' : what;
  const keep = async (e) => {
    e.preventDefault(); setBusy(true); setErr({});
    try { await api.patch('/api/login', { [mine]: value, ...(what === 'name' ? {} : { password }) }); refreshApi('/api/login'); refreshApi('/api/guard'); toast(secret ? 'Your password is changed.' : `Your ${what} is saved.`); onClose(); }
    catch (x) { setErr({ [x.data?.field || 'password']: x.message, ...(what === 'name' && !x.data?.field ? { name: x.message } : {}) }); setBusy(false); }
  };
  return (
    <Dialog title={TITLE[what]} sub={SUB[what]} onClose={onClose}
      footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" type="submit" form="change-account" busy={busy} disabled={!value || (what !== 'name' && !password)}>Save</Button></>}>
      <form id="change-account" className={s.form} onSubmit={keep}>
        {secret && <input type="text" autoComplete="username" value={a.email} readOnly hidden />}
        {secret && <Field label="Current password" error={err.password}><Input type="password" autoComplete="current-password" value={password} onChange={setPassword} /></Field>}
        <Field label={{ name: 'Name', email: 'Email', password: 'New password' }[what]} error={err[mine]}><Input type={secret ? 'password' : what === 'email' ? 'email' : 'text'} autoComplete={secret ? 'new-password' : what} placeholder={secret ? 'At least 10 characters' : undefined} value={value} onChange={setValue} /></Field>
        {what === 'email' && <Field label="Current password" error={err.password}><Input type="password" autoComplete="current-password" value={password} onChange={setPassword} /></Field>}
      </form>
    </Dialog>
  );
}

function Browsers({ list, reload }) {
  const toast = useToast(); const [ask, setAsk] = useState(null); const [busy, setBusy] = useState(false);
  const sorted = [...list].sort((x, y) => y.here - x.here || y.seen - x.seen);
  const out = async () => {
    setBusy(true);
    try { await api.del(`/api/guard/${ask.id}`); if (ask.here) { window.location.reload(); return; } toast(`${ask.name} is signed out.`); await reload(); setAsk(null); } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };
  return (
    <Card band title="Signed in browsers" className={s.group}>
      {sorted.map((b) => <Row key={b.id} title={b.name} sub={b.here ? 'This browser, active now' : `Last used ${low(ago(b.seen))}`}><Button aria-label={b.here ? 'Sign out of this browser' : `Sign out ${b.name}`} onClick={() => setAsk(b)}>Sign out</Button></Row>)}
      <p className={s.foot}>Only these browsers can open the Studio, approve requests and change settings. One that is not used for 90 days is signed out.</p>
      {ask && <Confirm title={ask.here ? 'Sign out of this browser?' : `Sign out ${ask.name}?`} text={`${ask.here ? 'The Studio closes here' : 'The Studio closes there'} until you sign in again. Agents and automations keep working.`} confirmLabel="Sign out" busy={busy} onConfirm={out} onClose={() => setAsk(null)} />}
    </Card>
  );
}
