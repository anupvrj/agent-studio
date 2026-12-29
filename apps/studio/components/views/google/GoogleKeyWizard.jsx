'use client';
import React, { useRef, useState } from 'react';
import { Check, ExternalLink, Lock } from 'lucide-react';
import { AppLogo, Button, ErrorState, Note, Skeleton } from '@/components/kit';
import { api } from '@/lib/api';
import { useGoogle } from './useGoogle';
import s from './Google.module.css';

const CLOUD = 'https://console.cloud.google.com/projectcreate';
const AUDIENCE = 'https://console.cloud.google.com/auth/audience';
const CLIENTS = 'https://console.cloud.google.com/auth/clients/create';
const START = ['gmail', 'drive'];

/**
 * Four steps to a Google key of your own, then the sign-in. Used from Apps and from the first setup.
 * <GoogleKeyWizard onDone={…} onBack={…} backLabel="Back" />. `bare` leaves out the title when the frame around it has one.
 */
export function GoogleKeyWizard({ onDone, onBack, backLabel = 'Back', bare }) {
  const { data: g, error, reload, setData, changed, signIn, waiting, failed } = useGoogle();
  const [picked, setPicked] = useState(null); const [busy, setBusy] = useState(false); const [bad, setBad] = useState(''); const [over, setOver] = useState(false); 
  const input = useRef(null);
  if (!g) return error ? <ErrorState error={error} onRetry={reload} title="Could not load Google" /> : <Skeleton rows={4} height={90} />;

  const on = picked || (g.onCount ? g.services.filter((x) => x.on).map((x) => x.id) : START);
  const toggle = (id) => setPicked(on.includes(id) ? on.filter((x) => x !== id) : [...on, id]);
  const add = async (files) => {
    const f = files?.[0]; if (!f || busy) return; setBusy(true); setBad('');
    try {
      if (f.size > 100000) throw new Error('That file is too big to be a Google key.');
      const state = await api.post('/api/google/key', { content: await f.text() });
      setData(state); changed();
    } catch (e) { setBad(e.message); }
    setBusy(false); if (input.current) input.current.value = '';
  };
  const go = () => signIn({ onDone, before: async () => {
    // A service that is on keeps its level. A new one starts with the level Google asks for at this sign-in.
    const services = Object.fromEntries(g.services.map((x) => [x.id, !on.includes(x.id) ? 'off' : x.on ? x.level : x.levels.at(-1).id]));
    setData(await api.put('/api/google/services', { services }));
  } });
  const saved = g.key.saved;

  return (
    <div>
      {!bare && <header className={s.wHead}><h2>Create your Google key</h2><p>Takes about 5 minutes. You only do this once.</p></header>}
      <ol className={s.steps}>
        <Step n={1} title="Create a project in Google Cloud" text="Any name works, for example “My Agent Studio”."><Button href={CLOUD} target="_blank" rel="noreferrer" iconEnd={ExternalLink}>Open Google Cloud</Button></Step>
        <Step n={2} title="Turn on the services you want" text="Gmail and Drive are enough to start. Pick them here, then turn each one on in Google.">
          <div className={s.services}>
            {g.services.map((x) => (
              <button key={x.id} type="button" className={`${s.service} ${on.includes(x.id) ? s.on : ''}`} aria-pressed={on.includes(x.id)} aria-label={x.name} title={x.name} onClick={() => toggle(x.id)}>
                <AppLogo id={x.id} size={34} /><span>{x.name}</span>{on.includes(x.id) && <i aria-hidden><Check size={10} strokeWidth={3} /></i>}
              </button>
            ))}
          </div>
          <p className={s.links}>{g.services.filter((x) => on.includes(x.id)).map((x) => (x.enableUrl ? <a key={x.id} href={x.enableUrl} target="_blank" rel="noreferrer">Turn on {x.name}<ExternalLink size={13} aria-hidden /></a> : <span key={x.id}>{x.name} needs nothing in Google</span>))}</p>
        </Step>
        <Step n={3} title="Choose who can sign in" text="If Google offers the user type “Personal”, choose it: your sign-in then does not end after 7 days. Else choose “External” and add your own email as a test user.">
          <p className={s.links}><a href={AUDIENCE} target="_blank" rel="noreferrer">Open the audience page<ExternalLink size={13} aria-hidden /></a>{g.hint?.url && <a href={g.hint.url} target="_blank" rel="noreferrer">What Google says about this<ExternalLink size={13} aria-hidden /></a>}</p>
        </Step>
        <Step n={4} title="Create a desktop app key and add the file here" text="Choose “Desktop app”, then download the file from Google.">
          <p className={s.links}><a href={CLIENTS} target="_blank" rel="noreferrer">Create the key<ExternalLink size={13} aria-hidden /></a></p>
          <div className={`${s.drop} ${over ? s.over : ''} ${saved ? s.saved : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}>
            <span role="status">{busy ? 'Checking the file' : saved ? <><Check size={16} strokeWidth={2} aria-hidden /> Your key is saved</> : 'Drop the key file here'}</span>
            <Button busy={busy} onClick={() => input.current.click()}>{saved ? 'Use another file' : 'Choose file'}</Button>
            <input ref={input} type="file" accept=".json,application/json" hidden aria-label="Google key file" onChange={(e) => add(e.target.files)} />
          </div>
          {bad && <p className={s.bad} role="alert">{bad}</p>}
        </Step>
      </ol>
      <p className={s.lock}><Lock size={16} strokeWidth={1.75} aria-hidden />The key is encrypted on this computer, and agents can’t read it.</p>
      {failed && <div className={s.failed}><Note tone="bad" title="The Google sign-in did not finish">{failed}</Note></div>}
      <footer className={s.wFoot}>
        {onBack ? <Button onClick={onBack}>{backLabel}</Button> : <span />}
        <div>{waiting && <span role="status">Finish in the new tab</span>}<Button kind="primary" disabled={!g.key.saved || !on.length || busy} onClick={go}>{waiting ? 'Open Google again' : 'Sign in with Google'}</Button></div>
      </footer>
    </div>
  );
}

const Step = ({ n, title, text, children }) => <li className={s.step}><span className={s.num} aria-hidden>{n}</span><div><b>{title}</b><p>{text}</p>{children && <div className={s.stepBody}>{children}</div>}</div></li>;
