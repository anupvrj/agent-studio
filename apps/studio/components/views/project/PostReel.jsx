'use client';
import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Button, Checkbox, Drawer, ErrorState, Field, Input, Note, Skeleton, Status, Textarea } from '@/components/kit';
import { useProject } from '@/components/ProjectShell';
import { useWorkspace } from '@/components/Shell';
import { ago } from '@/lib/ago';
import { moment } from '@/lib/words';
import { Channel } from '../zernio/Channel';
import { call, clock, plural, useLive, useStepCtx } from './use';
import z from '../zernio/Zernio.module.css';

const MOVING = ['uploading', 'sending', 'posting', 'unknown'];
const len = (t) => [...t].length;
const tagsOf = (t) => t.split(/[\s,]+/).filter(Boolean).map((x) => `#${x.replace(/^#+/, '')}`).join(' ');
const local = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
export const postUrl = (id) => `/api/zernio/projects/${encodeURIComponent(id)}`;

/** Where this reel is posted. While a post is on its way it looks again every few seconds. */
export function usePosts() {
  const { id } = useProject(); const live = useLive(postUrl(id)); const { reload } = live;
  const moving = !!live.data && (live.data.busy || live.data.posts.some((p) => MOVING.includes(p.status)));
  useEffect(() => { if (!moving) return undefined; const t = setInterval(reload, 5000); return () => clearInterval(t); }, [moving, reload]);
  return { ...live, moving };
}

/** "Post this reel": the channels, the words, and when. Nothing is posted before the last button is pressed. */
export function PostPanel({ cover, onClose, onSent }) {
  const { id } = useProject(); const { many } = useWorkspace(); const { act, busy } = useStepCtx(); const [d, setD] = useState(null); const [error, setError] = useState(null); const [f, setF] = useState(null); const [bad, setBad] = useState('');
  const load = useRef(null); load.current = async () => {
    setError(null);
    try {
      const v = await call('GET', postUrl(id)); setD(v); const next = new Date(Date.now() + 3600000); next.setMinutes(0, 0, 0);
      setF((was) => was || { on: v.channels.filter((c) => c.ticked).map((c) => c.id), text: v.caption.text, tags: v.caption.hashtags.join(' '), own: {}, comment: v.caption.firstComment, later: v.settings.defaultTime === 'ask', at: local(new Date(next.getTime() + 3600000)) });
    } catch (e) { setError(e); }
  };
  useEffect(() => { load.current(); }, []);
  const set = (p) => { setBad(''); setF((x) => ({ ...x, ...p })); };
  const shell = (body, footer, note) => <Drawer width={560} title="Post this reel" onClose={onClose} footerStart={note} footer={footer || <Button onClick={onClose}>Close</Button>}>{body}</Drawer>;
  if (error && !d) return shell(<ErrorState error={error} onRetry={() => load.current()} />);
  if (!d || !f) return shell(<Skeleton rows={6} />);
  if (!d.connected) return shell(<Note tone="info" title="Connect Zernio first" action={<Button size="sm" kind="primary" href="/apps?app=zernio">Connect Zernio</Button>}>Zernio posts to your Instagram, LinkedIn and more. {many ? `You connect it once for ${d.workspace.name} on the Apps page.` : 'You connect it once on the Apps page.'}</Note>);

  const main = [f.text.trim(), tagsOf(f.tags)].filter(Boolean).join('\n\n'); const words = (c) => f.own[c.id] ?? main;
  const chosen = d.channels.filter((c) => c.canPost && f.on.includes(c.id)); const shared = chosen.filter((c) => f.own[c.id] === undefined);
  const limit = Math.min(...(shared.length ? shared : d.channels.filter((c) => c.canPost)).map((c) => c.limit), 3000); const tooLong = chosen.filter((c) => len(words(c)) > c.limit); const empty = chosen.some((c) => !words(c).trim());
  const time = f.later ? new Date(f.at) : null; const timeBad = f.later && (Number.isNaN(+time) ? 'Choose a day and a time' : time < Date.now() + 5 * 60000 ? 'Choose a time at least 5 minutes from now' : '');
  const comment = d.settings.firstComment && chosen.some((c) => ['instagram', 'linkedin'].includes(c.platform));
  const stop = !d.video.ready ? d.video.reason : tooLong.length ? `The caption is too long for ${tooLong.map((c) => c.name).join(' and ')}` : timeBad;
  const send = async () => {
    const r = await act('post', async () => {
      try { return await call('POST', `${postUrl(id)}/post`, { channels: chosen.map((c) => ({ id: c.id, content: words(c) })), firstComment: comment ? f.comment : '', when: f.later ? time.toISOString() : 'now', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, again: chosen.filter((c) => c.state === 'older').map((c) => c.id) }); }
      catch (e) { setBad(e.message); load.current(); throw e; }
    }, f.later ? 'Scheduling it. You can leave this page' : 'Posting it. You can leave this page');
    if (r) onSent();
  };
  const own = (c) => setF((x) => { const o = { ...x.own }; if (o[c.id] === undefined) o[c.id] = main; else delete o[c.id]; return { ...x, own: o }; });
  const facts = [d.video.seconds && clock(Math.round(d.video.seconds)), d.video.shape].filter(Boolean).join(' · ');
  return shell(
    <div className={z.panel}>
      {(bad || d.error) && <Note tone="bad" title={bad || d.error} action={d.error && !bad ? <Button size="sm" onClick={() => load.current()}>Try again</Button> : undefined} />}
      <div className={z.top}>{cover ? <img className={z.cover} src={cover} alt="" /> : <span className={z.cover} aria-hidden />}<div className={z.topWords}><b>{d.title}</b>{facts && <span>{facts}</span>}<Status tone={d.video.ready ? 'ok' : 'turn'}>{d.video.ready ? 'Ready to post' : d.video.reason}</Status></div></div>
      <section>
        <h3 className={z.h3}>Post to</h3>{many && <p className={z.hint}>Only the channels of {d.workspace.name}, because this project is in {d.workspace.name}.</p>}
        {d.channels.length ? <ul className={z.list}>{d.channels.map((c) => {
          const on = c.canPost && f.on.includes(c.id); const mine = f.own[c.id]; const n = mine === undefined ? 0 : len(mine);
          return <Channel key={c.id} c={c} sub={c.state === 'done' ? 'This reel is there already' : c.reason || (c.state === 'older' ? 'An earlier version is there. This adds a second post.' : [c.handle, c.kind].filter(Boolean).join(' · '))}
            check={<Checkbox checked={on} disabled={!c.canPost || !!busy} aria-label={`Post to ${c.name} ${c.handle}`} onChange={(yes) => set({ on: yes ? [...f.on, c.id] : f.on.filter((x) => x !== c.id) })} />}
            below={on && mine !== undefined && <div className={z.own}><Textarea label={`Caption for ${c.name}`} rows={4} grow maxHeight={260} value={mine} onChange={(t) => set({ own: { ...f.own, [c.id]: t } })} /><div className={`${z.count} ${n > c.limit ? z.over : ''}`}>{n.toLocaleString('en-US')} / {c.limit.toLocaleString('en-US')}</div></div>}>
            {on && <button type="button" className={z.link} aria-label={`${mine === undefined ? 'Edit the caption' : 'Use the shared caption'} for ${c.name}`} onClick={() => own(c)}>{mine === undefined ? 'Edit caption' : 'Use shared caption'}</button>}</Channel>;
        })}</ul> : !d.error && <Note tone="info" title="No channel yet" action={<Button size="sm" href="/apps?app=zernio">Add a channel</Button>}>Add your first channel on the Apps page.</Note>}
      </section>
      <section>
        <h3 className={z.h3}>Caption</h3><p className={z.hint}>{d.caption.text ? 'Written from your script. ' : ''}Same text for every channel unless you edit one.</p>
        <div className={z.caption}>
          <Textarea label="Caption" rows={4} grow maxHeight={320} value={f.text} onChange={(text) => set({ text })} placeholder="Write a caption" />
          <Input label="Hashtags" value={f.tags} onChange={(tags) => set({ tags })} placeholder="#hashtags" autoComplete="off" />
          <span className={`${z.count} ${len(main) > limit ? z.over : ''}`}>{len(main).toLocaleString('en-US')} / {limit.toLocaleString('en-US')}</span>
        </div>
      </section>
      {comment && <Field label="First comment" hint="Posted right after the reel on Instagram and LinkedIn. Leave it empty for none."><Textarea rows={2} grow maxHeight={160} value={f.comment} onChange={(x) => set({ comment: x })} /></Field>}
      <section>
        <h3 className={z.h3} id="post-when">When</h3>
        <div className={z.when} role="radiogroup" aria-labelledby="post-when">
          <button type="button" role="radio" aria-checked={!f.later} className={z.pick} onClick={() => set({ later: false })}>Post now</button>
          <button type="button" role="radio" aria-checked={f.later} className={z.pick} onClick={() => set({ later: true })}>Schedule…</button>
          {f.later && <Input label="Day and time" type="datetime-local" className={z.time} value={f.at} min={local(new Date())} onChange={(at) => set({ at })} />}
        </div>
      </section>
    </div>,
    <><Button onClick={onClose}>Cancel</Button><Button kind="primary" busy={busy === 'post'} disabled={!!stop || !chosen.length || empty || d.busy} onClick={send}>{!chosen.length ? 'Post' : `${f.later ? 'Schedule for' : 'Post to'} ${plural(chosen.length, 'channel')}`}</Button></>,
    <span className={`${z.says} ${stop ? z.over : ''}`}>{stop || (!chosen.length ? 'Tick at least one channel.' : empty ? 'Write a caption first.' : f.later ? `Goes live ${moment(time)}, also when this Mac is off.` : 'Goes live right away on the ticked channels.')}</span>);
}

const N = (n) => n.toLocaleString('en-US');
/** "1,240 views · 86 likes · 12 saves · 4 shares". What a channel does not report is left out. */
const said = (n, platform) => [['views', 'view'], ['likes', platform === 'linkedin' ? 'reaction' : 'like'], ['saves', 'save'], ['shares', 'share'], ['comments', 'comment']].filter(([k]) => n?.[k] != null && (k !== 'comments' || platform !== 'instagram')).map(([k, w]) => `${N(n[k])}\u00a0${w}${n[k] === 1 ? '' : 's'}`).join(' · ');
const WORDS = { uploading: 'uploading the video', sending: 'sending', posting: 'on its way', unknown: 'not sure yet' };

/** After posting: each channel with its state, its link and its numbers. */
export function Posted({ posts }) {
  if (!posts?.length) return null;
  return (
    <section className={z.posted}>
      <h3>Posted</h3>
      <ul className={z.list}>{posts.map((p) => {
        const out = p.status === 'posted'; const title = `${p.name} · ${out ? `posted ${ago(p.postedAt)}` : p.status === 'scheduled' ? `goes live ${moment(p.scheduledFor)}` : p.status === 'failed' ? 'not posted' : WORDS[p.status]}`;
        const sub = out ? said(p.numbers, p.platform) || 'Numbers come within the hour' : p.status === 'failed' ? p.error : p.status === 'unknown' ? 'Zernio did not answer. The Studio is looking for the post and does not send it again.' : p.handle;
        return <Channel key={p.id} c={p} title={title} sub={[sub, !p.current && p.status !== 'failed' && 'Earlier version of this reel'].filter(Boolean).join('. ')} bad={p.status === 'failed'}>{MOVING.includes(p.status) ? <Status tone="work">Working</Status> : p.url ? <a className={z.open} href={p.url} target="_blank" rel="noreferrer" aria-label={`Open the post on ${p.name}`}>Open<ExternalLink size={14} aria-hidden /></a> : null}</Channel>;
      })}</ul>
      <p className={z.hint}>Numbers refresh every hour. Older reels and posts show the same way in <a href="/posts">Your posts</a>.</p>
    </section>
  );
}
