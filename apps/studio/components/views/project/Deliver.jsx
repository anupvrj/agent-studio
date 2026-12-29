'use client';
import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, Maximize2, Send } from 'lucide-react';
import { AppLogo, Button, Checkbox, Dialog, IconButton, Field, Input, Status, Textarea } from '@/components/kit';
import { openFile } from '@/components/FileViewer';
import { useProject } from '@/components/ProjectShell';
import { Frame, Missing } from './StepFrame';
import { working } from './Banners';
import { Posted, PostPanel, usePosts } from './PostReel';
import { call, plural, size, useStepCtx, when } from './use';
import s from './Deliver.module.css';

const LIMIT = 2200; // Instagram's limit for a caption, with its hashtags

export default function Deliver() {
  const { data, base, change, run, toast, act, busy } = useStepCtx(); const { title } = useProject(); const c = data.content; const live = working(run); const posts = usePosts(); const [posting, setPosting] = useState(false);
  const covers = c.covers || [];
  const pick = (x) => { if (x.chosen || live) return; if (!c.canPickCover?.supported) { toast(c.canPickCover?.reason || 'This cover can not be picked here.', 'error'); return; } change({ title: 'Use this cover?', sub: `Cover ${covers.indexOf(x) + 1}`, impact: { action: 'cover' }, hand: true, canUpdate: true, confirmLabel: 'Use this cover', send: ({ update }) => call('POST', `${base}/cover`, { cover: x.id, update }), done: 'The cover is chosen' }); };
  // ---------- saving and drafts ----------
  // With Zernio connected, "Post this reel" takes the place of posting to Instagram by hand.
  const places = (c.places || []).filter((p) => p.id !== 'instagram' || !posts.data?.connected); const able = places.filter((p) => p.canSend && p.id !== 'download'); const saving = places.some((p) => p.done?.status === 'working');
  const [picked, setPicked] = useState(null); const [mail, setMail] = useState(null); const [writing, setWriting] = useState(false);
  // Drive is on from the start when it can be used, unless this version is there already. The email waits until it is written.
  const on = new Set([...(picked || able.filter((p) => p.id === 'drive' && !(p.done?.status === 'done' && p.done.current)).map((p) => p.id))].filter((x) => able.some((p) => p.id === x) && (x !== 'gmail' || mail)));
  const toggle = (p) => { if (p.id === 'gmail' && !mail) { setWriting(true); return; } const n = new Set(on); if (n.has(p.id)) n.delete(p.id); else n.add(p.id); setPicked(n); };
  const save = async () => { const r = await act('deliver', () => call('POST', `${base}/deliver`, { places: [...on], email: on.has('gmail') ? mail : undefined, title, caption: c.caption ? [c.caption.text, (c.caption.hashtags || []).join(' ')].filter(Boolean).join('\n\n') : '', again: true }), 'Saving. You can leave this page'); if (r) { setPicked(new Set()); setMail(null); } };
  const card = c.video && able.length > 0 && !data.approval && (on.size > 0 || saving) ? { key: 'save', kind: 'save', step: 'deliver', stepName: 'Deliver', title: saving ? 'Saving your video' : on.size === 1 && on.has('drive') ? 'Save the reel to Drive?' : 'Save the reel and create the drafts?', text: 'Nothing is posted for you.', ok: on.size === 1 && on.has('drive') ? 'Save to Drive' : 'Save and create drafts', busy: saving || busy === 'deliver', go: save } : null;
  const chat = { placeholder: 'Ask for another cover or caption', card };
  const download = c.video && <><Button icon={Download} href={c.video.download} download>Download</Button>{!c.video.draft && <Button kind="primary" icon={Send} disabled={live} title={live ? 'You can post when the agents are done' : undefined} onClick={() => setPosting(true)}>Post this reel</Button>}</>;
  if (c.missing && !covers.length && !c.caption && !c.video && !c.cover) return <Frame chat={chat}><Missing reason={c.missing} /></Frame>;
  const lone = !covers.length && c.cover;
  return (
    <Frame chat={chat} actions={download}>
      <div className={s.cols}>
        <div className={s.main}>
          <section>
            <h3>Cover</h3>
            {covers.length > 0 ? (
              <ul className={s.covers} role="radiogroup" aria-label="Cover">
                {covers.map((x, i) => <li key={x.id} className={x.chosen ? s.chosen : ''}><button type="button" role="radio" aria-checked={x.chosen} aria-label={`Cover ${i + 1}${x.chosen ? ', in use' : ''}`} onClick={() => pick(x)}><img src={x.thumb} alt="" loading="lazy" />{x.chosen && <span className={s.tick} aria-hidden><Check size={13} strokeWidth={2.5} /></span>}</button><span className={s.zoom}><IconButton size="sm" icon={Maximize2} label={`Show cover ${i + 1} in full`} onClick={() => openFile({ url: x.url, name: `Cover ${i + 1}` })} /></span>{x.suggested && !covers.some((y) => y.chosen) && <p>Suggested</p>}</li>)}
              </ul>) : lone ? <button type="button" className={s.lone} onClick={() => openFile({ url: c.cover.url, name: 'Cover' })}><img src={c.cover.thumb} alt="The cover" /></button> : <p className={s.quiet}>{'No cover yet'}</p>}
          </section>
          <section>{c.caption ? <Caption c={c.caption} live={live || data.stages.some((x) => x.id === c.caption.stageId && x.status !== 'done')} why={live ? 'You can edit when the agents are done' : 'The caption step runs again after you approve. Edit its text then.'} /> : <><h3>Caption</h3><p className={s.quiet}>{'No caption yet'}</p></>}</section>
        </div>
        <div className={s.side}>
          <Posted posts={posts.data?.posts} />
          <h3>Send to</h3>
          <ul className={s.places}>{places.map((p) => <Place key={p.id} p={p} c={c} on={on.has(p.id)} email={mail} busy={saving} onToggle={() => toggle(p)} onWrite={() => setWriting(true)} />)}</ul>
          {c.expected && <section className={s.expect}><h3>Expected result</h3><div><b>{c.expected.low} to {c.expected.high}%</b><p>will leave in 3 seconds. Your usual is {c.expected.usual}%.</p></div><p>The Studio checks after 2 and 7 days.{c.expected.today && ' A reel went out today already. Yours do better alone.'}</p></section>}
        </div>
      </div>
      {(c.missing && data.running?.length > 0) && <Missing reason={c.missing} />}
      {posting && <PostPanel cover={c.cover?.thumb || covers.find((x) => x.chosen)?.thumb} onClose={() => setPosting(false)} onSent={() => { setPosting(false); posts.reload(); }} />}
      {writing && <Email first={mail} title={title} drive={on.has('drive') || places.find((p) => p.id === 'drive')?.done?.current} onClose={() => setWriting(false)} onSave={(m) => { setMail(m); setPicked(new Set([...on, 'gmail'])); setWriting(false); }} />}
    </Frame>
  );
}
/** One place: what it does, whether it is connected, and what was saved there before. */
function Place({ p, c, on, email, busy, onToggle, onWrite }) {
  const { href } = useProject(); const { toast, base, act, busy: now } = useStepCtx(); const d = p.done;
  if (p.id === 'download') return <li><span className={s.dl} aria-hidden><Download size={17} strokeWidth={1.75} /></span><div><b>This computer</b><span>{c.video ? (c.reel ? <span className={s.where}>{c.reel.shown}</span> : size(c.video.size)) : <a href={href('video')}>No video yet</a>}</span></div>{c.video ? (c.video.draft ? null : <Button busy={now === 'finder'} onClick={() => act('finder', () => call('POST', `${base}/reel-folder`, {}), (r) => `It is in ${r.shown}`)}>Show in Finder</Button>) : <Status>Waiting</Status>}</li>;
  const copy = async () => { try { await navigator.clipboard.writeText([c.caption.text, (c.caption.hashtags || []).join(' ')].filter(Boolean).join('\n\n')); toast('Caption copied'); } catch { toast('The browser did not allow copying. Select the words and copy them.', 'error'); } };
  const done = d?.status === 'done' && { drive: `${d.current ? 'Saved' : 'Older version saved'}, ${when(d.at)}`, gmail: `Draft ready, not sent`, youtube: 'Saved in the project folder' }[p.id];
  const text = d?.status === 'working' ? 'Saving now' : d?.status === 'failed' ? d.error : on && email && p.id === 'gmail' ? `To ${email.to}` : done || (p.manual ? 'You post it yourself' : !p.connected ? 'Not connected' : p.canSend ? { drive: 'When you press Save', gmail: 'A draft, you send it' }[p.id] || 'Ready' : c.video ? p.reason : 'After the video is ready');
  return (
    <li>
      {p.canSend && <span className={s.check}><Checkbox checked={on} disabled={busy} onChange={onToggle} aria-label={p.name} /></span>}
      <AppLogo id={LOGO[p.id] || p.id} size={34} />
      <div title={(d?.withLink && 'Share the video in Drive before you send the draft.') || p.reason || undefined}><b>{p.name}</b><span className={d?.status === 'failed' ? s.bad : undefined}>{text}</span></div>
      {d?.status === 'working' ? <Status tone="work">Saving</Status>
        : p.id === 'gmail' && p.canSend && (on || !done) ? <Button size="sm" disabled={busy} onClick={onWrite}>{email ? 'Edit draft' : 'Write draft'}</Button>
          : done && d.link ? <Button size="sm" href={d.link} target="_blank" rel="noreferrer">{p.id === 'gmail' ? 'Read draft' : 'Open'}</Button>
            : p.manual ? (c.caption ? <Button size="sm" onClick={copy}>Copy caption</Button> : null)
              : !p.connected ? <Button size="sm" href={p.href}>Connect</Button> : !p.canSend && c.video && !c.video.draft ? <Button size="sm" href={p.href}>Change</Button> : null}
    </li>
  );
}

function Email({ first, title, drive, onClose, onSave }) {
  const [m, setM] = useState(first || { to: '', subject: title || 'Your video', body: 'Hi,\n\nThe video is ready. Tell me what you think.\n' }); const set = (k) => (v) => setM({ ...m, [k]: v });
  const people = m.to.split(',').map((x) => x.trim()).filter(Boolean); const bad = people.some((x) => !/^([^<>]*<)?[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+>?$/.test(x)); const ok = people.length > 0 && !bad && m.subject.trim() && m.body.trim();
  return (
    <Dialog title="Write the email draft" sub="It is saved in your Gmail. You read it there and press Send yourself." onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" disabled={!ok} onClick={() => onSave(m)}>Use this text</Button></>}>
      <div className={s.mail}>
        <Field label="To" error={bad ? 'Check the address' : ''}><Input value={m.to} onChange={set('to')} placeholder="name@example.com" autoFocus autoComplete="off" /></Field>
        <Field label="Subject"><Input value={m.subject} onChange={set('subject')} /></Field>
        <Field label="Message" hint={drive ? 'The link to the video in your Drive is added below your text. Only people you share the file with can open it.' : 'To add a link to the video, also choose Google Drive.'}><Textarea rows={6} grow maxHeight={320} value={m.body} onChange={set('body')} /></Field>
      </div>
    </Dialog>
  );
}
const LOGO = { drive: 'google-drive', gmail: 'gmail', instagram: 'instagram', youtube: 'youtube' };

function Caption({ c, live, why }) {
  const { base, act, busy, toast } = useStepCtx();
  const [edit, setEdit] = useState(false); const [more, setMore] = useState(false); const [text, setText] = useState(c.text || ''); const [tags, setTags] = useState((c.hashtags || []).join(' '));
  const key = `${c.text}|${(c.hashtags || []).join(' ')}`; useEffect(() => { if (!edit) { setText(c.text || ''); setTags((c.hashtags || []).join(' ')); } }, [key, edit]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = tags.split(/[\s,]+/).filter(Boolean).map((x) => (x.startsWith('#') ? x : `#${x}`)); const n = [text.trim(), list.join(' ')].filter(Boolean).join('\n\n').length;
  const all = [c.text, (c.hashtags || []).join(' ')].filter(Boolean).join('\n\n'); const dirty = text.trim() !== (c.text || '').trim() || list.join(' ') !== (c.hashtags || []).join(' ');
  const copy = async (what, words) => { try { await navigator.clipboard.writeText(words); toast(`${what} copied`); } catch { toast('The browser did not allow copying. Select the words and copy them.', 'error'); } };
  const save = async () => { if (await act('caption', () => call('PUT', `${base}/caption`, { text: text.trim(), hashtags: list }), (r) => (r.version ? `Saved as version ${r.version}` : 'Saved'))) setEdit(false); };
  return (
    <>
      <div className={s.head}><h3>Caption</h3>{!edit && <span><Button size="sm" icon={Copy} onClick={() => copy('Caption', all)}>Copy</Button><Button size="sm" disabled={live} title={live ? why : undefined} onClick={() => setEdit(true)}>Edit</Button></span>}</div>
      {edit ? (
        <div className={s.edit} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setEdit(false); } if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && dirty) { e.preventDefault(); save(); } }}>
          <Field label="Caption" error={n > LIMIT ? `${n - LIMIT} characters too long for Instagram` : ''}><Textarea rows={6} grow maxHeight={460} value={text} onChange={setText} autoFocus /></Field>
          <Field label="Hashtags" error={list.length > 30 ? 'Instagram allows 30 hashtags at most' : ''}><Input value={tags} onChange={setTags} placeholder="#ai #news" /></Field>
          <div className={s.foot}><span>{n} of {LIMIT} characters, {plural(list.length, 'hashtag')}</span><Button kind="ghost" onClick={() => setEdit(false)}>Cancel</Button><Button kind="primary" busy={busy === 'caption'} disabled={!dirty || !text.trim() || n > LIMIT || list.length > 30} onClick={save}>Save caption</Button></div>
        </div>
      ) : (
        <button type="button" className={s.card} disabled={live} title={live ? why : 'Click to edit'} onClick={() => setEdit(true)}><span className="sr-only">Edit the caption. </span><span>{c.text}</span>{c.hashtags?.length > 0 && <em>{c.hashtags.join(' ')}</em>}</button>)}
      {!edit && (c.firstComment || c.altText) && <Button size="sm" kind="ghost" className={s.moreBtn} aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Show less' : 'First comment and description'}</Button>}
      {more && c.firstComment && <div className={s.extra}><div className={s.head}><h4>First comment</h4><Button size="sm" icon={Copy} onClick={() => copy('First comment', c.firstComment)}>Copy</Button></div><p>{c.firstComment}</p></div>}
      {more && c.altText && <div className={s.extra}><div className={s.head}><h4>Description for people who can't see it</h4><Button size="sm" icon={Copy} onClick={() => copy('Text', c.altText)}>Copy</Button></div><p>{c.altText}</p></div>}
    </>
  );
}
