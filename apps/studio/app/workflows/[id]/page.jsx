import { Suspense } from 'react';
import WorkflowPage from '@/components/views/workflows/WorkflowPage';

export const metadata = { title: 'Workflow' };
export default async function Page({ params }) { const { id } = await params; return <Suspense><WorkflowPage key={id} id={decodeURIComponent(id)} /></Suspense>; }
