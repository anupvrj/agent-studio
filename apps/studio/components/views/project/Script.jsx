'use client';
import React, { useEffect, useRef, useState } from 'react';
import { FileText, Pencil, RefreshCw } from 'lucide-react';
import { Button, Dialog, Field, Input, Status, Textarea } from '@/components/kit';
import { openFile } from '@/components/FileViewer';
import { impactLine, loadImpact } from './Dialogs';
import { Frame, Missing } from './StepFrame';
import { working } from './Banners';
import { call, cap, plural, span, useStepCtx } from './use';
import s from './Script.module.css';

/** The words of the video: the opening, and the lines with their time. A press on a line shows what is behind it and puts it in the chat. */
export default function Script() {
  const { data, base, change, busy, run } = useStepCtx(); const c = data.content;
  const [edit, setEdit] = useState(null); const [src, setSrc] = useState(null); const [more, setMore] = useState(false); const [on, setOn] = useState(null);
  const lines = c.lines || []; const hooks = c.hooks || []; const live = working(run); const at = lines.find((l) => l.id === on) || null; const can = c.canEdit !== false && !live;
  const send = (l, note) => call('POST', `${base}/lines/${encodeURIComponent(l.id)}/rewrite`, { note });
  const say = async (text) => { if (!can) throw new Error('You can change a line when the agents are done.'); if (!await change({ title: `Rewrite line ${at.n}?`, sub: `"${text}"`, impact: { action: 'rewrite' }, confirmLabel: 'Send', send: () => send(at, text), done: `Sent. Only line ${at.n} is written again.` })) throw new Error('Not sent. Your words are still in the box.'); };
  const chat = at ? { placeholder: `What should be different in line ${at.n}?`, send: say, context: { label: `Line ${at.n}`, onClear: () => setOn(null) } } : { placeholder: 'Ask for a change' };
  if (c.missing && !hooks.length && !lines.length) return <Frame chat={chat}><Missing reason={c.missing} /></Frame>;
  const top = hooks.findIndex((h) => h.chosen); const shown = more || hooks.length <= 3 ? hooks : top > 2 ? [hooks[top], ...hooks.slice(0, 2)] : hooks.slice(0, 3);
  const pick = (h) => { if (h.chosen || busy) return; change({ title: 'Open with this?', sub: `"${h.text}"`, impact: { action: 'hook' }, hand: true, canUpdate: true, confirmLabel: 'Use this opening', send: ({ update }) => call('POST', `${base}/hook`, { hook: h.id, update }), done: (r) => r.note || 'The opening changed' }); };
  const rewrite = (l) => change({ title: `Rewrite line ${l.n}`, sub: `"${l.text}"`, note: { label: 'What should be different?', placeholder: 'For example: shorter, and say what the company claimed' }, impact: { action: 'rewrite' }, confirmLabel: 'Rewrite this line', send: ({ note }) => send(l, note), done: `Rewriting line ${l.n}. The other lines stay as they are.` });
  const tip = (data.tips || []).find((x) => x.step === 'script' && x.line);
  const t = c.totals || {}; const now = lines.find((l) => l.state === 'rewriting');
  return (
    <Frame chat={chat} summary={t.seconds ? `${Math.round(t.seconds)} seconds` : ''}>
      {hooks.length > 0 && (
        <div className={s.hookBox}>
          <div className={s.hooks} role="radiogroup" aria-label="The opening">
            {shown.map((h) => <button key={h.id} type="button" role="radio" aria-checked={h.chosen} className={s.hook} title={[h.kind && cap(h.kind), h.recommended && 'suggested', h.onScreen && `on screen: ${h.onScreen}`].filter(Boolean).join(', ') || undefined} onClick={() => pick(h)}>{h.text}</button>)}
          </div>
          {hooks.length > 3 && <Button size="sm" kind="ghost" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Fewer openings' : `${hooks.length - 3} more openings`}</Button>}
        </div>)}
      {c.missing && !lines.length ? <Missing reason={c.missing} /> : (
        <ol className={s.lines}>
          {lines.map((l) => (edit === l.id
            ? <Editor key={l.id} l={l} onClose={() => setEdit(null)} />
            : (
              <li key={l.id} className={`${s.line} ${on === l.id ? s.on : tip?.line === l.id ? s.warn : ''}`}>
                <button type="button" className={s.spoken} aria-expanded={on === l.id} onClick={() => setOn(on === l.id ? null : l.id)} onDoubleClick={() => can && setEdit(l.id)}><span className="sr-only">Line {l.n}: </span><span className={s.text}>{l.text}</span>
                  <span className={s.time}>{l.state === 'rewriting' || (l.state === 'working' && !now) ? <Status tone="work">{l.state === 'rewriting' ? 'Rewriting' : 'Working'}</Status> : <>{l.changed && <i className={s.changed}>Changed</i>}{span(l.start, l.end)}</>}</span></button>
                {tip?.line === l.id && tip.try && <p className={s.try}><b>Try</b> {tip.try}</p>}
                {on === l.id && <div className={s.under}>
                  {l.onScreen && <p>On screen: {l.onScreen}</p>}
                  <div>{can && <><Button size="sm" icon={Pencil} onClick={() => setEdit(l.id)}>Edit</Button><Button size="sm" icon={RefreshCw} onClick={() => rewrite(l)}>Rewrite</Button></>}
                    {l.source && (l.source.links?.length > 0 || l.source.claims?.length > 0) && <Button size="sm" kind="ghost" onClick={() => setSrc(l)}>{plural(l.source.links?.length || l.source.claims.length, 'source')}</Button>}</div>
                </div>}
              </li>)))}
        </ol>)}
      {c.file && <Button size="sm" kind="ghost" icon={FileText} className={s.whole} onClick={() => openFile({ url: c.file.url, name: 'Script', sub: 'With the notes of the writer' })}>Read it as a page</Button>}
      {src && <Dialog width={560} title={`Where line ${src.n} comes from`} sub={`"${src.text}"`} onClose={() => setSrc(null)} footer={<Button onClick={() => setSrc(null)}>Close</Button>}>
        <ul className={s.claims}>{(src.source.claims || []).map((x) => <li key={x.id}><p>{x.text}</p><Status tone={x.status === 'verified' ? 'ok' : 'turn'}>{x.status === 'verified' ? 'Checked' : x.status ? cap(x.status.replace(/-/g, ' ')) : 'Not checked'}</Status></li>)}</ul>
        {src.source.links?.length > 0 && <div className={s.links}><b>Read it yourself</b>{src.source.links.map((x) => <a key={x.url} href={x.url} target="_blank" rel="noreferrer">{x.title || x.url}</a>)}</div>}
      </Dialog>}
    </Frame>
  );
}

/** One line, open for typing. Saving makes a new version; it says first which steps will be out of date. */
function Editor({ l, onClose }) {
  const { data, base, act, busy, change } = useStepCtx(); const [text, setText] = useState(l.text); const [screen, setScreen] = useState(l.onScreen || ''); const [after, setAfter] = useState(null); const box = useRef(null); const root = useRef(null);
  useEffect(() => { const b = box.current; b?.focus(); b?.setSelectionRange(b.value.length, b.value.length); loadImpact(data.id, { action: 'line', line: l.id }).then(setAfter, () => {}); }, [data.id, l.id]);
  const dirty = text.trim() !== l.text || screen.trim() !== (l.onScreen || ''); const stop = after?.supported === false ? after.reason : after?.blocked;
  const body = (update) => ({ ...(text.trim() !== l.text ? { text: text.trim() } : {}), ...(screen.trim() !== (l.onScreen || '') ? { onScreen: screen.trim() } : {}), update });
  const send = (update) => call('PUT', `${base}/lines/${encodeURIComponent(l.id)}`, body(update));
  const save = async () => { if (dirty && text.trim() && !stop && await act('line', () => send(false), (r) => (r.version ? `Saved as version ${r.version}` : 'Saved'))) onClose(); };
  const update = async () => { if (await change({ title: 'Save and update now?', sub: `"${text.trim()}"`, impact: { action: 'line', line: l.id }, always: true, confirmLabel: 'Save and update', send: () => send(true), done: 'Saved. The steps after it are being updated.' })) onClose(); };
  const keys = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); } if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); } };
  return (
    <li className={s.editing} ref={root} onKeyDown={keys}>
      <div className={s.fields}>
        <Field label="Spoken"><Textarea ref={box} rows={2} grow className={s.big} value={text} onChange={setText} /></Field>
        <Field label="On screen"><Input value={screen} onChange={setScreen} placeholder="No text on screen" /></Field>
        <p className={s.after}>{stop || (after ? (after.again.length ? `${after.again.length === 1 ? 'One later step has' : `${after.again.length} later steps have`} to be made again: ${impactLine(after).split(', ').slice(1).join(' and ').replace('uses', 'uses ElevenLabs') || 'a while'}.` : 'Nothing else has to be made again.') : 'Looking what depends on this line')}</p>
        <div className={s.buttons}><Button kind="primary" disabled={!dirty || !text.trim() || !!stop} busy={busy === 'line'} onClick={save}>Save line</Button>{after?.again?.length > 0 && !stop && <Button disabled={!dirty || !text.trim()} onClick={update}>Save and update</Button>}<Button kind="ghost" onClick={onClose}>Cancel</Button></div>
      </div>
    </li>
  );
}
