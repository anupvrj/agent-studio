'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button, Dialog, Empty, ErrorState, Field, Note, Page, PageHead, Skeleton, Status, Tabs, Textarea, refreshApi, useApi, useToast } from '@/components/kit';
import { api } from '@/lib/api';
import { andList } from '@/lib/studio';
import { agentTitle, jobOf } from '@/lib/agents';
import { useUnsaved } from '@/lib/unsaved';
import { BLANK, changesOf, slug } from './data';
import Knowledge from './Knowledge';
import PastWork from './PastWork';
import Setup from './Setup';
import s from './Agents.module.css';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const form = (d) => ({ ...BLANK, ...d, maxTurns: d.maxTurns || '' });

/** /agents/<name> and /agents/new. Loads the agent, then the editor holds a copy until you save. */
export default function AgentPage({ name }) {
  const isNew = name === 'new';
  const { data, error, reload } = useApi(isNew ? null : `/api/agents/${encodeURIComponent(name)}`);
  if (isNew) return <Editor key="new" initial={BLANK} isNew />;
  if (data) return <Editor key={name} name={name} initial={form(data)} />;
  if (error) return <Page>{/not found/i.test(error.message) ? <Empty title="This agent does not exist" text="It may have been renamed or removed." action={<Button href="/agents">See all agents</Button>} /> : <ErrorState error={error} onRetry={reload} title="Could not load this agent" />}</Page>;
  return <Page><PageHead title={agentTitle(name)} sub="Loading" /><Skeleton rows={4} height={56} /></Page>;
}

function Editor({ name, initial, isNew }) {
  const router = useRouter(); const toast = useToast(); const asked = useSearchParams().get('tab');
  const [saved, setSaved] = useState(initial); const [a, setA] = useState(initial);
  const [tab, setTab] = useState(asked === 'skills' || (asked === 'work' && !isNew) ? asked : 'setup');
  const [busy, setBusy] = useState(false); const [say, setSay] = useState(null); const [testing, setTesting] = useState(false); const [back, setBack] = useState(false); const [bad, setBad] = useState({});
  const dirty = !same(a, saved);
  const { kept, forget, ask } = useUnsaved({ key: `agent:${name || 'new'}`, dirty, value: { a, saved }, what: isNew ? 'the new agent' : agentTitle(name) });
  // Work from before the page was left. Only when the agent has not been saved by someone else since.
  useEffect(() => { const k = kept(); if (k?.a && same(k.saved, saved) && !same(k.a, saved)) { setA(k.a); setBack(true); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (v) => { setA((x) => ({ ...x, [k]: v })); setBad((b) => (b[k] ? { ...b, [k]: '' } : b)); };
  const id = slug(a.name);
  const outside = !isNew && (saved.builtOutside || saved.editedOutside);

  const save = async () => {
    setBusy(true);
    try {
      const next = await api.post('/api/agents', { agent: { ...a, maxTurns: a.maxTurns || null }, previousName: isNew ? undefined : name });
      setSay(null); forget(); setBack(false); const f = form(next); setSaved(f); setA(f);
      refreshApi('/api/agents'); refreshApi('/api/skills'); toast(`${agentTitle(next.name)} saved.`);
      if (next.name !== name) router.replace(`/agents/${next.name}`);
    } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };
  const press = () => {
    const no = {}; if (!id) no.name = 'Give the agent a name.'; if (!a.description.trim()) no.description = 'Say when to use this agent. Claude reads this line to decide.';
    if (Object.keys(no).length) { setBad(no); setTab('setup'); toast(Object.values(no)[0], 'error'); return; }
    if (outside) setSay('outside'); else save();
  };
  const tabs = [{ value: 'setup', label: 'Setup' }, { value: 'skills', label: 'Skills and rules' }, ...(isNew ? [] : [{ value: 'work', label: 'Past work' }])];
  return (
    <Page>
      <PageHead title={isNew ? 'New agent' : agentTitle(name)} sub={isNew ? 'One job, one model and only the apps it needs.' : jobOf(saved)}
        actions={<>
          {dirty && !isNew && <Status tone="turn">Not saved</Status>}
          {!isNew && <Button disabled={dirty} title={dirty ? 'Save your changes first' : undefined} onClick={() => setTesting(true)}>Test agent</Button>}
          <Button kind="primary" busy={busy} disabled={!isNew && !dirty} onClick={press}>{isNew ? 'Create agent' : 'Save'}</Button>
        </>} />
      <Tabs label={isNew ? 'New agent' : agentTitle(name)} items={tabs} value={tab} onChange={setTab} />
      <div className={s.top}>
        {back && dirty && <Note tone="info" title="Your changes from before are here" action={<Button onClick={() => { setA(saved); setBack(false); forget(); }}>Discard them</Button>}>They are not saved yet.</Note>}
        {saved.editedOutside && <Note tone="turn" title="This agent’s file was changed outside the Studio">You see what is in the file now.</Note>}
        {tab === 'setup' && <Setup a={a} set={set} setA={setA} isNew={isNew} name={name} bad={bad} dirty={dirty} />}
        {tab === 'skills' && <Knowledge a={a} set={set} />}
        {tab === 'work' && <PastWork name={name} />}
      </div>
      {say === 'outside' && <SaveOutside a={a} saved={saved} busy={busy} onSave={save} onClose={() => setSay(null)} />}
      {testing && <Test name={name} onClose={() => setTesting(false)} />}
      {ask}
    </Page>
  );
}

/** A file that was written by hand gets the Studio's own form when it is saved. Say so first, and show the new file. */
function SaveOutside({ a, saved, busy, onSave, onClose }) {
  const changes = useMemo(() => changesOf(saved, a), [saved, a]); const [file, setFile] = useState(null); const [open, setOpen] = useState(false);
  useEffect(() => { if (open && !file) api.post('/api/agents/preview', { agent: a }).then((r) => setFile(r.markdown)).catch((e) => setFile(e.message)); }, [open, file, a]);
  return (
    <Dialog title="Write this agent’s file again?" sub={saved.editedOutside ? 'The file was changed outside the Studio.' : 'The file was written outside the Studio.'} width={620} onClose={onClose}
      footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" busy={busy} onClick={onSave}>Save</Button></>}>
      <div className={s.stack}>
        <ul className={s.dots}>
          <li>You changed: <b>{andList(changes) || 'nothing'}</b>.</li>
          <li>Its instructions are kept word for word, under the heading “How you work”.</li>
          <li>The Studio adds a list of what the agent may use, and its own first line.</li>
          <li>Settings at the top of the file that the Studio does not know are left out.</li>
          <li>Only <code>{saved.file || `.claude/agents/${saved.name}.md`}</code> changes. Claude Code can still use it.</li>
        </ul>
        <details className={s.fold2} onToggle={(e) => setOpen(e.currentTarget.open)}><summary>See the new file</summary>{file === null ? <Skeleton lines={4} /> : <pre className={s.file}>{file}</pre>}</details>
      </div>
    </Dialog>
  );
}

function Test({ name, onClose }) {
  const router = useRouter(); const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [bad, setBad] = useState('');
  const run = async () => { setBusy(true); setBad(''); try { const r = await api.post(`/api/agents/${encodeURIComponent(name)}/test`, { prompt: text.trim() }); router.push(`/projects/${r.id}/details`); } catch (e) { setBad(e.message); setBusy(false); } };
  return (
    <Dialog title={`Test ${agentTitle(name)}`} sub="It does one small task in its own folder. You see the work live." onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" busy={busy} disabled={!text.trim()} onClick={run}>Start test</Button></>}>
      <div className={s.stack}>
        <Field label="Task" error={bad}><Textarea value={text} onChange={setText} rows={4} placeholder="For example: write three openings about electric scooters" data-autofocus /></Field>
        <p className={s.quiet}>The test uses the agent’s real model and account. In a test nothing is sent, posted or bought through connected apps.</p>
      </div>
    </Dialog>
  );
}
