'use client';
import React, { useEffect, useState } from 'react';
import { Download, ExternalLink, FolderOpen, Film } from 'lucide-react';
import { api, qs } from '@/lib/api';
import { Button, Dialog, Field, Note, Row, Skeleton, Textarea, Tile, useApi, useToast } from '@/components/kit';
import { PROJECT_STEPS } from '@/lib/project';
import { cap, minutes, openHyperframes, size } from './use';
import s from './Dialogs.module.css';

const STEP = Object.fromEntries(PROJECT_STEPS);

export const loadImpact = (id, params) => api.get(`/api/projects/${encodeURIComponent(id)}/impact?${qs(Object.fromEntries(Object.entries(params).filter(([, v]) => v != null && v !== '')))}`);

/** The cost of a change in one line: "12 steps, about 29 min, uses credits". */
export function impactLine(i) {
  const n = i.again.length + (i.first ? 1 : 0);
  return [`${n} step${n === 1 ? '' : 's'}`, i.minutes ? minutes(i.minutes) : i.minutesUnknown?.length ? 'time not known yet' : '', i.spendsCredits ? 'uses credits' : ''].filter(Boolean).join(', ');
}

/** What runs because of a change: the step that runs now, then the finished steps that are made again. */
export function ImpactList({ impact: i, hand }) {
  const rows = [...(i.first ? [{ ...i.first, now: true }] : []), ...i.again];
  if (!rows.length) return <p className={s.calm}>{i.note || i.text}</p>;
  const total = i.minutes ? cap(minutes(i.minutes)) : 'Time not known yet';
  return (
    <div className={s.impact}>
      <div className={s.sum}><b>{hand ? (rows.length === 1 ? 'This step is out of date after it' : `These ${rows.length} steps are out of date after it`) : (rows.length === 1 ? 'Only this step runs' : 'What runs')}</b><span>{total}{i.minutesUnknown?.length && i.minutes ? ' or more' : ''}</span></div>
      <ul className={s.list} tabIndex={rows.length > 6 ? 0 : undefined} aria-label="Steps that run">
        {rows.map((r) => (
          <li key={r.stageId}>
            <span className={s.what}><b>{cap(r.name)}</b><span>{STEP[r.step] || r.step}{r.agent?.name ? `, ${r.agent.name}` : ''}</span></span>
            <span className={s.tags}>{r.now && <em>first</em>}{r.asksYou && <em>asks you first</em>}{r.spendsCredits && <em className={s.credits}>uses credits</em>}</span>
            <span className={s.min}>{r.usualMinutes ? (r.usualMinutes < 1 ? 'under 1 min' : `${Math.round(r.usualMinutes)} min`) : ''}</span>
          </li>
        ))}
      </ul>
      <p className={s.hint}>{hand ? 'Nothing runs until you say so. A step whose input is really the same is skipped.' : rows.length > 1 ? 'A step is only made again if what it uses really changed.' : ''} {i.note || ''}</p>
    </div>
  );
}

/**
 * Asks before a change that makes other steps run again.
 * spec: { title, sub, impact: { action, … }, note: { label, placeholder, required }, hand, canUpdate, confirmLabel, send({ note, update, confirm }) }
 * `hand` is a change that does not run anything by itself: it is saved now, and the steps after it wait for "Update".
 */
export function ChangeDialog({ id, spec, busy, onClose }) {
  const [i, setI] = useState(spec.loaded || null); const [error, setError] = useState(null); const [note, setNote] = useState(spec.note?.value || '');
  useEffect(() => { if (!spec.loaded) loadImpact(id, spec.impact).then(setI, setError); }, [id, spec]);
  const stop = i && (i.supported === false ? i.reason : i.blocked);
  const ready = i && !stop && !(spec.note?.required && !note.trim());
  const go = (update) => spec.send({ note: note.trim(), update, confirm: true });
  const both = spec.hand && spec.canUpdate && i?.again?.length > 0;
  return (
    <Dialog width={540} title={spec.title} sub={spec.sub} onClose={onClose}
      footer={<><Button onClick={onClose}>Cancel</Button>
        {both && <Button disabled={!ready} busy={busy === 'change-update'} onClick={() => go(true)}>Save and update now</Button>}
        <Button kind="primary" disabled={!ready} busy={busy === 'change'} onClick={() => go(false)}>{spec.confirmLabel}</Button></>}>
      <div className={s.stack}>
        {spec.children}
        {spec.note && <Field label={spec.note.label}><Textarea rows={3} grow value={note} onChange={setNote} placeholder={spec.note.placeholder} data-autofocus /></Field>}
        {error ? <Note tone="bad" title="Could not check what runs again">{error.message}</Note> : !i ? <Skeleton rows={3} label="Checking what runs again" /> : stop ? <Note tone="turn" title="Not possible right now">{stop}</Note> : <ImpactList impact={i} hand={spec.hand} />}
        {i && !stop && i.spendsCredits && (!spec.hand || spec.canUpdate) && <Note tone="turn" title="This uses ElevenLabs credits">{spec.hand ? 'Only if you update the voice. Saving alone is free.' : spec.spends || 'The voice is recorded again.'}</Note>}
      </div>
    </Dialog>
  );
}

/** Share: only what really exists on this computer. */
export function ShareDialog({ run, onClose }) {
  const toast = useToast(); const [busy, setBusy] = useState(''); const [link, setLink] = useState(null);
  const { data: step } = useApi(`/api/projects/${encodeURIComponent(run.id)}/steps/video`); const video = step?.content?.file;
  const editor = hasEditor(run);
  const does = async (key, fn) => { setBusy(key); try { const t = await fn(); if (t) toast(t); } catch (e) { toast(e.message, 'error'); } finally { setBusy(''); } };
  return (
    <Dialog title="Share" sub="The project stays on this computer. Take the file, or open it where you want to work on it." onClose={onClose} footer={<Button onClick={onClose}>Close</Button>}>
      <Row icon={<Tile icon={Film} size="lg" />} title="The video" sub={video ? [size(video.size), video.draft && 'draft'].filter(Boolean).join(', ') : step ? 'Not made yet' : 'Looking for it'}>{video && <Button icon={Download} href={video.download} download>Download</Button>}</Row>
      <Row icon={<Tile icon={ExternalLink} size="lg" />} title="The editor" sub={editor ? 'Move and edit every layer in your browser' : 'Ready after the video is built'}>
        {editor && <span className={s.inline}>{link && <a href={link.url} target={link.name} rel="opener">Open the tab</a>}<Button busy={busy === 'hf'} onClick={() => does('hf', () => openHyperframes(run.id, setLink))}>Open</Button></span>}
      </Row>
      <Row icon={<Tile icon={FolderOpen} size="lg" />} title="The project folder" sub="Every file, one folder for each step"><Button busy={busy === 'folder'} onClick={() => does('folder', () => api.post(`/api/runs/${encodeURIComponent(run.id)}/reveal`, {}).then(() => ''))}>Open</Button></Row>
    </Dialog>
  );
}
export const hasEditor = (run) => !!run?.stages?.some((x) => x.id === 'edit' && (x.status === 'done' || x.finishedAt || x.costPrev));
