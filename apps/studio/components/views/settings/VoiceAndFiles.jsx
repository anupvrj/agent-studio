'use client';
import React, { useEffect, useId, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { Button, Dialog, Field, IconButton, Input, Note, Row, Search, Skeleton } from '@/components/kit';
import { api } from '@/lib/api';
import s from './VoiceAndFiles.module.css';

// The user's own voice, music and brand files. Used by the first start and by Settings. `d` and `save` come from useSettings.

/** The voice of every voice-over. Agents wait for a choice, there is no voice to fall back on. */
export function VoiceRow({ d, save }) {
  const [open, setOpen] = useState(false); const v = d.voice;
  return (
    <>
      <Row title="Voice" sub={v ? (v.name ? `${v.name}, from ElevenLabs` : `ElevenLabs voice ${v.id}`) : 'Reads your scripts. From your ElevenLabs account'}><Button aria-haspopup="dialog" aria-label={v ? 'Change the voice' : undefined} onClick={() => setOpen(true)}>{v ? 'Change' : 'Choose a voice'}</Button></Row>
      {open && <VoicePicker now={v} onClose={() => setOpen(false)} onPick={async (voice) => { if (await save({ voice }, voice.name ? `${voice.name} reads your scripts now.` : 'New voice-overs use this voice.')) setOpen(false); }} />}
    </>
  );
}

function VoicePicker({ now, onPick, onClose }) {
  const [list, setList] = useState(null); const [error, setError] = useState(''); const [q, setQ] = useState(''); const [pick, setPick] = useState(now?.id || ''); const [paste, setPaste] = useState(''); const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState(''); const [quiet, setQuiet] = useState(''); const sound = useRef(null); const group = useId();
  useEffect(() => { let on = true; api.get('/api/voices').then((r) => on && setList(r.voices), (e) => { if (on) { setList([]); setError(e.message); } }); return () => { on = false; sound.current?.pause(); }; }, []);
  const play = (v) => {
    const a = sound.current; if (playing === v.id) { a.pause(); setPlaying(''); return; }
    setQuiet(''); setPlaying(v.id); a.src = v.preview;
    a.play().catch((e) => { if (e.name !== 'AbortError') { setPlaying(''); setQuiet(`The sample of ${v.name} did not play.`); } });
  };
  const words = q.trim().toLowerCase(); const shown = (list || []).filter((v) => `${v.name} ${v.about}`.toLowerCase().includes(words)); const id = paste.trim(); const wrong = id && !/^[A-Za-z0-9]{10,64}$/.test(id);
  const go = async () => { const v = list?.find((x) => x.id === (id || pick)); setBusy(true); await onPick({ id: id || pick, name: v?.name || (now?.id === (id || pick) ? now.name : '') }); setBusy(false); };
  const part = (title, voices) => voices.length > 0 && <><h3>{title}</h3><ul>{voices.map((v) => { const on = !id && pick === v.id; return (
    <li key={v.id} className={on ? s.on : ''}><label><input type="radio" name={group} checked={on} onChange={() => { setPick(v.id); setPaste(''); }} /><span className={s.words}><b>{v.name}</b>{v.about && <small>{v.about}</small>}</span></label>
      {v.preview && <IconButton icon={playing === v.id ? Pause : Play} label={playing === v.id ? `Stop ${v.name}` : `Play ${v.name}`} onClick={() => play(v)} />}</li>
  ); })}</ul></>;
  return (
    <Dialog title="Choose a voice" sub="It reads every script. You can change it later in Settings." width={600} onClose={onClose}
      footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" busy={busy} disabled={!(id || pick) || !!wrong} onClick={go}>Use this voice</Button></>}>
      <div className={s.stack}>
        <audio ref={sound} onEnded={() => setPlaying('')} preload="none" />
        {!list ? <Skeleton rows={4} height={52} label="Loading your voices" /> : error ? <Note title="Your voices are not here yet">{error}</Note> : <>
          <Search value={q} onChange={setQ} placeholder="Search your voices" width="100%" />
          {shown.length ? <div className={s.voices} role="radiogroup" aria-label="Voices" tabIndex={-1}>{part('Your own voices', shown.filter((v) => v.own))}{part('Ready-made voices', shown.filter((v) => !v.own))}</div> : <p className={s.quiet}>{words ? 'No voice with these words.' : 'This account has no voices yet. Add one in ElevenLabs.'}</p>}
          {quiet && <p className={s.quiet} role="status">{quiet}</p>}</>}
        <Field label="Or paste a voice ID" error={wrong ? 'That is not an ElevenLabs voice ID.' : undefined}><Input value={paste} onChange={setPaste} placeholder="From ElevenLabs, Voices, Copy voice ID" autoComplete="off" spellCheck={false} /></Field>
      </div>
    </Dialog>
  );
}

const FOLDER = {
  music: { title: 'Music folder', sub: 'Agents pick background music here and never change your files', ask: 'Where is your music?', eg: '~/Music/For videos', set: 'Agents pick music from this folder.' },
  brand: { title: 'Brand folder', sub: 'Your logos, fonts and product pictures', ask: 'Where are your brand files?', eg: '~/Documents/Brand', set: 'Agents use the brand files in this folder.' },
};
/** One folder of the user's own that agents may read. kind: music or brand. */
export function FolderRow({ kind, d, save }) {
  const f = FOLDER[kind]; const now = d.foldersShown?.[kind] || d.folders?.[kind]; const [edit, setEdit] = useState(null); const [busy, setBusy] = useState(false);
  const keep = async (dir, text) => { setBusy(true); const ok = await save({ folders: { [kind]: dir } }, text); setBusy(false); if (ok) setEdit(null); };
  return (
    <>
      <Row title={f.title} sub={now || f.sub}><Button aria-haspopup="dialog" aria-label={`${now ? 'Change' : 'Choose'} the ${kind} folder`} onClick={() => setEdit(now || '')}>{now ? 'Change' : 'Choose a folder'}</Button></Row>
      {edit !== null && (
        <Dialog title={f.ask} sub="Agents can read everything in this folder. They can not change it." onClose={() => setEdit(null)}
          footer={<>{now && <Button disabled={busy} onClick={() => keep(null, `Agents no longer use a ${kind} folder.`)}>Use no folder</Button>}<Button onClick={() => setEdit(null)}>Cancel</Button><Button kind="primary" busy={busy} disabled={!edit.trim()} onClick={() => keep(edit.trim(), f.set)}>Save</Button></>}>
          <Field label="Folder" hint="In Finder, select the folder and press Option, Command and C to copy its path."><Input value={edit} onChange={setEdit} placeholder={f.eg} spellCheck={false} /></Field>
        </Dialog>)}
    </>
  );
}
