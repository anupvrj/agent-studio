import { Suspense } from 'react';
import Templates from '@/components/views/templates/Templates';
import { TEMPLATE_TABS, pickTab } from '@/lib/sections';

export const metadata = { title: 'Templates' };
export default async function Page({ searchParams }) { const tab = pickTab(TEMPLATE_TABS, (await searchParams).tab); return <Suspense><Templates key={tab} tab={tab} /></Suspense>; }
