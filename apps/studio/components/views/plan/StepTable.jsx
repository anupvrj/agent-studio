'use client';
import React, { useId, useState } from 'react';
import { ChevronDown, ChevronRight, RotateCcw } from 'lucide-react';
import { Button, ModelPicker, splitRef, Status, Switch } from '@/components/kit';
import { took, upper } from '@/lib/words';
import s from './StepTable.module.css';

const none = 'No backup, wait for me';
const mins = (n) => took(Math.max(1, Math.round(n)) * 60000);

/** The six parts of a video. Each opens into the agents that do it: their model, backup and checkpoint. */
export default function StepTable({ plan, save }) {
  const changed = plan.edited;
  return (
    <section aria-label="Steps">
      <div className={s.table} role="table" aria-label="Steps of this project">
        <div className={`${s.row} ${s.head}`} role="row">{['Step', 'What happens', 'AI', 'Time', 'Checkpoint'].map((h) => <span key={h} role="columnheader">{h}</span>)}</div>
        {plan.groups.map((g) => <Group key={g.id} g={g} save={save} />)}
      </div>
      <div className={s.under}><p>Times come from your earlier projects.</p>{changed && <Button size="sm" kind="ghost" icon={RotateCcw} onClick={() => save({ reset: true })}>Undo my changes to the steps</Button>}</div>
    </section>
  );
}

function Group({ g, save }) {
  const [open, setOpen] = useState(false); const id = useId();
  const live = g.rows.filter((r) => !r.skipped); const agents = live.filter((r) => r.canPickModel);
  const models = [...new Set(agents.map((r) => r.modelRef))]; const gates = live.filter((r) => r.checkpoint);
  const mixed = [...new Set(agents.map((r) => r.modelName || splitRef(r.modelRef).model))].join(', ');
  const known = live.filter((r) => r.minutes != null); const sum = known.reduce((a, r) => a + r.minutes, 0);
  const names = live.map((r) => r.name); const what = names.length ? upper(names.join(', ').toLowerCase()) : 'Not needed: you gave a finished script';
  return (
    <>
      <div className={`${s.row} ${open ? s.opened : ''}`} role="row">
        <span role="cell" className={s.name}><button type="button" aria-expanded={open} aria-controls={open ? id : undefined} aria-label={`${g.name}, agents and settings`} onClick={() => setOpen(!open)}><ChevronRight size={15} strokeWidth={2} aria-hidden />{g.name}</button></span>
        <span role="cell" className={s.what} title={what}>{what}</span>
        <span role="cell" data-label="AI">{!agents.length ? <span className={s.dim}>{live.length ? 'No AI, runs here' : 'Skipped'}</span>
          : models.length > 1 ? <Button wide className={s.mixed} iconEnd={ChevronDown} aria-expanded={open} aria-label={`Models for ${g.name}: ${mixed}`} onClick={() => setOpen(!open)}><span>{mixed}</span></Button>
          : <ModelPicker label={`Model for ${g.name}`} width="100%" needs={['tools']} value={models[0]} onChange={(ref) => save({ steps: Object.fromEntries(agents.map((r) => [r.stageId, { modelRef: ref }])) })} />}</span>
        <span role="cell" data-label="Time" className={s.time}>{!live.length ? 'None' : !known.length ? 'Not known yet' : known.length < live.length ? `Over ${mins(sum)}` : mins(sum)}</span>
        <span role="cell" data-label="Checkpoint" className={s.gate}>{gates.length ? <Status tone="turn" pill>You approve</Status> : <span className={s.auto}>Automatic</span>}</span>
      </div>
      {open && <div id={id} role="row" className={s.inner}><div role="cell">{g.rows.map((r) => <Agent key={r.stageId} r={r} save={save} />)}</div></div>}
    </>
  );
}

function Agent({ r, save }) {
  const set = (c) => save({ steps: { [r.stageId]: c } });
  return (
    <article className={r.skipped ? s.skipped : ''}>
      <header>
        <div><h4>{r.name}</h4><p>{r.skipped ? `Skipped. ${r.skipWhy || ''}` : r.what}</p></div>
        {!r.skipped && <span>{r.minutes == null ? 'Time not known yet' : mins(r.minutes)}</span>}
      </header>
      {!r.skipped && (
        <div className={s.set}>
          {r.canPickModel ? <><label><span>Model</span><ModelPicker label={`Model for ${r.name}`} width="100%" needs={['tools']} value={r.modelRef} onChange={(modelRef) => set({ modelRef })} /></label>
            <label><span>Backup</span><ModelPicker label={`Backup for ${r.name}`} width="100%" needs={['tools']} allowNone noneLabel={none} value={r.backupRef || 'none'} onChange={(backupRef) => set({ backupRef })} /></label></> : <p className={s.dim}>A program on this computer does this. It uses no AI.</p>}
          <div className={s.ask}><Switch checked={r.checkpoint} disabled={!r.canCheckpoint} label={`Ask me after ${r.name}`} onChange={(checkpoint) => set({ checkpoint })} /><div><b>Ask me after it</b>{(r.checkpointWhy || r.checkpointText) && <small>{r.canCheckpoint ? r.checkpointText : r.checkpointWhy}</small>}</div></div>
        </div>
      )}
    </article>
  );
}
