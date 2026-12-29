'use client';
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import { AppLogo, Button, Checkbox, Field, Input, ModelPicker, Note, Row, Select, Skeleton, Switch, Textarea, modelOptionsUrl, useApi, useToast } from '@/components/kit';
import { useMeta, useStudio } from '@/components/Shell';
import { api } from '@/lib/api';
import { DEFAULT_BACKUP, agentTitle, choiceOf, needsOfAgent, refOf } from '@/lib/agents';
import { shortOf } from '../apps/catalog';
import Advanced from './Advanced';
import { EFFORT, slug } from './data';
import s from './Agents.module.css';

const USUAL = 'agent/backup';

export default function Setup({ a, set, setA, isNew, name, bad, dirty }) {
  const meta = useMeta(); const { connections } = useStudio(); const needs = needsOfAgent(a);
  const flows = useApi('/api/pipelines').data; const options = useApi(modelOptionsUrl(needs)).data; const rec = useApi('/api/models').data?.recommended?.[name];
  const users = (flows || []).filter((p) => p.stages?.some((x) => x.agent === name));
  const id = slug(a.name); const ref = refOf(a);
  const c = choiceOf({ modelRef: ref, agent: a, connections: connections.list, options });
  const blocked = options?.flatMap((g) => g.models).find((m) => m.ref === ref)?.blocked;
  const nameOf = (r) => options?.flatMap((g) => g.models).find((m) => m.ref === r)?.name;
  const better = rec && `claude-plan/${rec.model}` !== ref && nameOf(`claude-plan/${rec.model}`);
  // The usual backup is one more line in the list, so it can be chosen again after another one.
  const backups = useMemo(() => options?.map((g) => (g.connection.id !== 'claude-plan' ? g : { ...g, models: [{ ref: USUAL, id: USUAL, name: 'Usual backup', hint: 'Claude takes over', pays: 'plan' }, ...g.models] })), [options]);

  return (
    <>
      <div className={s.columns}>
        <div className={s.col}>
          <div>
            <Field label="Model"><ModelPicker width="100%" value={ref} needs={needs} onChange={set('modelRef')} /></Field>
            {blocked && <p className={s.warnLine}>{typeof blocked === 'string' ? blocked : 'This model can’t do this job.'}</p>}
            {better && <p className={s.after}>Suggested: {better}. {rec.why} <button type="button" className={s.textButton} onClick={() => set('modelRef')(`claude-plan/${rec.model}`)}>Use it</button></p>}
          </div>
          <Field label="Effort" hint="How long the model thinks before it answers."><Select width="100%" value={a.effort} onChange={set('effort')} options={(meta?.efforts || Object.keys(EFFORT)).map((v) => ({ value: v, label: EFFORT[v]?.[0] || v, hint: EFFORT[v]?.[1] }))} /></Field>
          <div>
            <Field label="Name" error={bad.name}><Input value={a.name} onChange={set('name')} placeholder="script-writer" spellCheck={false} /></Field>
            {id && <p className={s.after}>Shown as “{agentTitle(id)}”, saved as {id}.</p>}
            {!isNew && id !== name && users.length > 0 && <div className={s.gap}><Note tone="turn" title={`${users.length} workflow${users.length > 1 ? 's use' : ' uses'} the old name`}>Choose this agent again in {users.map((u) => u.name).join(', ')} after you save.</Note></div>}
          </div>
          <Field label="When to use it" hint="Claude reads this line to decide when to hand work over." error={bad.description}><Textarea value={a.description} onChange={set('description')} rows={3} grow placeholder="After the research is done, to write the script of a reel." /></Field>
          <Field label="Goal" hint="What it is for, in one or two sentences. Optional."><Textarea value={a.goal} onChange={set('goal')} rows={2} grow placeholder="Turn the research into a script under 90 seconds." /></Field>
          {!isNew && flows && <section><h3 className={s.h3}>Used in</h3>{users.length ? <div className={s.chips}>{users.map((u) => <Link key={u.id} className={s.chipLink} href={`/workflows/${u.id}`}>{u.name}</Link>)}</div> : <p className={s.quiet}>No workflow uses this agent yet.</p>}</section>}
        </div>
        <div className={s.col}>
          <section>
            <h3>Backup</h3>
            <p className={s.hint}>Used only when the first model is unavailable. The step is labelled when this happens.</p>
            <div className={s.backup}><ModelPicker width="100%" label="Backup" allowNone value={a.backupRef || USUAL} options={backups || [{ connection: { id: 'claude-plan', status: 'checking' }, models: [{ ref: USUAL, name: 'Usual backup' }] }]} disabled={!backups} onChange={(r) => set('backupRef')(r === USUAL ? '' : r)} /></div>
            {c.none && a.backupRef !== 'none' && <p className={s.after}>{a.backupRef && a.backupRef !== DEFAULT_BACKUP ? 'This is the same model on the same account, so it can’t help. The step waits for you.' : 'This agent already runs on Claude, so there is nothing to switch to. The step waits for you. Choose a model on another account to change that.'}</p>}
            <div className={s.locked}><Checkbox checked disabled onChange={() => {}} label="Ask me before switching from a plan to paid use" hint="Always on, so a backup never costs money without your yes." /></div>
          </section>
          <Job a={a} set={set} setA={setA} isNew={isNew} />
          <Apps a={a} set={set} />
        </div>
      </div>
      <Advanced a={a} set={set} isNew={isNew} name={name} users={users} dirty={dirty} />
    </>
  );
}

function Job({ a, set, setA }) {
  const toast = useToast(); const [busy, setBusy] = useState(false); const skills = useApi('/api/skills').data;
  const draft = async () => {
    if (!a.goal.trim() && !a.name.trim()) { toast('Write a name or a goal first. Then Claude can draft the rest.', 'error'); return; }
    setBusy(true); const before = a;
    try {
      const { draft: d } = await api.post('/api/agents/draft', { name: a.name, goal: a.goal, description: a.description }, 200000);
      const known = (d.skills || []).filter((n) => skills?.some((k) => k.enabled && k.name === n));
      setA((x) => ({ ...x, name: x.name || d.name || '', description: x.description || d.description || '', instructions: d.instructions || x.instructions, guardrails: [...new Set([...x.guardrails, ...(d.guardrails || [])])],
        tools: d.tools?.length ? d.tools : x.tools, bashAllow: d.bashAllow?.length ? d.bashAllow : x.bashAllow, skills: [...new Set([...x.skills, ...known])] }));
      toast('Draft ready. Read it, then save.', { action: { label: 'Undo', onClick: () => setA(before) } });
    } catch (e) { toast(e.message.split('\n')[0], 'error'); }
    setBusy(false);
  };
  return (
    <section>
      <div className={s.headRow}><h3 id="job">Job</h3><Button size="sm" kind="ghost" icon={Sparkles} busy={busy} onClick={draft} title="Uses your Claude plan. Can take a minute or two.">{busy ? 'Claude is writing' : 'Draft with Claude'}</Button></div>
      <Textarea aria-labelledby="job" value={a.instructions} onChange={set('instructions')} rows={3} grow maxHeight={440} placeholder="Write three openings, then a full script in short spoken lines. Use only facts from the research step." />
    </section>
  );
}

/** Connected apps first. The rest can be switched on after they are connected. */
function Apps({ a, set }) {
  const { data, error, reload } = useApi('/api/apps'); const [all, setAll] = useState(false);
  const mine = a.apps || []; const known = data || []; const lost = mine.filter((id) => data && !known.some((x) => x.id === id)).map((id) => ({ id, name: id, connected: false }));
  const first = [...known, ...lost].filter((x) => x.connected || mine.includes(x.id)); const rest = known.filter((x) => !first.includes(x));
  const shown = [...first, ...(all ? rest : rest.slice(0, Math.max(0, 3 - first.length)))]; const more = first.length + rest.length - shown.length;
  return (
    <section>
      <h3 className={s.h3}>Apps it can use</h3>
      {!data ? (error ? <p className={s.warnLine}>{error.message} <button type="button" className={s.textButton} onClick={reload}>Try again</button></p> : <Skeleton rows={3} height={48} />) : (
        <div className={s.apps}>
          {shown.map((x) => {
            const on = mine.includes(x.id);
            return (
              <Row key={x.id} icon={<AppLogo id={x.id} name={x.name} size={34} />} title={x.name} sub={x.connected ? shortOf(x) : on ? 'Not connected. The agent works without it.' : 'Not connected'}>
                {!x.connected && <Link className={s.textLink} href={`/apps?app=${x.id}`}>Connect</Link>}
                <Switch label={`Let this agent use ${x.name}`} checked={on} disabled={!x.connected && !on} onChange={(v) => set('apps')(v ? [...mine, x.id] : mine.filter((i) => i !== x.id))} />
              </Row>
            );
          })}
          {more > 0 && <button type="button" className={`${s.textButton} ${s.more}`} onClick={() => setAll(true)}>Show {more} more</button>}
        </div>
      )}
    </section>
  );
}
