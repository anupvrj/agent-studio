'use client';
import React, { Suspense } from 'react';
import { Page, PageHead, Tabs, Skeleton } from '@/components/kit';
import { AI_TABS } from '@/lib/sections';
import Connections from './Connections';
import Steps from './Steps';
import Compare from './Compare';
import s from './AiModels.module.css';

/** /ai-models: the AI accounts, which model does each step, and the blind comparison. */
export default function AiModels({ tab }) {
  const tabs = <Tabs label="AI models" items={AI_TABS} value={tab} />;
  if (tab === 'compare') return <Page><Suspense fallback={<Skeleton rows={3} />}><Compare tabs={tabs} /></Suspense></Page>;
  return (
    <Page>
      <PageHead title="AI models" />
      {tabs}
      <Suspense fallback={<div style={{ marginTop: 24 }}><Skeleton rows={3} /></div>}>
        {tab === 'steps' ? <Steps /> : <Connections />}
      </Suspense>
    </Page>
  );
}
