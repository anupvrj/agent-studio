'use client';
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { Button, Card, Checkbox, Dialog, Field, Input, ModelPicker, Radio, Row, Select, useApi, useToast } from '@/components/kit';
import { modelOptionsUrl } from '@/components/kit/ModelPicker';
import { useMeta, useWorkspace } from '@/components/Shell';
import { api } from '@/lib/api';
import { count } from '@/lib/ago';
import { LENGTHS, SHAPES } from '@/lib/drafts';
import { PROJECT_STEPS } from '@/lib/project';
import { lengthWords, upper } from '@/lib/words';
import { FolderRow, VoiceRow } from './VoiceAndFiles';
import s from './Settings.module.css';

const NAME = Object.fromEntries(PROJECT_STEPS);
export const checkWords = (l) => (l === null ? 'As each workflow says' : l.length ? upper(l.map((x) => NAME[x]?.toLowerCase() || x).join(', ')) : 'Nowhere');

export default function General({ d, save }) {
  const n = d.newProjects; const [edit, setEdit] = useState(false); const set = (patch, text) => save({ newProjects: patch }, text); const ws = useWorkspace();
  const lengths = [...new Set([...LENGTHS, n.seconds])].sort((a, b) => a - b);
  return (
    <>
      <Card band title={ws.many ? `New projects in ${ws.name}` : 'New projects'} className={`${s.group} ${s.wrap}`}>
        <Row title="Length and shape"><span className={s.pair}>
          <Select align="end" label="Length" value={n.seconds} options={lengths.map((x) => ({ value: x, label: lengthWords(x) }))} onChange={(seconds) => set({ seconds }, `New projects are ${lengthWords(seconds)} long.`)} />
          <Select align="end" label="Shape" value={n.shape} options={SHAPES} onChange={(shape) => set({ shape })} /></span></Row>
        <Row title="How agents work">
          <Select align="end" label="How agents work" value={n.mode} onChange={(mode) => set({ mode }, mode === 'auto' ? 'New projects run on their own.' : 'New projects ask you on the way.')} options={[{ value: 'ask', label: 'Ask me', hint: 'Stop at every checkpoint' }, { value: 'auto', label: 'Autonomous', hint: 'Decide alone. Still ask before voice credits and at the storyboard' }]} /></Row>
        <Row title="Checkpoints"><Button iconEnd={ChevronDown} aria-haspopup="dialog" aria-label={`Checkpoints: ${checkWords(n.checkpoints)}`} onClick={() => setEdit(true)}>{checkWords(n.checkpoints)}</Button></Row>
        <VoiceRow d={d} save={save} />
      </Card>
      <Card band title="Your own files" className={`${s.group} ${s.wrap}`}><FolderRow kind="music" d={d} save={save} /><FolderRow kind="brand" d={d} save={save} /></Card>
      <Reels d={d} save={save} />
      <Agents d={d} save={save} />
      <About />
      {edit && <Checkpoints value={n.checkpoints} onClose={() => setEdit(false)} onSave={(checkpoints) => { setEdit(false); set({ checkpoints }, 'Checkpoints saved.'); }} />}
    </>
  );
}

function Checkpoints({ value, onClose, onSave }) {
  const [own, setOwn] = useState(value !== null); const [list, setList] = useState(value || ['script', 'storyboard', 'audio', 'video']);
  const flip = (id, on) => setList(on ? [...list, id] : list.filter((x) => x !== id));
  return (
    <Dialog title="Where should agents wait for you?" sub="For new projects. You can change it for each one." onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" onClick={() => onSave(own ? PROJECT_STEPS.map(([id]) => id).filter((x) => list.includes(x)) : null)}>Save</Button></>}>
      <Radio label="Where agents wait" value={own ? 'own' : 'flow'} onChange={(v) => setOwn(v === 'own')} options={[{ value: 'flow', label: 'As each workflow says', hint: 'Every workflow has its own checkpoints' }, { value: 'own', label: 'After the steps I choose' }]} />
      {own && <div className={s.checks}>{PROJECT_STEPS.map(([id, name]) => <Checkbox key={id} label={name} checked={list.includes(id)} onChange={(on) => flip(id, on)} />)}{!list.length && <p className={s.quiet}>Agents then go on without showing you the steps. Questions about sending, posting and credits still follow your permissions.</p>}</div>}
    </Dialog>
  );
}

/** The folder with copies of the finished reels. */
function Reels({ d, save }) {
  const toast = useToast(); const { many } = useWorkspace(); const [edit, setEdit] = useState(null); const [busy, setBusy] = useState(false);
  const open = async () => { try { await api.post('/api/settings/open-reels', {}); } catch (e) { toast(e.message, 'error'); } };
  const keep = async (dir) => { setBusy(true); const ok = await save({ reelsDir: dir }, 'New reels go to this folder.'); setBusy(false); if (ok) setEdit(null); };
  return (
    <Card band title="Finished reels" className={`${s.group} ${s.wrap}`}>
      <Row title="Folder" sub={d.reelsShown}><span className={s.pair}><Button onClick={open}>Show in Finder</Button><Button onClick={() => setEdit(d.reelsRoot)}>Change</Button></span></Row>
      {edit !== null && (
        <Dialog title="Where should finished reels go?" sub={`Each project gets its own folder there.${many ? ' Workspaces other than the first one have a folder with their name in it.' : ''} Reels that are saved already stay where they are.`} onClose={() => setEdit(null)}
          footer={<>{d.reelsDir && <Button disabled={busy} onClick={() => keep(null)}>Use Movies/Agent Studio</Button>}<Button onClick={() => setEdit(null)}>Cancel</Button><Button kind="primary" busy={busy} disabled={!edit.trim()} onClick={() => keep(edit.trim())}>Save</Button></>}>
          <Field label="Folder"><Input value={edit} onChange={setEdit} placeholder="~/Movies/Agent Studio" /></Field>
        </Dialog>)}
    </Card>
  );
}

function Agents({ d, save }) {
  const opts = useApi(modelOptionsUrl('')); const best = d.suggestedAgents;
  // The chat runs on Claude or Codex. "Default model" is what that program picks itself.
  const options = useMemo(() => opts.data?.filter((g) => ['claude', 'openai'].includes(g.connection.provider)).map((g) => ({ ...g, models: [{ ref: `${g.connection.id}/inherit`, id: 'inherit', name: 'Default model', hint: 'What the account uses by itself', pays: g.connection.pays }, ...g.models] })), [opts.data]);
  const early = [{ connection: { id: d.chatRef.split('/')[0], status: 'checking' }, models: [{ ref: d.chatRef, id: 'x', name: d.chatRef.endsWith('/inherit') ? 'Default model' : d.chatRef.split('/')[1] }] }];
  return (
    <Card band title="Agents" className={`${s.group} ${s.wrap}`}>
      <Row title="Agents at the same time" sub={d.concurrency > best ? `More than ${best} can make this computer slow` : undefined}>
        <Select align="end" label="Agents at the same time" value={d.concurrency} options={Array.from({ length: 12 }, (_, i) => i + 1).map((x) => ({ value: x, label: count(x, 'agent'), hint: x === best ? 'Good for this computer' : undefined }))}
          onChange={(x) => save({ concurrency: x }, `Up to ${count(x, 'agent')} at the same time.`)} /></Row>
      <Row title="Chat model"><ModelPicker label="Chat model" width={250} value={d.chatRef} options={options || early} disabled={!options} onChange={(chatRef, m) => save({ chatRef }, `The chat uses ${m?.name || 'this model'}.`)} /></Row>
    </Card>
  );
}

function About() {
  const meta = useMeta(); const { data, error } = useApi('/api/setup'); const tool = (id) => data?.tools.find((t) => t.id === id);
  const say = (id) => { const t = tool(id); return !t ? (error ? 'Not known' : 'Checking') : t.installed ? t.version || 'Installed' : 'Not installed'; };
  return (
    <Card band title="About" className={s.group}>
      <Row title="Agent Studio"><span className={s.value}>{meta?.version ? `Version ${meta.version}` : ''}</span></Row>
      <Row title="Claude Code"><span className={s.value}>{say('claude')}</span></Row>
      <Row title="Codex"><span className={s.value}>{say('codex')}</span></Row>
      <Row title="FFmpeg"><span className={s.value}>{say('ffmpeg')}</span></Row>
      <p className={s.foot}>Which model does which step is in <Link href="/ai-models?tab=steps">AI models</Link>.</p>
    </Card>
  );
}
