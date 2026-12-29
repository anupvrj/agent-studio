'use client';
import React, { useEffect, useRef, useState } from 'react';
import { ArrowRightLeft, ExternalLink, Plus } from 'lucide-react';
import { AppLogo, Button, Checkbox, Confirm, Drawer, Field, Input, Menu, Note, Select, Skeleton, Status, Switch, refreshApi, useApi } from '@/components/kit';
import { api } from '@/lib/api';
import { count } from '@/lib/ago';
import { useWorkspace } from '@/components/Shell';
import { Channel } from '../zernio/Channel';
import { stateOf } from './catalog';
import z from '../zernio/Zernio.module.css';

const HOME = 'https://zernio.com/dashboard';
const TIMES = [{ value: 'now', label: 'Post now' }, { value: 'ask', label: 'Pick a time' }];

/** "2 channels" on the card of the Apps page. */
export function ZernioCount() { const { data } = useApi('/api/zernio'); return data?.connected && !data.error ? count(data.channels.length, 'channel') : 'Connected'; }

const Line = ({ title, sub, children }) => <li className={z.box}><div className={z.row}><div className={z.words}><b>{title}</b><span>{sub}</span></div><div className={z.end}>{children}</div></div></li>;

/** Zernio: the connection, the channels, how "Post this reel" starts, and what agents may read. Posting is not here: it is on the Deliver page. */
export function ZernioPanel({ a, busy, onConnect, onStop, said, setSaid, onClose }) {
  const { data: d, error, reload, setData } = useApi('/api/zernio'); const ws = useWorkspace();
  const [work, setWork] = useState(''); const [ask, setAsk] = useState(false); const [keyOpen, setKeyOpen] = useState(false); const [key, setKey] = useState(''); const [bad, setBad] = useState('');
  const [first, setFirst] = useState(false); const [adding, setAdding] = useState(null); const [pay, setPay] = useState(null); const timer = useRef(null);
  const fresh = async () => { try { setData(await api.get('/api/zernio?fresh=1')); } catch { reload(); } };
  const on = a.connected; const was = useRef(on); useEffect(() => { if (was.current !== on) { was.current = on; reload(); } }, [on, reload]);
  useEffect(() => () => clearInterval(timer.current), []);
  const ended = stateOf(a) === 'ended' || d?.error?.reconnect;

  const change = async (patch) => {
    setWork('set'); setSaid(null); const before = d; setData({ ...d, settings: { ...d.settings, ...patch } });
    try { setData(await api.put('/api/zernio', patch)); } catch (e) { setData(before); setSaid({ tone: 'bad', text: e.message }); }
    setWork('');
  };
  const saveKey = async (e) => {
    e.preventDefault(); if (!key.trim()) return; setWork('key'); setBad('');
    try { await api.post('/api/apps/zernio/key', { apiKey: key.trim() }); setKey(''); setKeyOpen(false); setSaid({ tone: 'ok', text: 'Key saved. Zernio is connected.' }); refreshApi('/api/apps'); await fresh(); } catch (x) { setBad(x.message); }
    setWork('');
  };
  const off = async () => {
    setWork('out'); try { await api.post('/api/apps/zernio/disconnect'); setSaid({ tone: 'ok', text: 'Zernio is disconnected.' }); } catch (e) { setSaid({ tone: 'bad', text: e.message }); }
    setAsk(false); setWork(''); refreshApi('/api/apps'); reload();
  };
  // The channel's own sign-in, in a new tab. The tab opens during the press, or the browser blocks it.
  const add = async (c) => {
    clearInterval(timer.current); setPay(null); setSaid(null); const tab = window.open('about:blank', '_blank'); if (tab) { tab.opener = null; try { tab.document.body.textContent = `Opening the ${c.name} sign-in page.`; } catch { /* it stays blank */ } }
    if (!tab) { setSaid({ tone: 'bad', text: 'Your browser blocked the new tab. Allow pop-ups for this page and try again.' }); return; }
    setAdding(c); const end = Date.now() + 15 * 60000; const stop = (tone, text) => { clearInterval(timer.current); setAdding(null); if (text) setSaid({ tone, text }); };
    try {
      const r = await api.post('/api/zernio/channels', { platform: c.id });
      if (r.status === 'connected') { tab.close(); stop('ok', `${c.name} is added.`); await fresh(); return; }
      tab.location.href = r.url;
      timer.current = setInterval(async () => {
        if (Date.now() > end) { stop('bad', `The ${c.name} sign-in did not finish. Try again.`); return; }
        const now = await api.get(`/api/zernio/channels/${encodeURIComponent(r.id)}`).catch(() => null); if (!now) return;
        if (now.status === 'connected') { stop('ok', `${c.name} is added.`); fresh(); } else if (['failed', 'expired'].includes(now.status)) stop('bad', now.error || `The ${c.name} sign-in did not finish. Try again.`);
      }, 3000);
    } catch (e) { tab.close(); stop('bad', e.message); }
  };
  /** Two workspaces on one Zernio account: a channel is in one of them. */
  const give = async (c, to) => { setWork('move'); setSaid(null); try { await api.post(`/api/zernio/channels/${encodeURIComponent(c.id)}/workspace`, { workspace: to.id }); reload(); setSaid({ tone: 'ok', text: `${c.name} is in ${to.name} now. Posts that are planned already still go out.` }); } catch (e) { setSaid({ tone: 'bad', text: e.message }); } setWork(''); };
  const pick = (c) => (d.plan && d.plan.used >= d.plan.free ? setPay(c) : add(c));

  const set = d?.settings; const plan = d?.plan;
  const planText = !plan ? null : plan.used > plan.free ? `${plan.name || 'Paid'} plan · ${count(plan.used, 'channel')}` : `${plan.name || 'Free'} plan · ${plan.used} of ${plan.free} free channels used`;
  const keyForm = (
    <form onSubmit={saveKey} className={z.form}>
      <Field label="API key" hint="You find it at zernio.com, Dashboard, API keys." error={bad || null}><Input type="password" value={key} onChange={setKey} autoComplete="off" spellCheck={false} /></Field>
      <div className={z.buttons}><Button type="submit" busy={work === 'key'} disabled={!key.trim()}>Check and save</Button><Button kind="ghost" onClick={() => { setKeyOpen(false); setKey(''); setBad(''); }}>Cancel</Button></div>
    </form>);
  return (
    <Drawer title="Zernio" icon={<AppLogo id="zernio" name="Zernio" size="xl" />} onClose={onClose}
      sub={busy ? <Status tone="work">Finish in the new tab</Status> : ended ? <Status tone="turn" pill>Sign-in ended</Status> : on ? <Status tone="ok">{a.method === 'apiKey' ? 'Connected · with an API key' : 'Connected · signed in with Zernio'}</Status> : <Status tone="off">Not connected</Status>}
      footerStart={<span className={z.says}>Cost: free for 2 channels, then $6 down to $1 a channel a month</span>}
      footer={<Button size="sm" kind="ghost" href={HOME} target="_blank" rel="noreferrer" iconEnd={ExternalLink}>Open Zernio</Button>}>
      <div className={z.panel}>
        {(said || busy || d?.error || (error && !d)) && <div role="status">{busy ? <Note tone="info" title="Finish in the Zernio tab" action={<Button size="sm" onClick={onStop}>Stop waiting</Button>}>Sign in there and allow access. This page notices it by itself.</Note> : said ? <Note tone={said.tone} title={said.text} />
          : <Note tone={ended ? 'turn' : 'bad'} title={d?.error?.text || error?.message} action={ended ? <Button size="sm" onClick={() => setAsk(true)}>Disconnect</Button> : <Button size="sm" onClick={fresh}>Try again</Button>} />}</div>}
        <section>
          <h3 className={z.h3}>{ws.many ? `Zernio account of ${ws.name}` : 'Connection'}</h3><p className={z.hint}>{ws.many ? 'Each workspace signs in once. When you switch the workspace, its own account is used. ' : ''}Kept on this Mac in the Studio’s locked vault. Agents never see it.</p>
          <ul className={z.list}>{on ? <Line title="Zernio account" sub={planText || (d ? 'Connected' : 'Loading')}><Button onClick={() => setAsk(true)}>Disconnect</Button></Line>
            : <Line title="Zernio account" sub="Sign in at Zernio, or make a free account there"><Button kind="primary" busy={!!busy} onClick={() => (ws.id === 'personal' ? onConnect(a) : setFirst(true))}>Connect</Button></Line>}</ul>
          {ws.many && ws.id === 'personal' && !on && <p className={z.after}><span className={z.says}>To use another Zernio account than in your other workspace, first sign out at <a href="https://zernio.com" target="_blank" rel="noreferrer">zernio.com</a>. Otherwise your browser connects the same one again.</span></p>}
          {keyOpen ? keyForm : <p className={z.after}><button type="button" className={z.link} onClick={() => setKeyOpen(true)}>{on && a.method === 'apiKey' ? 'Use another API key' : 'Use an API key instead'}</button></p>}
        </section>
        {on && !d && !error && <Skeleton rows={4} />}
        {on && d?.connected && <>
          <section>
            <h3 className={z.h3}>{ws.many ? `Channels of ${ws.name}` : 'Channels'}</h3><p className={z.hint}>Pick which channels are ticked by default when you post a reel.</p>
            <ul className={z.list}>{d.channels.map((c) => <Channel key={c.id} c={c} sub={c.handle}
              check={<Checkbox checked={c.canPost && !set.off.includes(c.id)} disabled={!c.canPost || !!work} aria-label={`Tick ${c.name} ${c.handle} by default`} onChange={(yes) => change({ off: yes ? set.off.filter((x) => x !== c.id) : [...set.off, c.id] })} />}>
              {c.canPost ? <Status tone="ok">Ready</Status> : c.ended && d.add.some((x) => x.id === c.platform) ? <Button size="sm" onClick={() => add({ id: c.platform, name: c.name })}>Sign in again</Button> : <span className={z.says}>{c.reason}</span>}
              {d.sharedWith?.length > 0 && <Menu label={`More for ${c.name} ${c.handle}`} items={d.sharedWith.map((to) => ({ label: `Move to ${to.name}`, icon: ArrowRightLeft, disabled: !!work, onSelect: () => give(c, to) }))} />}</Channel>)}</ul>
            {d.others?.length > 0 && <><p className={z.after}><span className={z.says}>In another workspace, on this same Zernio account. They are not offered here.</span></p>
              <ul className={z.list}>{d.others.map((c) => <Channel key={c.id} c={c} sub={`${c.handle} · ${c.workspace.name}`}><Button size="sm" disabled={!!work} onClick={() => give(c, ws)}>Move here</Button></Channel>)}</ul></>}
            {!d.channels.length && !d.error && <p className={z.hint}>No channel yet. Add the first one here.</p>}
            <div className={z.add}>{adding ? <><Button kind="ghost" busy>Finish in the {adding.name} tab</Button><button type="button" className={z.link} onClick={() => { clearInterval(timer.current); setAdding(null); }}>Stop waiting</button></>
              : <><Menu text="Add a channel" label="Add a channel" icon={Plus} align="start" items={d.add.map((c) => ({ label: c.name, onSelect: () => pick(c) }))} /><span>(opens the channel’s own sign-in)</span></>}</div>
          </section>
          <section>
            <h3 className={z.h3}>{ws.many ? `When I post from ${ws.name}` : 'When I post a reel'}</h3>
            <ul className={z.list}>
              <Line title="Write the caption from the script" sub="You can edit it before posting"><Switch label="Write the caption from the script" checked={set.captionFromScript} disabled={!!work} onChange={(captionFromScript) => change({ captionFromScript })} /></Line>
              <Line title="Add hashtags" sub="Up to 5, picked from the topic"><Switch label="Add hashtags" checked={set.hashtags} disabled={!!work} onChange={(hashtags) => change({ hashtags })} /></Line>
              <Line title="Post a first comment with the link" sub="Instagram and LinkedIn"><Switch label="Post a first comment with the link" checked={set.firstComment} disabled={!!work} onChange={(firstComment) => change({ firstComment })} /></Line>
              <Line title="Default time" sub="Post now, or pick a time each time"><Select label="Default time" align="end" value={set.defaultTime} options={TIMES} disabled={!!work} onChange={(defaultTime) => change({ defaultTime })} /></Line>
            </ul>
          </section>
          <section>
            <h3 className={z.h3}>What agents can do</h3><p className={z.hint}>Posting always waits for your own click.</p>
            <ul className={z.list}>
              <Line title="Read analytics" sub="Views, reach, likes, saves for new and older posts"><Switch label="Read analytics" checked={set.agentsRead} disabled={!!work} onChange={(agentsRead) => change({ agentsRead })} /></Line>
              <Line title="Post or schedule" sub="Off: only you can post, from the Post button"><Switch label="Post or schedule. Always off" checked={false} disabled /></Line>
            </ul>
          </section>
        </>}
      </div>
      {first && <Confirm title="Before you Connect" text={`Make sure your browser is signed in to the Zernio account of ${ws.name || 'this workspace'}, not your personal one. Zernio connects the account that is signed in.`} confirmLabel="Continue to Zernio" onConfirm={() => { setFirst(false); onConnect(a); }} onClose={() => setFirst(false)}>
        <Button size="sm" href={HOME} target="_blank" rel="noreferrer" iconEnd={ExternalLink}>Check which account is signed in</Button></Confirm>}
      {ask && <Confirm danger title={ws.many ? `Disconnect Zernio from ${ws.name}?` : 'Disconnect Zernio?'} text="Its sign-in or key is removed from this computer. You can’t post from here until you connect it again. Nothing changes at Zernio, and scheduled posts still go out." confirmLabel="Disconnect" busy={work === 'out'} onConfirm={off} onClose={() => setAsk(false)} />}
      {pay && <Confirm title={`Add ${pay.name} as channel ${plan.used + 1}?`} text={`Zernio is free for ${plan.free} channels. Each one after that costs up to $6 a month, paid at Zernio.`} confirmLabel={`Add ${pay.name}`} onConfirm={() => add(pay)} onClose={() => setPay(null)} />}
    </Drawer>
  );
}
