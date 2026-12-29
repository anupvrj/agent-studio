'use client';
import React, { useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { ErrorState, Page, PageHead, Skeleton, Tabs } from '@/components/kit';
import { SETTINGS_TABS } from '@/lib/sections';
import { useSettings } from './useSettings';
import s from './Settings.module.css';

const TAB = {
  general: dynamic(() => import('./General'), { loading: () => <Loading /> }),
  account: dynamic(() => import('./Account'), { loading: () => <Loading /> }),
  workspaces: dynamic(() => import('./Workspaces'), { loading: () => <Loading /> }),
  permissions: dynamic(() => import('./Permissions'), { loading: () => <Loading /> }),
  spending: dynamic(() => import('./Spending'), { loading: () => <Loading /> }),
  notifications: dynamic(() => import('./Notifications'), { loading: () => <Loading /> }),
  privacy: dynamic(() => import('./Privacy'), { loading: () => <Loading /> }),
};
const Loading = () => <div className={s.stack}><Skeleton height={236} label="Loading your settings" /><Skeleton height={236} /></div>;

/** Settings, one address for each tab. Every change is kept at once. */
export default function Settings({ tab }) {
  const st = useSettings(); const Tab = TAB[tab]; const bar = useRef(null);
  // On a phone the tabs scroll sideways: bring the open one into view.
  useEffect(() => { const row = bar.current?.firstElementChild; const on = row?.querySelector('[aria-selected="true"], [aria-current]'); if (on) row.scrollLeft = on.offsetLeft - row.offsetLeft - 60; }, [tab]);
  return (
    <Page>
      <PageHead title="Settings" />
      <div ref={bar}><Tabs className={s.tabs} label="Settings" items={SETTINGS_TABS} value={tab} /></div>
      <div className={s.body}>{!st.data ? (st.error ? <ErrorState error={st.error} onRetry={st.reload} title="Your settings did not load" /> : <Loading />) : <div className={s.stack}><Tab d={st.data} save={st.save} /></div>}</div>
    </Page>
  );
}
