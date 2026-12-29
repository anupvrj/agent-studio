import { Suspense } from 'react';
import Agents from '@/components/views/agents/Agents';
import { AGENT_TABS, pickTab } from '@/lib/sections';

export async function generateMetadata({ searchParams }) { return { title: { agents: 'Agents', skills: 'Skills', rules: 'Rules' }[pickTab(AGENT_TABS, (await searchParams).tab)] }; }
export default async function Page({ searchParams }) {
  const q = await searchParams;
  return <Suspense><Agents tab={pickTab(AGENT_TABS, q.tab)} view={['import', 'upload'].includes(q.view) ? q.view : ''} /></Suspense>;
}
