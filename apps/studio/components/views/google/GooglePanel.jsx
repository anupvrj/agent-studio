'use client';
import React, { useEffect, useState } from 'react';
import { AppLogo, Button, Confirm, Drawer, ErrorState, Field, Input, Note, Row, Select, Skeleton, Status, Switch, useApi } from '@/components/kit';
import { api } from '@/lib/api';
import { ago } from '@/lib/ago';
import { AgentsWithAccess } from '../apps/AgentsWithAccess';
import { GoogleKeyWizard } from './GoogleKeyWizard';
import { useGoogle } from './useGoogle';
import s from './Google.module.css';

const NEW = 'new'; // a folder the Studio makes itself on the first save
const until = (iso) => new Date(iso).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });

/** Google in a side panel: first the key, then what agents may do. */
export function GooglePanel({ onClose }) {
  const x = useGoogle(); const { data: g } = x;
  const [levels, setLevels] = useState(null); const [folder, setFolder] = useState(null); const [name, setName] = useState(null);
  const [busy, setBusy] = useState(''); const [tests, setTests] = useState(null); const [ask, setAsk] = useState(false); const [wizard, setWizard] = useState(false);
  const [said, setSaid] = useState(null); // inside the panel: a toast would cover the buttons at its foot
  const saved = g && Object.fromEntries(g.services.map((v) => [v.id, v.level]));
  const now = levels || saved || {};
  const folderNow = folder ?? (g?.driveFolder ? g.driveFolder.id || NEW : ''); const nameNow = name ?? ((g?.driveFolder && !g.driveFolder.id ? g.driveFolder.name : '') || 'Agent Studio');
  const folderSaved = g?.driveFolder ? g.driveFolder.id || NEW : '';
  const saves = now.drive === 'save';
  const dirty = !!g && (Object.keys(now).some((k) => now[k] !== saved[k]) || (saves && (folderNow !== folderSaved || (folderNow === NEW && nameNow !== g.driveFolder?.name))));
  const ready = g?.state === 'ready';
  const folders = useApi(ready && g.services.find((v) => v.id === 'drive')?.ready ? '/api/google/drive/files?folders=1' : null);
  useEffect(() => { setTests(null); }, [g?.state]);
  // The guide stays open after the key file is in: its last step is the sign-in with the services picked there.
  useEffect(() => { if (g && !g.key.saved) setWizard(true); }, [g]);

  if (!g) return <Drawer title="Google" icon={<AppLogo id="google" size="xl" />} onClose={onClose}>{x.error ? <ErrorState error={x.error} onRetry={x.reload} /> : <Skeleton rows={5} />}</Drawer>;
  if (!g.key.saved || wizard) return <Drawer width={620} title="Set up Google once" sub="Google needs a free key from you. After this, sign-in takes one click." icon={<AppLogo id="google" size="xl" />} onClose={onClose}><GoogleKeyWizard bare onDone={() => setWizard(false)} onBack={g.key.saved ? () => setWizard(false) : onClose} backLabel={g.key.saved ? 'Back' : 'Cancel'} /></Drawer>;

  const set = (id, level) => setLevels({ ...now, [id]: level });
  const store = async () => {
    const body = { services: now };
    if (saves) body.driveFolder = folderNow === NEW || !folderNow ? { name: nameNow } : { id: folderNow, name: folders.data?.files?.find((f) => f.id === folderNow)?.name || g.driveFolder?.name };
    const next = await api.put('/api/google/services', body); x.setData(next); setLevels(null); setFolder(null); setName(null); x.changed(); return next;
  };
  const save = async () => {
    setBusy('save'); setSaid(null);
    try { await store(); setSaid({ tone: 'ok', text: 'Saved.' }); } catch (e) { setSaid({ tone: 'bad', text: e.message }); }
    setBusy('');
  };
  const test = async () => {
    setBusy('test'); setSaid(null);
    try { const r = await api.post('/api/google/test'); setTests(Object.fromEntries(r.services.map((v) => [v.id, v]))); setSaid(r.services.length ? (r.ok ? { tone: 'ok', text: 'Google works.' } : { tone: 'bad', text: 'Something needs a look. See the list.' }) : { tone: 'info', text: 'Turn on a service first.' }); } catch (e) { setSaid({ tone: 'bad', text: e.message }); }
    setBusy(''); x.changed();
  };
  const signOut = async (key) => {
    setBusy('out');
    try { const r = key ? await api.del('/api/google/key') : await api.post('/api/google/signout'); x.changed(); setAsk(false); setTests(null); setSaid({ tone: 'ok', text: r.message || (key ? 'The key is removed.' : 'Signed out of Google.') }); } catch (e) { setAsk(false); setSaid({ tone: 'bad', text: e.message }); }
    setBusy('');
  };
  const signIn = () => { setSaid(null); x.signIn({ before: dirty ? store : undefined, onDone: () => setSaid({ tone: 'ok', text: 'Signed in to Google.' }) }); };
  const missing = g.services.filter((v) => v.needsSignin);
  const noName = saves && (folderNow || NEW) === NEW && !nameNow.trim();
  const none = noName || Object.values(now).every((v) => v === 'off');
  const mustSign = !ready || missing.length > 0;
  const status = x.waiting ? <Status tone="work">Finish in the new tab</Status> : ready ? <Status tone="ok">Connected{g.email ? ` as ${g.email}` : ''}</Status> : g.state === 'ended' ? <Status tone="turn" pill>Sign-in ended</Status> : <Status tone="off">Not signed in</Status>;

  return (
    <Drawer title="Google" sub={status} icon={<AppLogo id="google" size="xl" />} onClose={onClose}
      footerStart={<Button kind="danger" onClick={() => setAsk(true)}>{ready || g.state === 'ended' ? 'Disconnect' : 'Remove key'}</Button>}
      footer={<>
        {ready && <Button busy={busy === 'test'} disabled={dirty} title={dirty ? 'Save first' : undefined} onClick={test}>Test connection</Button>}
        {mustSign && !dirty ? <Button kind="primary" disabled={none} onClick={signIn}>{x.waiting ? 'Open Google again' : 'Sign in with Google'}</Button>
          : !ready ? <Button kind="primary" disabled={none} onClick={signIn}>Save and sign in</Button> : <Button kind="primary" busy={busy === 'save'} disabled={!dirty || noName} onClick={save}>Save</Button>}
      </>}>
      <div className={s.panel}>
        {said && <div role="status"><Note tone={said.tone} title={said.text} /></div>}
        {x.failed && <Note tone="bad" title="The Google sign-in did not finish">{x.failed}</Note>}
        {g.state === 'ended' && <Note tone="turn" title="Your Google sign-in ended">Sign in again. Your choices are kept.</Note>}
        {ready && missing.length > 0 && <Note tone="turn" title={`Sign in again for ${missing.map((v) => v.name).join(' and ')}`}>Google has to allow {missing.length === 1 ? 'it' : 'them'} once. The other services keep working.</Note>}
        <section>
          <h3>What agents may do</h3>
          <div className={s.rows}>
            {g.services.map((v) => {
              const level = v.levels.find((l) => l.id === now[v.id]); const t = tests?.[v.id];
              return (
                <Row key={v.id} icon={<AppLogo id={v.id} size={34} />} title={v.name} sub={t ? <span className={t.ok ? s.good : s.bad}>{t.message}</span> : null}>
                  {level ? (v.levels.length > 1 ? <Select label={`What agents may do in ${v.name}`} width={196} value={level.id} onChange={(l) => set(v.id, l)} options={v.levels.map((l) => ({ value: l.id, label: l.label, hint: `${l.allows} Can’t: ${l.cannot[0].toLowerCase()}${l.cannot.slice(1)}` }))} /> : <span className={s.one} title={`${level.allows} Can’t: ${level.cannot}`}>{level.label}</span>) : <span className={s.off}>Off</span>}
                  <Switch label={v.name} checked={!!level} onChange={(on) => set(v.id, on ? v.levels.at(-1).id : 'off')} />
                </Row>
              );
            })}
          </div>
        </section>
        <Note tone="turn" icon={null} title="Sending an email always waits for you">Agents save replies as drafts in your Gmail.</Note>
        <AgentsWithAccess appId="google" appName="Google" />
        {saves && (
          <section>
            <h3>Drive folder for new files</h3>
            <div className={s.folder}>
              <Select label="Drive folder" wide value={folderNow || NEW} onChange={setFolder} options={[{ value: NEW, label: 'A new folder', hint: 'The Studio creates it on the first save' }, ...(folderSaved && folderSaved !== NEW && !folders.data?.files?.some((f) => f.id === folderSaved) ? [{ value: folderSaved, label: g.driveFolder.name }] : []), ...(folders.data?.files || []).map((f) => ({ value: f.id, label: f.name }))]} />
              {(folderNow || NEW) === NEW && <Field label="Name of the folder" error={noName ? 'Give the folder a name.' : null}><Input value={nameNow} onChange={setName} maxLength={100} /></Field>}
            </div>
          </section>
        )}
        <section><h3>Works with</h3><p>Claude and Codex agents use the same connection. You don’t sign in again for each AI. OpenRouter models write text only, so they can’t use apps.</p></section>
        {ready && g.hint?.kind === 'testing-7-days' && <p className={s.hint}>Signed in {ago(g.signedInAt)}. {g.hint.text}{g.hint.endsAt && Date.parse(g.hint.endsAt) > Date.now() ? ` In that case it ends on ${until(g.hint.endsAt)}.` : ''} <a href={g.hint.url} target="_blank" rel="noreferrer">Read more</a></p>}
        <p className={s.hint}><button type="button" className={s.textButton} onClick={() => setWizard(true)}>Use another Google key</button></p>
      </div>
      {ask && (
        <Confirm danger title={ready || g.state === 'ended' ? 'Disconnect Google?' : 'Remove your Google key?'} text={ready || g.state === 'ended' ? 'Agents lose Gmail, Drive, Calendar, Sheets and YouTube until you sign in again. Your key and your choices are kept.' : 'You need the key file from Google again to sign in.'} confirmLabel={ready || g.state === 'ended' ? 'Disconnect' : 'Remove key'} busy={busy === 'out'} onConfirm={() => signOut(!(ready || g.state === 'ended'))} onClose={() => setAsk(false)}>
          {g.usedBy?.agents?.length > 0 && <p>Used by {g.usedBy.agents.join(', ')}.</p>}
        </Confirm>
      )}
    </Drawer>
  );
}
