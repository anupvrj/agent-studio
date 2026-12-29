'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Plus, X } from 'lucide-react';
import { Button, Checkbox, Field, IconButton, Input, Menu, Note, Select, Switch, Textarea } from '@/components/kit';
import { agentTitle } from '@/lib/agents';
import StepModel from './StepModel';
import { before, change, link, nextOf, renameOutput, setWaits, stepName, typed, unlink, waits } from './model';
import s from './Workflows.module.css';

/** Everything about one step. `stages` is the whole list, because a change here can touch the steps after it. */
export default function StepPanel({ step, stages, setStages, agents, connections, problems, menu }) {
  const [more, setMore] = useState('');
  const set = (patch) => setStages((l) => change(l, step.key, patch));
  const agent = agents?.find((a) => a.name === step.agent); const next = nextOf(stages, step.key);
  const shared = [...new Set(next.flatMap((n) => n.needs))].filter((k) => k !== step.key && waits(stages, k) && next.some((n) => nextOf(stages, k).includes(n))).map((k) => stepName(stages.find((x) => x.key === k)?.id));
  const agentList = [...(step.tool ? [{ value: '', label: 'None' }] : []), ...(agents || []).map((a) => ({ value: a.name, label: agentTitle(a.name), hint: a.description?.slice(0, 90) })), ...(step.agent && agents && !agent ? [{ value: step.agent, label: step.agent, hint: 'Does not exist' }] : [])];
  const fold = (id, title, sub, body) => (
    <section className={s.fold}>
      <button type="button" aria-expanded={more === id} onClick={() => setMore(more === id ? '' : id)}><span><b>{title}</b><small>{sub}</small></span><ChevronDown size={16} aria-hidden className={more === id ? s.up : ''} /></button>
      {more === id && <div className={s.foldBody}>{body}</div>}
    </section>
  );
  const reads = step.needs.map((k) => stages.find((x) => x.key === k)).filter(Boolean);
  const others = stages.filter((x) => x.key !== step.key && !step.needs.includes(x.key) && !before(stages, x.key).has(step.key));
  return (
    <section className={s.panel} aria-label={`Step ${stepName(step.id)}`}>
      <header><h3>{stepName(step.id)}</h3><Menu label={`More for ${stepName(step.id)}`} size="sm" items={menu} /></header>
      {problems.map((p) => <Note key={p.text} tone="bad" title={p.text} action={p.fix && <Button onClick={() => setStages(p.fix)}>{p.label}</Button>} />)}
      {step.tool && <p className={s.quiet}>This step runs a script on your computer, <code>{step.tool}</code>. It needs no AI. {step.agent ? 'The agent below only steps in when the script can’t do it.' : ''}</p>}
      <div className={s.grid}>
        <div><Field label={step.tool ? 'If the script can’t do it' : 'Agent'}><Select width="100%" value={step.agent} placeholder="Choose an agent" onChange={(v) => set(step.tool ? { agent: v, fallbackAgent: v || undefined } : { agent: v })} options={agentList} /></Field>{agent && <p className={s.after}><Link href={`/agents/${agent.name}`}>Open this agent</Link></p>}</div>
        {agent && <Field label="Model"><StepModel step={step} agent={agent} connections={connections} onChange={(modelRef) => set({ modelRef })} /></Field>}
        {agent && <Field label="Backup"><StepModel backup step={step} agent={agent} connections={connections} onChange={(backupRef) => set({ backupRef })} /></Field>}
        <div><Field label="After this step"><Select width="100%" value={next.length && waits(stages, step.key) ? 'wait' : 'go'} disabled={!next.length} onChange={(v) => setStages((l) => setWaits(l, step.key, v === 'wait'))} options={[{ value: 'go', label: next.length ? 'Continue by itself' : 'The project is done' }, { value: 'wait', label: 'Wait for my approval', hint: `${next.map((n) => stepName(n.id)).join(' and ')} starts when you approve` }]} /></Field>{shared.length > 0 && <p className={s.after}>You approve it together with {shared.join(' and ')}.</p>}</div>
      </div>
      {fold('files', 'What it reads and writes', `Reads from ${reads.length ? reads.map((r) => stepName(r.id)).join(', ') : 'your brief only'}. Writes ${step.outputs.length ? step.outputs.map((o) => o.file).join(', ') : 'no listed file'}.`, (
        <>
          <div>
            <h4>Reads</h4>
            {!reads.length && <p className={s.quiet}>Only the brief of the project.</p>}
            {reads.map((r) => (
              <div key={r.key} className={s.reads}>
                <div><b>{stepName(r.id)}</b><IconButton size="sm" icon={X} label={`Stop reading from ${stepName(r.id)}`} onClick={() => setStages((l) => unlink(l, r.key, step.key))} /></div>
                {r.outputs.map((o) => { const ref = `${r.key}.${o.name}`; return <Checkbox key={o.name} label={o.name} hint={[o.file, o.description].filter(Boolean).join('. ')} checked={step.inputs.includes(ref)} onChange={(on) => set({ inputs: on ? [...step.inputs, ref] : step.inputs.filter((x) => x !== ref) })} />; })}
                {!r.outputs.length && <p className={s.quiet}>It lists no files. Its whole folder can be read.</p>}
              </div>
            ))}
            {others.length > 0 && <Select value="" label="Read from another step" placeholder="Read from another step" onChange={(k) => setStages((l) => link(l, k, step.key))} options={others.map((x) => ({ value: x.key, label: stepName(x.id), hint: 'This step then waits for it' }))} />}
          </div>
          <div>
            <h4>Writes</h4>
            <p className={s.quiet}>The step fails when one of these files is missing, so the next step never starts on nothing.</p>
            {step.outputs.map((o, i) => (
              <div key={i} className={s.output}>
                <Input label="Name" value={o.name} placeholder="script" onChange={(v) => setStages((l) => renameOutput(l, step.key, i, typed(v)))} />
                <Input label="File" value={o.file} placeholder="script.md" spellCheck={false} onChange={(v) => set({ outputs: step.outputs.map((x, j) => (j === i ? { ...x, file: v } : x)) })} />
                <Input label="What is in it" value={o.description} placeholder="What is in it" onChange={(v) => set({ outputs: step.outputs.map((x, j) => (j === i ? { ...x, description: v } : x)) })} />
                <IconButton icon={X} label={`Remove ${o.file || 'this file'}`} onClick={() => set({ outputs: step.outputs.filter((_, j) => j !== i) })} />
              </div>
            ))}
            <Button size="sm" icon={Plus} onClick={() => { let n = step.outputs.length + 1; while (step.outputs.some((o) => o.name === `file-${n}`)) n += 1; set({ outputs: [...step.outputs, { name: `file-${n}`, file: `file-${n}.md`, description: '' }] }); }}>Add a file</Button>
          </div>
        </>
      ))}
      {fold('more', 'Instructions and limits', [step.instructions ? 'Has its own instructions' : 'No extra instructions', step.maxMinutes ? `stops after ${step.maxMinutes} min` : 'no time limit'].join(', '), (
        <>
          <Field label="Extra instructions" hint="Added to the agent’s job, for this step only."><Textarea value={step.instructions} onChange={(v) => set({ instructions: v })} rows={3} grow maxHeight={360} placeholder="Keep it under 90 seconds." /></Field>
          <div className={s.grid}>
            <Field label="Name of the step" hint="Small letters with dashes. Also the name of its folder."><Input value={step.id} spellCheck={false} onChange={(v) => set({ id: typed(v) })} /></Field>
            <Field label="Time limit in minutes" hint="Empty means the usual limit."><Input type="number" min="1" inputMode="numeric" value={step.maxMinutes || ''} placeholder="No own limit" onChange={(v) => set({ maxMinutes: Number(v) > 0 ? Number(v) : undefined })} /></Field>
            {step.forEach && <Field label="How many at once" hint={`This step works on each item of “${step.forEach.from}”, side by side.`}><Input type="number" min="1" max="8" value={step.maxParallel || ''} placeholder="As the workflow says" onChange={(v) => set({ maxParallel: Number(v) > 0 ? Math.min(8, Number(v)) : undefined })} /></Field>}
          </div>
          <Checkbox checked={step.gate === 'approval'} onChange={(on) => set({ gate: on ? 'approval' : 'none' })} label="Ask me before this step starts" hint="The same as “Wait for my approval” on the step before it." />
          {(step.apps?.length > 0 || step.askFirst) && <p className={s.quiet}>{step.apps?.length > 0 && `May use only: ${step.apps.map((a) => a.id).join(', ')}. `}{step.askFirst && 'Asks you before anything leaves your computer.'}</p>}
        </>
      ))}
    </section>
  );
}

/** What always holds. These are not choices, so the switches are locked and say so. */
export function Always() {
  return (
    <section className={s.side}>
      <h3>When you ask for a change</h3>
      <p>Only the parts that depend on your change run again. Approved and locked scenes stay as they are.</p>
      <div className={s.lockedRow}><div><b>Keep every version</b><small>Always on</small></div><Switch checked disabled label="Keep every version, always on" onChange={() => {}} /></div>
      <div className={s.lockedRow}><div><b>Try again when the connection fails</b><small>Always on, up to 3 times</small></div><Switch checked disabled label="Try again when the connection fails, always on" onChange={() => {}} /></div>
    </section>
  );
}
