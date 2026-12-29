'use client';
import React, { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Link2 } from 'lucide-react';
import { Button, Page, PageHead, Tabs } from '@/components/kit';
import { TEMPLATE_TABS } from '@/lib/sections';
import LearnLook from './LearnLook';
import { ReelLooks, YourLooks } from './Looks';
import Scenes from './Scenes';

export default function Templates({ tab }) {
  const [learn, setLearn] = useState(useSearchParams().get('learn') ? 'reel' : '');
  return (
    <Page>
      <PageHead title="Templates" actions={<Button icon={Link2} onClick={() => setLearn(tab === 'yours' ? 'channel' : 'reel')}>Learn a look from a reel</Button>} />
      <Tabs label="Templates" items={TEMPLATE_TABS} value={tab} />
      {tab === 'scenes' ? <Scenes /> : tab === 'yours' ? <YourLooks onLearn={() => setLearn('channel')} /> : <ReelLooks onLearn={() => setLearn('reel')} />}
      {learn && <LearnLook first={learn} onClose={() => setLearn('')} />}
    </Page>
  );
}
