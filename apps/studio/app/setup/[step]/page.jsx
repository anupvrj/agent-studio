import { notFound } from 'next/navigation';
import Setup from '@/components/views/setup/Setup';
import { SETUP_STEPS } from '@/lib/setup';

export const metadata = { title: 'Set up' };
export default async function Page({ params }) {
  const { step } = await params;
  if (!SETUP_STEPS.some(([id]) => id === step)) notFound();
  return <Setup step={step} />;
}
