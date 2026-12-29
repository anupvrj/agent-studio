import { Suspense } from 'react';
import { WorkflowHome } from '@/components/views/workflows/WorkflowPage';

export const metadata = { title: 'Workflows' };
export default function Page() { return <Suspense><WorkflowHome /></Suspense>; }
