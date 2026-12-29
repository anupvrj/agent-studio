'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Monitor } from 'lucide-react';
import { api } from '@/lib/api';
import { keepKey } from '@/lib/guard';
import { Button, ErrorState, Field, Input, Note, Skeleton } from '@/components/kit';
import Logo from './Logo';
import Onboarding from './views/setup/Onboarding';
import s from './SignIn.module.css';

const enter = ({ key }) => { if (key) keepKey(key); if (/^\/(setup|$)/.test(window.location.pathname)) window.location.assign('/'); else window.location.reload(); };

/**
 * Shown in place of the Studio: create the account, sign in, or set a new password. Creating it and a new password need
 * the code the Studio shows outside the browser. `connected`: this browser was let in before there were accounts, so no code.
 */
export default function SignIn({ connected }) {
  const [view, setView] = useState(connected ? 'create' : null); // create | signin | reset
  const [down, setDown] = useState(null);
  const look = useCallback(() => { setDown(null); api.get('/api/guard/state').then((x) => setView(x.account ? 'signin' : 'create'), setDown); }, []);
  useEffect(() => { if (!connected) look(); }, [connected, look]);
  if (view === 'create' && !connected) return <Onboarding />;
  return (
    <main id="main" className={s.page}>
      <div className={s.all}>
        <span className={s.brand}><Logo />Agent Studio</span>
        <div className={s.box}>
          {down ? <ErrorState error={down} onRetry={look} title="The Studio did not answer" /> : !view ? <Skeleton lines={5} />
            : view === 'signin' ? <Enter /> : <WithCode key={view} reset={view === 'reset'} connected={connected} />}
        </div>
        {view === 'signin' && <p className={s.under}>Forgot your password? <button type="button" onClick={() => setView('reset')}>Reset it on this computer</button></p>}
        {view === 'reset' && <p className={s.under}><button type="button" onClick={() => setView('signin')}>Back to sign in</button></p>}
      </div>
    </main>
  );
}

/** One value for each field, one error for each field, and one for the whole form. */
function useForm(first) {
  const [v, setV] = useState(first); const [err, setErr] = useState({}); const [busy, setBusy] = useState(false);
  const set = (k) => (x) => { setV((o) => ({ ...o, [k]: x })); setErr((e) => ({ ...e, [k]: undefined })); };
  const run = async (go) => { setBusy(true); setErr({}); try { await go(); } catch (e) { setErr({ [e.data?.field || 'form']: e.message }); setBusy(false); return e; } return null; };
  return { v, set, err, setErr, busy, setBusy, run };
}

function Enter() {
  const f = useForm({ email: '', password: '' });
  const go = async () => { const e = await f.run(async () => enter(await api.post('/api/guard/signin', f.v))); if (e) f.set('password')(''); if (e) f.setErr({ form: e.message }); };
  return (
    <form onSubmit={(e) => { e.preventDefault(); go(); }}>
      <div><h1>Sign in</h1><p>Welcome back to the Studio on this computer.</p></div>
      {f.err.form && <Note tone="bad">{f.err.form}</Note>}
      <Field label="Email"><Input type="email" autoComplete="username" autoFocus value={f.v.email} onChange={f.set('email')} disabled={f.busy} /></Field>
      <Field label="Password"><Input type="password" autoComplete="current-password" value={f.v.password} onChange={f.set('password')} disabled={f.busy} /></Field>
      <Button kind="primary" type="submit" wide busy={f.busy} disabled={!f.v.email || !f.v.password}>Sign in</Button>
    </form>
  );
}

/** `foot`: puts the buttons in the frame of the first start, with a way back. */
export function WithCode({ reset, connected, foot, onBack }) {
  const end = foot || ((x) => <div className={s.buttons}>{x}</div>);
  const f = useForm({ name: '', email: '', password: '' }); const [ask, setAsk] = useState(null); // { id, where }
  const [code, setCode] = useState(''); const box = useRef(null);
  const { v, err, busy } = f;
  const show = async () => { setCode(''); await f.run(async () => { setAsk(await api.post('/api/guard/start')); f.setBusy(false); }); };
  const first = () => {
    if (v.password.length < 10) { f.setErr({ password: 'Use at least 10 characters.' }); return; }
    if (connected) f.run(async () => { await api.post('/api/login', v); enter({}); }); else show();
  };
  const send = async (value) => {
    const e = await f.run(async () => enter(await api.post('/api/guard/confirm', { ...v, id: ask.id, code: value }))); if (!e) return;
    setCode(''); if (['name', 'email', 'password'].includes(e.data?.field)) setAsk(null); // back to the form, at the field that is wrong
  };
  useEffect(() => { if (ask && !busy) box.current?.querySelector('input')?.focus(); }, [ask, busy]);
  const type = (x) => { const d = x.replace(/\D/g, '').slice(0, 6); setCode(d); if (d.length === 6 && !busy) send(d); };
  const place = ask?.where === 'terminal' ? 'the terminal window where you started the Studio' : 'the small Agent Studio window that just opened on your computer';
  if (ask) return (
    <form ref={box} onSubmit={(e) => { e.preventDefault(); if (code.length === 6) send(code); }}>
      <div><h1>Type the code</h1><p>It shows that you are at this computer. Agents can not do this for you.</p></div>
      {err.form && <Note tone="bad">{err.form}</Note>}
      <Field label="Code" hint={`Look for it in ${place}. It works for 3 minutes.`} error={err.code}>
        <Input value={code} onChange={type} inputMode="numeric" autoComplete="one-time-code" placeholder="6 digits" disabled={busy} className={s.code} />
      </Field>
      {end(foot ? <><Button onClick={() => setAsk(null)} disabled={busy}>Back</Button><Button onClick={show} disabled={busy}>Show a new code</Button><Button kind="primary" type="submit" busy={busy} disabled={code.length < 6}>Create account</Button></>
        : <><Button kind="primary" type="submit" busy={busy} disabled={code.length < 6}>{reset ? 'Set password' : 'Create account'}</Button><Button onClick={show} disabled={busy}>Show a new code</Button></>)}
    </form>
  );
  return (
    <form onSubmit={(e) => { e.preventDefault(); first(); }}>
      {reset ? <div><h1>Set a new password</h1><p>Next, the Studio shows a code on this computer. All other browsers are signed out.</p></div>
        : <div><h1>Create your account</h1><p>{foot ? 'You own this Studio. After this, your dashboard opens.' : 'You own this Studio, so your account comes first.'}</p></div>}
      {err.form && <Note tone="bad">{err.form}</Note>}
      {!reset && <Field label="Name" error={err.name}><Input autoComplete="name" autoFocus value={v.name} onChange={f.set('name')} disabled={busy} /></Field>}
      {!reset && <Field label="Email" error={err.email}><Input type="email" autoComplete="username" value={v.email} onChange={f.set('email')} disabled={busy} /></Field>}
      <Field label={reset ? 'New password' : 'Password'} error={err.password}><Input type="password" autoComplete="new-password" autoFocus={reset} placeholder="At least 10 characters" value={v.password} onChange={f.set('password')} disabled={busy} /></Field>
      {!reset && <Note icon={Monitor}>This account stays on this computer. It works without internet and nothing is sent to us.</Note>}
      {(() => { const go = <Button kind="primary" type="submit" wide={!foot} busy={busy} disabled={!v.password || (!reset && (!v.name.trim() || !v.email.trim()))}>{reset ? 'Continue' : 'Create account'}</Button>; return foot ? foot(<><Button onClick={onBack} disabled={busy}>Back</Button>{go}</>) : go; })()}
    </form>
  );
}
