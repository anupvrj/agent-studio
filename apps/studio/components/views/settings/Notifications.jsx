'use client';
import React, { useEffect, useState } from 'react';
import { AppLogo, Button, Card, Note, Row, Status, Switch, useApi, useToast } from '@/components/kit';
import s from './Settings.module.css';

const ROWS = [['turn', 'When it is my turn', 'A step waits for your approval or an answer'], ['failed', 'When something needs a fix', 'A step stopped and can’t go on by itself'], ['finished', 'When a video is finished', 'The last step of a project is done']];
const state = () => (typeof Notification === 'undefined' ? 'none' : Notification.permission); // none | default | granted | denied

export default function Notifications({ d, save }) {
  const n = d.notifications; const toast = useToast(); const [may, setMay] = useState('default'); const [busy, setBusy] = useState(false);
  // The browser's own answer can change in its settings while this page is open.
  useEffect(() => { const look = () => setMay(state()); look(); window.addEventListener('focus', look); return () => window.removeEventListener('focus', look); }, []);
  const set = (patch, text) => save({ notifications: patch }, text);
  const browser = async (on) => {
    if (!on) { set({ browser: false }, 'No more messages from the browser.'); return; }
    setBusy(true); let p = state(); // asked only here, on the click
    if (p === 'default') { try { p = await Notification.requestPermission(); } catch { p = state(); } }
    setMay(p); setBusy(false);
    if (p === 'granted') set({ browser: true }, 'You get messages from the browser too.'); else if (p === 'default') toast('The browser did not get your permission, so this stays off.', 'error');
  };
  const works = n.browser && may === 'granted'; const nothing = !n.turn && !n.failed && !n.finished;
  return (
    <>
      <Card band title="Tell me" className={s.group}>
        {ROWS.map(([k, title, sub]) => <Row key={k} title={title} sub={sub}><Switch label={title} checked={n[k]} onChange={(on) => set({ [k]: on }, `${title}: ${on ? 'you get a message' : 'no message'}.`)} /></Row>)}
        <p className={s.foot}>The message shows in the Studio. What waits for you is always on Home, also when this is off.</p>
      </Card>
      <Card band title="Where" className={`${s.group} ${s.wrap}`}>
        <Row title="Messages from the browser" sub="The Studio must be open in a tab"><Switch label="Messages from the browser" checked={works} disabled={busy || may === 'none' || may === 'denied'} onChange={browser} /></Row>
        {may === 'denied' && <div className={s.inside}><Note tone="turn" title="Your browser blocks messages from the Studio">Allow them in the browser: press the icon left of the address, open the settings of this site and allow notifications. Then come back here.</Note></div>}
        {may === 'none' && <div className={s.inside}><Note>This browser can not show messages.</Note></div>}
        {n.browser && may === 'default' && <div className={s.inside}><Note tone="turn" title="This browser still has to ask you" action={<Button size="sm" busy={busy} onClick={() => browser(true)}>Allow</Button>}>You turned this on in another browser.</Note></div>}
        {works && nothing && <div className={s.inside}><Note>All messages above are off, so the browser has nothing to show.</Note></div>}
        <Slack />
      </Card>
    </>
  );
}

function Slack() {
  const { data: k, error } = useApi('/api/slack'); const ready = k?.saved && k.to && !k.ended;
  const st = error && !k ? ['bad', 'Not known'] : !k ? ['work', 'Checking'] : k.ended ? ['turn', 'Sign-in ended'] : !ready ? ['off', k.saved ? 'Choose a place' : 'Not connected'] : k.on ? ['ok', 'On'] : ['off', 'Off'];
  const sub = !ready ? 'Get “it is your turn” in Slack, also on your phone' : `${k.on ? 'Sends' : 'Can send'} “it is your turn” to ${k.kind === 'you' ? 'your direct messages' : 'your channel'}${k.team ? ` in ${k.team}` : ''}`;
  return <><Row icon={<AppLogo id="slack" size={32} />} title="Slack" sub={sub}><Status tone={st[0]} pill={st[0] === 'turn'}>{st[1]}</Status><Button size="sm" href="/apps?app=slack">{ready ? 'Change' : 'Set up'}</Button></Row>
    {k?.lastError && <p className={s.foot}>The last Slack message was not sent. {k.lastError}</p>}</>;
}
