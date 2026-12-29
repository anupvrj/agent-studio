'use client';
import React, { useMemo } from 'react';
import Link from 'next/link';
import { ErrorState, Skeleton, useApi } from '@/components/kit';
import { PickMany } from './parts';
import s from './Agents.module.css';

/** The skills loaded into the agent and the rules written into its instructions. */
export default function Knowledge({ a, set }) {
  const skills = useApi('/api/skills'); const rules = useApi('/api/rules');
  const skillOptions = useMemo(() => {
    const on = (skills.data || []).filter((k) => k.enabled || a.skills.includes(k.name)); const seen = new Set();
    // The Studio's own copy of a skill wins over one with the same name on this computer.
    const l = [...on.filter((k) => k.source !== 'user'), ...on.filter((k) => k.source === 'user')].filter((k) => !seen.has(k.name) && seen.add(k.name));
    return l.map((k) => ({ value: k.name, label: k.name, sub: k.enabled ? k.description : 'Switched off. Turn it on in Skills, or the agent works without it.', group: k.source === 'user' ? 'On your computer' : 'In the Studio' }));
  }, [skills.data, a.skills]);
  const ruleOptions = useMemo(() => {
    const l = rules.data || []; const packs = [...new Set(l.map((r) => r.pack))]; const many = (p) => l.filter((r) => r.pack === p).length;
    return [...packs.map((p) => ({ value: `${p}/*`, label: `All of “${p}”`, sub: `${many(p)} rule${many(p) === 1 ? '' : 's'}, and the ones you add later`, group: 'Whole packs' })), ...l.map((r) => ({ value: r.id, label: r.title, sub: a.rules.includes(`${r.pack}/*`) ? `Already in, with all of “${r.pack}”` : '', group: r.pack[0].toUpperCase() + r.pack.slice(1) }))];
  }, [rules.data, a.rules]);
  const show = (x, what, node) => (x.data ? node : x.error ? <ErrorState error={x.error} onRetry={x.reload} title={`Could not load the ${what}`} /> : <Skeleton rows={4} />);
  return (
    <div className={s.columnsEven}>
      <section>
        <h3>Skills{a.skills.length ? ` (${a.skills.length})` : ''}</h3>
        <p className={s.hint}>What this agent knows how to do. Only skills that are on are listed. <Link href="/agents?tab=skills">Manage skills</Link></p>
        {show(skills, 'skills', <PickMany noun="skill" options={skillOptions} value={a.skills} onChange={set('skills')} placeholder="Search skills" empty="No skill chosen." />)}
      </section>
      <section>
        <h3>Rules{a.rules.length ? ` (${a.rules.length})` : ''}</h3>
        <p className={s.hint}>What this agent must follow. They are written into its file when you save. A workflow can add more. <Link href="/agents?tab=rules">Manage rules</Link></p>
        {show(rules, 'rules', <PickMany noun="rule" options={ruleOptions} value={a.rules} onChange={set('rules')} placeholder="Search rules" empty="No rule chosen." />)}
      </section>
    </div>
  );
}
