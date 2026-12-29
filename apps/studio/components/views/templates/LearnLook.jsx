'use client';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Dialog, Field, Input, ModelTag, Note, Radio, Skeleton, Textarea, modelOptionsUrl, useApi } from '@/components/kit';
import { useStudio } from '@/components/Shell';
import { api } from '@/lib/api';
import { count } from '@/lib/ago';
import { choiceOf } from '@/lib/agents';
import { levels, open as openFlow, stepName, waits } from '../workflows/model';
import s from './Templates.module.css';

/** The three ways the Studio can learn today. Each is a normal workflow, so its steps and models can be changed there. */
const WAYS = [
  { value: 'reel', flow: 'template-miner', label: 'Copy the idea of a reel', hint: 'Its hook, scenes, colours and pace become a reel look you can start from.', field: 'Links to reels', help: 'One on each line.', example: 'https://www.instagram.com/reel/…', many: true, ends: 'You find it under Reel looks.' },
  { value: 'channel', flow: 'channel-learner', label: 'Learn the style of a channel', hint: 'What repeats across its reels becomes your own look, with new scene parts.', field: 'Link to the Instagram channel', example: 'https://www.instagram.com/name/', reels: true, ends: 'You find it under Your looks, after you approve it.' },
  { value: 'study', flow: 'reference-lab', label: 'Only study a reel', hint: 'A report on why it works. Nothing is added to your templates.', field: 'Link to the reel', example: 'https://www.instagram.com/reel/…', ends: 'You read the report in the project.' },
];
const isLink = (t) => /^https?:\/\/\S+\.\S+$/i.test(t.trim()) || /^[~/]\S/.test(t.trim());

export default function LearnLook({ first, onClose }) {
  const router = useRouter(); const { connections } = useStudio();
  const [way, setWay] = useState(first); const [link, setLink] = useState(''); const [reels, setReels] = useState('12'); const [busy, setBusy] = useState(false); const [bad, setBad] = useState('');
  const flows = useApi('/api/pipelines'); const agents = useApi('/api/agents').data; const options = useApi(modelOptionsUrl('')).data; const times = useApi('/api/stage-times').data;
  const w = WAYS.find((x) => x.value === way); const p = flows.data?.find((x) => x.id === w.flow); const stages = p && !p.error ? openFlow(p).stages : [];
  const links = link.split('\n').map((x) => x.trim()).filter(Boolean); const good = links.length > 0 && links.every(isLink) && (w.many || links.length === 1);
  const start = async () => {
    if (!good) { setBad(w.many ? 'Put one link on each line, starting with https://' : 'Paste one link, starting with https://'); return; }
    setBusy(true); setBad('');
    try { const r = await api.post('/api/runs', { pipelineId: w.flow, goal: w.reels ? `${links[0]}  ·  ${Math.min(40, Math.max(1, parseInt(reels, 10) || 12))} reels` : links.join('\n') }); router.push(`/projects/${r.id}`); } catch (e) { setBad(e.message); setBusy(false); }
  };
  const ai = stages.filter((x) => x.agent && !x.tool).map((x) => ({ x, c: choiceOf({ modelRef: x.modelRef, backupRef: x.backupRef, agent: agents?.find((a) => a.name === x.agent), connections: connections.list, options }) }));
  const paid = ai.some(({ c }) => connections.list?.find((k) => k.id === c.first.connection)?.pays === 'paid'); const total = levels(stages).reduce((t, g) => t + Math.max(0, ...g.map((x) => times?.[x.id]?.min || 0)), 0); const allTimed = stages.length > 0 && stages.every((x) => times?.[x.id]);
  return (
    <Dialog title="Learn a look from a reel" width={620} onClose={onClose} footerStart={p && <Button kind="ghost" href={`/workflows/${w.flow}`}>Change the steps</Button>} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" busy={busy} disabled={!link.trim() || !stages.length || p?.problems?.length > 0} onClick={start}>Start</Button></>}>
      <div className={s.learn}>
        <Radio label="What to learn" value={way} onChange={(v) => { setWay(v); setBad(''); }} options={WAYS} />
        <div className={w.reels ? s.linkRow : ''}>
          <Field label={w.field} hint={w.help} error={bad}>{w.many ? <Textarea value={link} onChange={(v) => { setLink(v); setBad(''); }} rows={2} grow placeholder={w.example} spellCheck={false} /> : <Input value={link} onChange={(v) => { setLink(v); setBad(''); }} placeholder={w.example} spellCheck={false} inputMode="url" />}</Field>
          {w.reels && <Field label="How many reels"><Input type="number" min="1" max="40" value={reels} onChange={setReels} /></Field>}
        </div>
        <section className={s.plan} aria-label="What will happen">
          <h3>What will happen</h3>
          {!flows.data ? <Skeleton lines={3} /> : !stages.length ? <Note tone="bad" title={`The workflow “${w.flow}” is missing`}>Without it the Studio can’t learn this.</Note> : p.problems?.length ? <Note tone="bad" title="This workflow has something to fix first" action={<Button href={`/workflows/${w.flow}`}>Open it</Button>} /> : (
            <>
              <ol>{stages.map((x) => { const c = ai.find((k) => k.x.key === x.key)?.c; return <li key={x.key}><span><b>{stepName(x.id)}</b><small>{x.agent && !x.tool ? x.forEach ? 'Once for each reel' : x.outputs[0]?.description : 'Runs on your computer, no AI'}{waits(stages, x.key) ? '. Then you approve' : ''}</small></span>{c && <ModelTag name={c.first.name} connection={c.first.connection} />}</li>; })}</ol>
              <p>{paid ? 'Some steps use an account that costs money for each use. ' : 'It uses your AI plans, no paid use. '}The reels are downloaded to this computer and never shared. Nothing is posted. {allTimed && total >= 1 ? `It takes about ${Math.round(total)} minutes. ` : ''}{w.ends}</p>
              {ai.some(({ c }) => c.state === 'connect') && <Note tone="turn" title="An AI account needs you to sign in first" action={<Button href="/ai-models">Open AI models</Button>}>The {count(ai.filter(({ c }) => c.state === 'connect').length, 'step')} that need it will wait.</Note>}
            </>
          )}
        </section>
      </div>
    </Dialog>
  );
}
