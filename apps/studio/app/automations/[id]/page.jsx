import { Suspense } from 'react';
import Editor from '@/components/views/automations/Editor';

export const metadata = { title: 'Automation' };
/** One automation. "new" is an empty one, or an idea with ?idea=… */
export default async function Page({ params }) { const { id } = await params; return <Suspense><Editor id={id} /></Suspense>; }
