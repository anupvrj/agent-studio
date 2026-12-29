import AiModels from '@/components/views/ai-models/AiModels';
import { AI_TABS, pickTab } from '@/lib/sections';

export const metadata = { title: 'AI models' };
export default async function Page({ searchParams }) { return <AiModels tab={pickTab(AI_TABS, (await searchParams).tab)} />; }
