import { Suspense } from 'react';
import Apps from '@/components/views/apps/Apps';

export const metadata = { title: 'Apps' };
export default function Page() { return <Suspense><Apps /></Suspense>; }
