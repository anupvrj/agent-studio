import { Suspense } from 'react';
import Automations from '@/components/views/automations/Automations';

export const metadata = { title: 'Automations' };
export default function Page() { return <Suspense><Automations /></Suspense>; }
