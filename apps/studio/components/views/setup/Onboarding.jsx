'use client';
import React, { useCallback, useState } from 'react';
import { ToastProvider } from '@/components/kit';
import { WithCode } from '@/components/SignIn';
import { Foot, Frame } from './Frame';
import Install from './Install';
import s from './Setup.module.css';

const SIDE = [['Let’s get your computer ready', 'Agent Studio uses a few free tools to make videos. You press one button and it installs them for you.'], ['Your Studio, your account', 'It stays on this computer, works without internet and nothing is sent to us.']];
/** A Studio nobody has used yet: install what is missing, then create the account. After that the dashboard opens. */
export default function Onboarding() {
  const [at, setAt] = useState(0); const [ready, setReady] = useState(false); const onReady = useCallback((x) => setReady(x), []);
  const [title, text] = at === 0 && ready ? ['Your computer is ready', 'Create your account and start your first video.'] : SIDE[at];
  return (
    <ToastProvider><main id="main">
      <Frame title={title} text={text} at={at} steps={[{ id: 'install', label: 'Install what is needed', done: ready || at > 0 }, { id: 'account', label: 'Create your account' }]}>
        {at === 0 ? <Install at={0} of={2} next={{ onClick: () => setAt(1) }} onReady={onReady} />
          : <div className={s.account}><WithCode onBack={() => setAt(0)} foot={(buttons) => <Foot at={1} of={2}>{buttons}</Foot>} /></div>}
      </Frame>
    </main></ToastProvider>
  );
}
