import { notFound } from 'next/navigation';
import KitPage from '@/components/views/kit/KitPage';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Kit', robots: 'noindex' };
/** Every shared part in every state. Only while developing, or with STUDIO_KIT=1. */
export default function Page() {
  if (process.env.NODE_ENV === 'production' && process.env.STUDIO_KIT !== '1') notFound();
  return <KitPage />;
}
