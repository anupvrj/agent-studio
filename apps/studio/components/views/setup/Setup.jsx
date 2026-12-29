'use client';
import React, { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CreditCard, FileText, Lock, Pencil, Send, Share2 } from 'lucide-react';
import { AppLogo, Button, Card, ErrorState, Note, Select, Skeleton, Status, Switch, Tile, connectionLabel, refreshApi, useApi, useToast } from '@/components/kit';
import { useStudio } from '@/components/Shell';
import { api } from '@/lib/api';
import { connectionsChanged } from '../ai-models/Connections';
import { MAIN, STATE, isKey, titleOf } from '../ai-models/connections';
import { SignIn } from '../ai-models/SignIn';
import { AppPanel } from '../apps/AppPanel';
import { stateOf } from '../apps/catalog';
import { useConnect } from '../apps/useConnect';
import { GoogleKeyWizard } from '../google/GoogleKeyWizard';
import { useGoogle } from '../google/useGoogle';
import { useSettings } from '../settings/useSettings';
import { FolderRow, VoiceRow } from '../settings/VoiceAndFiles';
import { Band, Foot as StepFoot, Frame, Head, Line } from './Frame';
import Install from './Install';
import s from './Setup.module.css';

const STEPS = [['computer', 'Install what is needed'], ['ai', 'Choose your AI'], ['apps', 'Connect your apps'], ['permissions', 'Set what agents may do']];
const SIDE = {
  computer: ['Runs on your own computer', 'Projects and keys are saved here, and only what an agent needs goes to the AI you choose.'],
  ai: ['Bring the AI you already pay for', 'Agent Studio runs on your own accounts. You can add more later and pick a different AI for each step.'],
  apps: ['One sign-in, then your agents can help', 'Connect Google once and choose which services to share. You can skip this and connect apps when a project needs them.'],
  google: ['Set up Google once', 'You run Agent Studio yourself, so Google needs a free key from you. After this, sign-in takes one click.'],
  permissions: ['You stay in charge of what goes out', 'Agents prepare the work. Anything that leaves the studio waits for you, unless you change it here.'],
};

/** The first start: four steps, and the Google key as a side road of the third. Every step can be opened on its own. */
export default function Setup({ step }) {
  const at = STEPS.findIndex(([id]) => id === (step === 'google' ? 'apps' : step)); const [title, text] = SIDE[step];
  const { data } = useApi('/api/setup'); const done = data?.done || {};
  const Body = { computer: Computer, ai: Ai, apps: Apps, google: Google, permissions: Permissions }[step];
  const steps = STEPS.map(([id, label], i) => ({ id, label, href: `/setup/${id}`, done: i !== at && (done[id] || i < at) && (id !== 'computer' || done.computer !== false) }));
  return <Frame home title={title} text={text} steps={steps} at={at}><Body at={at} /></Frame>;
}

const Foot = (p) => <StepFoot of={STEPS.length} {...p} />;
function Computer({ at }) {
  const onReady = useCallback(() => { refreshApi('/api/setup'); connectionsChanged(); }, []);
  return <Install at={at} of={STEPS.length} next={{ href: '/setup/ai' }} onReady={onReady} />;
}

const BEST = {
  'claude-plan': ['Best for storyboards, scenes and editing.', 'Sign in with your Claude plan or your own API key, in Claude’s own window.'],
  'codex-plan': ['Best for scripts and quick rewrites.', 'Sign in with your ChatGPT plan, in OpenAI’s own window.'],
  'openrouter-key': ['One key for GPT, Kimi, DeepSeek and other models. For text steps only.', 'Pay per use from your OpenRouter credits.'],
};
function Ai({ at }) {
  const { connections } = useStudio(); const [open, setOpen] = useState(null); const list = connections.list;
  const head = <Head title="Choose your AI" sub="Connect at least one to start." />;
  if (!list) return <>{head}{connections.error ? <ErrorState error={connections.error} onRetry={connections.reload} title="Could not read your AI connections" /> : <Skeleton rows={3} height={104} />}</>;
  const cards = MAIN.map((id) => list.find((c) => c.id === id)).filter(Boolean); const ready = list.some((c) => c.status === 'ready'); const now = open && list.find((c) => c.id === open.id);
  return (
    <>
      {head}
      <ul className={s.cards}>{cards.map((c) => { const on = c.status === 'ready'; const [tone, words] = on ? ['ok', 'Connected'] : STATE[c.status] || STATE.checking; return (
        <li key={c.id} className={`${s.ai} ${on ? s.on : ''}`}>
          <Tile letter={connectionLabel(c).letter} size="lg" /><div className={s.aiWords}><h3>{titleOf(c)}</h3><p>{BEST[c.id][0]}</p><small>{c.installed === false && !isKey(c) ? 'Not on this computer yet.' : BEST[c.id][1]}</small></div>
          <div className={s.aiEnd}><Status tone={tone}>{words}</Status>{on ? <Button size="sm" href="/ai-models" aria-label={`Manage ${titleOf(c)}`}>Manage</Button>
            : <Button size="sm" kind="primary" disabled={c.status === 'checking'} onClick={() => setOpen({ id: c.id, now: !isKey(c) && c.installed !== false })} aria-label={`${isKey(c) ? 'Add key for' : 'Sign in to'} ${titleOf(c)}`}>{c.installed === false && !isKey(c) ? 'How to install' : isKey(c) ? 'Add key' : 'Sign in'}</Button>}</div>
        </li>
      ); })}</ul>
      <Band title="Each one works on its own">Signing in or out of one never changes the others. If one stops working, only the steps that use it wait.</Band>
      <p className={s.lock}><Lock size={16} strokeWidth={1.75} aria-hidden />Sign-ins finish with the provider. Keys are encrypted on this computer, and agents can’t read them.</p>
      <Foot at={at}>{ready ? <Button kind="primary" href="/setup/apps">Continue</Button> : <Button kind="ghost" href="/setup/apps">Skip for now</Button>}</Foot>
      {now && <SignIn key={now.id} c={now} now={open.now} onClose={() => setOpen(null)} />}
    </>
  );
}

const FOR = { gmail: 'Read briefs and prepare replies', drive: 'Use your files and save finished videos', calendar: 'Plan posting dates', sheets: 'Turn rows into video ideas', youtube: 'Prepare uploads for you to publish' };
const OTHERS = ['elevenlabs', 'heygen', 'instagram', 'canva'];
function Apps({ at }) {
  const { data: list, error, reload } = useApi('/api/apps'); const google = useGoogle(); const g = google.data; const st = useSettings(); const toast = useToast(); const router = useRouter();
  const [open, setOpen] = useState(''); const [said, setSaid] = useState(null); const [saving, setSaving] = useState('');
  const { busy, connect, stop } = useConnect(list, (text, tone, id) => (open === id ? setSaid({ text, tone }) : toast(text, tone === 'bad' ? 'error' : undefined)));
  const head = <Head title="Connect your apps" sub="Agents only see the apps you turn on." />;
  if (!list || !g) return <>{head}{error || google.error ? <ErrorState error={error || google.error} onRetry={() => { reload(); google.reload(); }} title="Could not load your apps" /> : <Skeleton rows={6} height={54} />}</>;
  const inNow = g.state === 'ready'; const more = inNow && g.services.some((x) => x.needsSignin);
  const turn = async (x, on) => { setSaving(x.id); try { google.setData(await api.put('/api/google/services', { services: { [x.id]: on ? x.levels.at(-1).id : 'off' } })); google.changed(); } catch (e) { toast(e.message, 'error'); } setSaving(''); };
  const go = () => (g.key.saved ? google.signIn() : router.push('/setup/google'));
  const others = OTHERS.map((id) => list.find((a) => a.id === id)).filter(Boolean); const now = list.find((a) => a.id === open);
  return (
    <>
      {head}
      <section className={s.google} aria-label="Google">
        <div className={s.gHead}><AppLogo id="google" size="lg" /><div className={s.lineWords}><b>Google</b><span>{inNow ? 'Signed in' : g.state === 'ended' ? 'Your sign-in ended' : 'One sign-in for all of these'}</span></div>
          {google.waiting ? <Status tone="work">Finish in the new tab</Status> : inNow && !more ? <Status tone="ok">Connected</Status> : <Button kind="primary" onClick={go} disabled={g.key.saved && !g.onCount}>{more ? 'Sign in again' : 'Sign in with Google'}</Button>}</div>
        <ul>{g.services.map((x) => <li key={x.id}><AppLogo id={x.id} size={30} /><div className={s.lineWords}><b>{x.name}</b><span>{FOR[x.id]}{more && x.needsSignin ? '. Needs a new sign-in' : ''}</span></div><Switch checked={x.on} disabled={saving === x.id} onChange={(v) => turn(x, v)} label={x.name} /></li>)}</ul>
      </section>
      {google.failed && <Note tone="bad" title="The Google sign-in did not finish">{google.failed}</Note>}
      <ul className={s.others}>{others.map((a) => { const st = stateOf(a, g); return <li key={a.id}><AppLogo id={a.id} name={a.name} /><b>{a.name}</b>{busy === a.id ? <Status tone="work">Finish in the new tab</Status> : st === 'connected' ? <Status tone="ok">Connected</Status> : <Button size="sm" aria-label={`Connect ${a.name}`} onClick={() => { if (a.keyOnly || a.noTools) { setSaid(null); setOpen(a.id); } else connect(a); }}>{st === 'ended' ? 'Sign in' : 'Connect'}</Button>}</li>; })}</ul>
      {st.data && <Card band title="Voice and your own files"><VoiceRow d={st.data} save={st.save} /><FolderRow kind="music" d={st.data} save={st.save} /><FolderRow kind="brand" d={st.data} save={st.save} /></Card>}
      <Foot at={at}><Button kind="ghost" href="/setup/permissions">Skip for now</Button><Button kind="primary" href="/setup/permissions">Continue</Button></Foot>
      {now && <AppPanel key={now.id} a={now} busy={busy === now.id} onConnect={connect} onStop={stop} said={said} setSaid={setSaid} onClose={() => setOpen('')} />}
    </>
  );
}

function Google() {
  const router = useRouter();
  return <><Head title="Create your Google key" sub="Takes about 5 minutes. You only do this once." /><GoogleKeyWizard bare onBack={() => router.push('/setup/apps')} onDone={() => router.push('/setup/apps')} /></>;
}

const MAY = [
  ['In your studio', [['read', FileText, 'Read connected files and emails', 'Only from apps you turned on'], ['draft', Pencil, 'Create files and drafts', 'Scripts, videos, email drafts']]],
  ['Outside your studio', [['send', Send, 'Send emails and messages', 'Gmail and other apps. Always waits for your OK, or never happens'], ['publish', Share2, 'Publish posts', 'Social apps you connect'], ['spend', CreditCard, 'Use paid credits', 'HeyGen, ElevenLabs, OpenRouter']]],
];
const LEVEL = [{ value: 'allow', label: 'Allow' }, { value: 'ask', label: 'Ask me first' }, { value: 'never', label: 'Never' }];
const EXAMPLE = 'Make a 15 second video about why the sky is blue. Start with a question, explain it in two short scenes and end with one clear takeaway.';
function Permissions({ at }) {
  const { data, error, reload, setData } = useApi('/api/settings'); const toast = useToast(); const router = useRouter(); const [busy, setBusy] = useState('');
  const head = <Head title="Set what agents may do" sub="These apply to every agent. You can change them later in Settings." />;
  if (!data) return <>{head}{error ? <ErrorState error={error} onRetry={reload} title="Could not load the permissions" /> : <Skeleton rows={5} height={58} />}</>;
  const set = async (k, v) => { const was = data; setData({ ...data, permissions: { ...data.permissions, [k]: v } }); try { setData(await api.put('/api/settings', { permissions: { [k]: v } })); } catch (e) { setData(was); toast(e.message, 'error'); } };
  // Saving all five says that the user has seen them, also when nothing was changed.
  const finish = async (what, then) => { setBusy(what); try { await api.put('/api/settings', { permissions: data.permissions }); await api.post('/api/setup/done'); refreshApi('/api/setup'); await then(); } catch (e) { toast(e.message, 'error'); setBusy(''); } };
  return (
    <>
      {head}
      <div className={s.box}>{MAY.map(([name, rows]) => <React.Fragment key={name}><h3>{name}</h3><ul>{rows.map(([k, icon, title, sub]) => (
        <Line key={k} icon={icon} title={title} sub={sub}><Select label={title} value={data.permissions[k]} onChange={(v) => set(k, v)} options={k === 'send' ? LEVEL.slice(1) : LEVEL} width={158} align="end" /></Line>
      ))}</ul></React.Fragment>)}</div>
      <Foot at={at}>
        <Button busy={busy === 'example'} disabled={!!busy} title="Opens a finished brief. Nothing runs until you press Start." onClick={() => finish('example', async () => { const d = await api.post('/api/drafts', { text: EXAMPLE, lengthSec: 15, title: 'Small example' }); router.push(`/new?draft=${d.id}`); })}>Try a small example</Button>
        <Button kind="primary" busy={busy === 'open'} disabled={!!busy} onClick={() => finish('open', () => router.push('/'))}>Open my studio</Button>
      </Foot>
    </>
  );
}
