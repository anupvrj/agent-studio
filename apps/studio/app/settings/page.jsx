import Settings from '@/components/views/settings/Settings';
import { SETTINGS_TABS, pickTab } from '@/lib/sections';

export const metadata = { title: 'Settings' };
export default async function Page({ searchParams }) { return <Settings tab={pickTab(SETTINGS_TABS, (await searchParams).tab)} />; }
