import { Suspense } from 'react';
import AgentPage from '@/components/views/agents/AgentPage';

export const metadata = { title: 'Agent' };
export default async function Page({ params }) { const { name } = await params; return <Suspense><AgentPage key={name} name={decodeURIComponent(name)} /></Suspense>; }
