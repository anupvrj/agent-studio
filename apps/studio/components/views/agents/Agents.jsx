'use client';
import React from 'react';
import { Plus } from 'lucide-react';
import { Button, Page, PageHead, Tabs, useApi } from '@/components/kit';
import { AGENT_TABS } from '@/lib/sections';
import AgentList from './AgentList';
import AddSkill from './AddSkill';
import Rules from './Rules';
import Skills from './Skills';

/** /agents: the agents, the skills they can use and the rules they must follow. `view` = import | upload opens that part of Skills. */
export default function Agents({ tab, view }) {
  const n = { agents: useApi('/api/agents').data?.length, skills: useApi('/api/skills').data?.filter((k) => k.source !== 'user').length, rules: useApi('/api/rules').data?.length };
  const tabs = <Tabs label="Agents, skills and rules" value={tab} items={AGENT_TABS.map((t) => ({ ...t, count: n[t.value] }))} />;
  if (tab === 'skills') return <Page>{view ? <AddSkill view={view} /> : <Skills tabs={tabs} />}</Page>;
  if (tab === 'rules') return <Page><Rules tabs={tabs} /></Page>;
  return (
    <Page>
      <PageHead title="Agents" actions={<Button kind="primary" icon={Plus} href="/agents/new">New agent</Button>} />
      {tabs}
      <AgentList />
    </Page>
  );
}
