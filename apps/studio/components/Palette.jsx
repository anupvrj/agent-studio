'use client';
import React, { useEffect, useId, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, CornerDownLeft, PanelLeft, Plus, Search } from 'lucide-react';
import { api } from '@/lib/api';
import { useOverlay } from '@/components/kit/overlay';
import { NAV } from './Shell';
import s from './Palette.module.css';

const FIXED = [
  { group: 'Create', label: 'New project', href: '/?new=1' },
  { group: 'Create', label: 'Start a workflow yourself', sub: 'new run', href: '/new' },
  { group: 'Create', label: 'New agent', href: '/agents/new' },
  { group: 'Create', label: 'New workflow', sub: 'pipeline', href: '/workflows?new=1' },
  { group: 'Create', label: 'New automation', sub: 'schedule', href: '/automations?new=1' },
  { group: 'Create', label: 'Import skills from GitHub', href: '/agents?tab=skills&view=import' },
];
// The words people knew these pages by still find them.
const MORE = [
  { group: 'Go to', label: 'Lessons in use', sub: 'your posts', href: '/posts?view=lessons' }, { group: 'Go to', label: 'Skills', href: '/agents?tab=skills' }, { group: 'Go to', label: 'Rules', href: '/agents?tab=rules' },
  { group: 'Go to', label: 'Models by step', sub: 'models', href: '/ai-models?tab=steps' }, { group: 'Go to', label: 'Compare models', href: '/ai-models?tab=compare' },
];
const WAS = { '/': 'create chat', '/projects': 'runs', '/automations': 'schedules', '/calendar': 'schedule planned posts', '/activity': 'overview', '/posts': 'activity numbers analytics', '/workflows': 'pipelines', '/ai-models': 'providers account' };

/** ⌘K: jump to a page, a project, an agent or a workflow, or start something new. */
export default function Palette({ onClose, go, toggleSide }) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  const [i, setI] = useState(0);
  const id = useId();
  const { ref, onKeyDown } = useOverlay(onClose);
  useEffect(() => {
    // Each list on its own, so one that fails doesn't empty the others.
    const get = (u) => api.get(u).catch(() => []);
    Promise.all([get('/api/runs?short=1'), get('/api/agents'), get('/api/pipelines'), get('/api/chats')]).then(([runs, agents, flows, chats]) => setItems([
      ...runs.slice(0, 40).map((r) => ({ group: 'Projects', label: r.title || r.pipelineName || r.pipelineId, sub: `${r.pipelineName || ''} ${r.createdAt?.slice(0, 10) || ''}`.trim(), href: `/projects/${encodeURIComponent(r.id)}` })),
      ...chats.filter((c) => !c.runId).slice(0, 20).map((c) => ({ group: 'Projects', label: c.title, sub: 'Not started', href: `/projects/${encodeURIComponent(c.id)}` })),
      ...agents.map((a) => ({ group: 'Agents', label: a.name, sub: a.description, href: `/agents/${encodeURIComponent(a.name)}` })),
      ...flows.map((p) => ({ group: 'Workflows', label: p.name, sub: p.stages.map((x) => x.id).join(', '), href: `/workflows/${encodeURIComponent(p.id)}` })),
    ]));
  }, []);
  const all = useMemo(() => [
    ...NAV.flat().map((n) => ({ group: 'Go to', label: n.label, find: WAS[n.href], href: n.href })), ...MORE, ...FIXED,
    ...(toggleSide ? [{ group: 'View', label: 'Show or hide the side bar', sub: '⌘\\', run: toggleSide, icon: PanelLeft }] : []), ...items,
  ], [items, toggleSide]);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = all.filter((x) => { const t = `${x.label} ${x.sub || ''} ${x.find || ''} ${x.group}`.toLowerCase(); return words.every((w) => t.includes(w)); }).slice(0, 40);
  const groups = [...new Set(shown.map((x) => x.group))];
  const flat = groups.flatMap((g) => shown.filter((x) => x.group === g));
  const cur = Math.min(i, flat.length - 1);
  const pick = (x) => { if (x) { if (x.run) x.run(); else go(x.href); } };
  useEffect(() => { document.getElementById(`${id}-${cur}`)?.scrollIntoView({ block: 'nearest' }); }, [cur, id]);
  return createPortal(
    <div className={s.back} data-overlay onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label="Search" tabIndex={-1} className={s.box} onKeyDown={onKeyDown}>
        <div className={s.input}>
          <Search size={17} strokeWidth={1.75} aria-hidden />
          <input data-autofocus role="combobox" aria-expanded="true" aria-controls={`${id}l`} aria-activedescendant={flat.length ? `${id}-${cur}` : undefined} aria-autocomplete="list" aria-label="Search" autoComplete="off" spellCheck={false}
            value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} placeholder="Search projects, agents and pages"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(cur + 1, flat.length - 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(cur - 1, 0)); }
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); pick(flat[cur]); }
            }} />
          <kbd>esc</kbd>
        </div>
        <div className={s.list} id={`${id}l`} role="listbox" aria-label="Results">
          {groups.map((g) => (
            <div key={g} role="group" aria-label={g}>
              <div className={s.group} aria-hidden>{g}</div>
              {flat.map((x, n) => x.group === g && (
                <div key={`${x.href || x.label}${n}`} id={`${id}-${n}`} role="option" aria-selected={n === cur} className={`${s.item} ${n === cur ? s.on : ''}`} onPointerMove={() => n !== cur && setI(n)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(x)}>
                  {x.icon ? <x.icon size={16} strokeWidth={1.75} aria-hidden /> : g === 'Create' ? <Plus size={16} strokeWidth={1.75} aria-hidden /> : <ArrowRight size={16} strokeWidth={1.75} aria-hidden />}
                  <b>{x.label}</b>{x.sub && <span className={s.sub}>{x.sub}</span>}
                  {n === cur && <CornerDownLeft size={14} aria-hidden className={s.enter} />}
                </div>
              ))}
            </div>
          ))}
          {!flat.length && <p className={s.none} role="status">Nothing matches “{q}”.</p>}
        </div>
      </div>
    </div>, document.body);
}
