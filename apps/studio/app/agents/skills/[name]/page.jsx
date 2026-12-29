import { Suspense } from 'react';
import SkillPage from '@/components/views/agents/SkillPage';

export const metadata = { title: 'Skill' };
export default async function Page({ params }) { const { name } = await params; return <Suspense><SkillPage key={name} name={decodeURIComponent(name)} /></Suspense>; }
