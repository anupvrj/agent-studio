'use client';
import React, { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { Status, Tile, connectionLabel } from '@/components/kit';
import { agentTitle, choiceOf, iconFor } from '@/lib/agents';
import { levels, nextOf, stepName, waits } from './model';
import s from './Workflows.module.css';

const plain = (t) => t.toLowerCase().replace(/[^a-z]/g, '');
/** An agent with the name of its step says nothing new. */
const same = (st) => plain(agentTitle(st.agent)) === plain(stepName(st.id));
const HOW = 'Drag to another place, or press Alt and an arrow key.';

/** The steps in order. Steps that work at the same time stand in one band. */
export default function StepCards({ stages, selected, onSelect, onMove, onNudge, onAdd, agents, connections, options, times, problemKeys }) {
  const [drag, setDrag] = useState(''); const [over, setOver] = useState(null); // over = { key, where }
  const ghost = useRef(null); const spot = useRef(''); const stop = useRef(null); const moved = useRef(false); useEffect(() => () => stop.current?.(), []);
  // With the mouse or a pen. On a touch screen a drag scrolls the page, so there the menu of the step moves it.
  const grab = (e, key) => {
    moved.current = false; if (e.button !== 0 || e.pointerType === 'touch') return; const from = { x: e.clientX, y: e.clientY }; let to = null;
    const move = (v) => {
      if (!moved.current) { if (Math.hypot(v.clientX - from.x, v.clientY - from.y) < 6) return; moved.current = true; setDrag(key); }
      v.preventDefault(); spot.current = `translate(${v.clientX + 14}px, ${v.clientY + 14}px)`; if (ghost.current) ghost.current.style.transform = spot.current;
      const el = document.elementFromPoint(v.clientX, v.clientY)?.closest('[data-step]'); const r = el?.getBoundingClientRect(); const x = r && (v.clientX - r.left) / r.width;
      const n = el && el.dataset.step !== key ? { key: el.dataset.step, where: x < 0.28 ? 'before' : x > 0.72 ? 'after' : 'beside' } : null;
      if (n?.key !== to?.key || n?.where !== to?.where) { to = n; setOver(n); }
      if (v.clientY < 60) window.scrollBy(0, -12); else if (v.clientY > window.innerHeight - 60) window.scrollBy(0, 12);
    };
    const end = (drop) => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', off); window.removeEventListener('keydown', esc); stop.current = null; setDrag(''); setOver(null); if (drop && moved.current && to) onMove(key, to.key, to.where); };
    const up = () => end(true); const off = () => end(false); const esc = (v) => { if (v.key === 'Escape') end(false); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', off); window.addEventListener('keydown', esc); stop.current = off;
  };
  const card = (st) => {
    const agent = agents?.find((a) => a.name === st.agent); const Icon = iconFor(`${st.id} ${st.agent}`); const next = nextOf(stages, st.key); const min = times?.[st.id]?.min;
    const c = agent && !st.tool ? choiceOf({ modelRef: st.modelRef, backupRef: st.backupRef, agent, connections, options }) : null;
    const on = c && connectionLabel(connections?.find((x) => x.id === c.first.connection) || c.first.connection);
    const bad = problemKeys.has(st.key); const hint = over?.key === st.key && drag && drag !== st.key ? s[{ before: 'landBefore', after: 'landAfter', beside: 'landBeside' }[over.where]] : '';
    return (
      <li key={st.key} className={`${s.cell} ${hint} ${drag === st.key ? s.dragged : ''}`}>
        <button type="button" className={`${s.card} ${selected === st.key ? s.on : ''} ${bad ? s.bad : ''}`} data-step={st.key} aria-pressed={selected === st.key} title={HOW}
          aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight" onClick={() => { if (moved.current) moved.current = false; else onSelect(st.key); }} onPointerDown={(e) => grab(e, st.key)} onDragStart={(e) => e.preventDefault()}
          onKeyDown={(e) => { if (e.altKey && /^Arrow/.test(e.key)) { e.preventDefault(); onNudge(st.key, /Left|Up/.test(e.key) ? -1 : 1); } }}>
          <span className={s.cardTop}><span className={s.icon}><Icon size={16} strokeWidth={1.75} aria-hidden /></span>{min > 0 && <span className={s.time}>{min < 1 ? 'Under 1 min' : `${Math.round(min)} min`}</span>}</span>
          <b>{stepName(st.id)}</b>
          <small>{st.forEach ? (st.maxParallel ? `Up to ${st.maxParallel} at once` : 'Many at once') : st.agent && !same(st) ? agentTitle(st.agent) : st.agent ? agentTitle(st.agent) : st.tool ? 'Runs a script' : 'No agent yet'}</small>
          <span className={s.model}>{bad ? <Status tone="bad">To fix</Status> : on ? <><Tile letter={on.letter} size="sm" />{on.name}</> : st.tool ? 'No AI needed' : ''}</span>
        </button>
        <span className={s.then}>{!next.length ? 'Last step' : waits(stages, st.key) ? <Status tone="turn" pill>You approve</Status> : 'Continues by itself'}</span>
      </li>
    );
  };
  const held = drag && stages.find((x) => x.key === drag); const at = over && stages.find((x) => x.key === over.key);
  return (
    <>
    <ol className={s.cards} aria-label="Steps in order">
      {levels(stages).map((g) => (g.length === 1 ? card(g[0]) : (
        <li key={g.map((x) => x.key).join()} className={s.band} data-n={Math.min(6, g.length)}><ul aria-label="At the same time">{g.map(card)}</ul><p>At the same time</p></li>
      )))}
      <li className={s.cell}><button type="button" className={s.add} onClick={onAdd}><Plus size={18} aria-hidden />Add a step</button></li>
    </ol>
    {held && <div ref={(n) => { ghost.current = n; if (n) n.style.transform = spot.current; }} className={s.ghost} aria-hidden><b>{stepName(held.id)}</b>{at && <span>{{ before: 'before', after: 'after', beside: 'at the same time as' }[over.where]} {stepName(at.id)}</span>}</div>}
    </>
  );
}
