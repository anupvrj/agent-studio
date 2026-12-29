'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Mic, Pause, Play, SlidersHorizontal, Volume2 } from 'lucide-react';
import { Button, IconButton, Note, Status } from '@/components/kit';
import { Frame, Missing } from './StepFrame';
import { working } from './Banners';
import { Wave, useWidth } from './Wave';
import { ago, call, cap, clock, plural, useStepCtx } from './use';
import s from './Audio.module.css';

const db = (n) => (n > 0 ? `+${n} dB` : `${n} dB`);
const fxName = (n) => cap(String(n || 'Effect').replace(/\.(wav|mp3|m4a)$/i, '').replace(/^bed[-_ ]/i, '').replace(/[-_ ]?(\d+|[a-z])$/i, (m) => (/^[-_ \d]/.test(m) ? '' : m)).replace(/[-_]/g, ' '));

export default function Audio() {
  const { data, base, change, run, toast } = useStepCtx(); const c = data.content; const live = working(run);
  const mix = useRef(null); const takeEl = useRef(null); const lineBox = useRef(null); const [playing, setPlaying] = useState(false); const [t, setT] = useState(0); const [take, setTake] = useState(null); const [sel, setSel] = useState(null);
  const lines = c.lines || []; const total = c.duration || c.mix?.duration || 0;
  const saved = useMemo(() => Object.fromEntries((c.tracks || []).map((x) => [x.id, x.volumeDb ?? 0])), [c.tracks]); const [vol, setVol] = useState({});
  useEffect(() => { setVol({}); }, [saved.voice, saved.music, saved.effects]);
  useEffect(() => { if (!playing) return undefined; let f = 0; const tick = () => { if (mix.current) setT(mix.current.currentTime); f = requestAnimationFrame(tick); }; f = requestAnimationFrame(tick); return () => cancelAnimationFrame(f); }, [playing]);
  const lineAt = (x) => lines.find((l, i) => x >= (l.start ?? 0) && x < (lines[i + 1]?.start ?? l.end ?? Infinity))?.id;
  const line = lines.find((l) => l.id === (playing ? lineAt(t) || sel : sel)) || lines[0] || null;
  useEffect(() => { if (playing && line) setSel(line.id); }, [playing, line]);

  const stopTake = () => { takeEl.current?.pause(); setTake(null); };
  const fail = () => toast('This sound did not play. The file may be gone, or the browser can not play it.', 'error');
  const toggle = () => { stopTake(); const a = mix.current; if (!a) return; if (a.paused) a.play().catch(fail); else a.pause(); };
  const seek = (x) => { const v = Math.max(0, Math.min(total, x)); if (mix.current) mix.current.currentTime = v; setT(v); const l = lineAt(v); if (l) setSel(l); };
  const playTake = (x) => { mix.current?.pause(); const a = takeEl.current; if (take === x.key) { stopTake(); return; } a.src = x.url; setTake(x.key); a.play().catch(() => { setTake(null); fail(); }); };
  const keys = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key]; if (d) { e.preventDefault(); seek(t + d); } if (e.key === 'Home') { e.preventDefault(); seek(0); } if (e.key === 'End') { e.preventDefault(); seek(total); } if (e.key === ' ') { e.preventDefault(); toggle(); } };
  const click = (e) => { const r = e.currentTarget.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * total); };

  const [mixer, setMixer] = useState(false); const [all, setAll] = useState(false); const [takes, setTakes] = useState(false);
  const record1 = (l, note) => call('POST', `${base}/lines/${encodeURIComponent(l.id)}/record`, { note, confirm: true });
  const say = async (text) => { if (live) throw new Error('You can record a line when the agents are done.'); if (!await change({ title: `Record line ${line.n} again?`, sub: `"${text}"`, impact: { action: 'record', line: line.id }, always: true, spends: c.canRecordLine.spends, confirmLabel: 'Record and use credits', send: () => record1(line, text), done: `Recording line ${line.n}. The other lines keep their recordings.` })) throw new Error('Not sent. Your words are still in the box.'); };
  const chat = sel && !playing && line && c.canRecordLine?.supported ? { placeholder: `How should line ${line.n} sound?`, send: say, context: { label: `Line ${line.n}`, onClear: () => setSel(null) } } : { placeholder: 'Ask for a change' };
  if (c.missing && !c.mix && !lines.length) return <Frame chat={chat}><Missing reason={c.missing} /></Frame>;
  const can = c.canSetVolume || {}; const dirty = Object.keys(vol).filter((k) => vol[k] !== saved[k]);
  const apply = () => change({ title: 'Use these volumes?', sub: dirty.map((k) => `${cap(k)} ${db(vol[k])}`).join(', '), impact: { action: 'volume', tracks: dirty.join(',') }, hand: true, canUpdate: true, confirmLabel: 'Save volumes', send: ({ update }) => call('POST', `${base}/volume`, { ...Object.fromEntries(dirty.map((k) => [k, vol[k]])), update }, { wait: 180000 }), done: (r) => `The new mix is ready${r.version ? `, version ${r.version}` : ''}` });
  const record = (l) => change({ title: `Record line ${l.n} again`, sub: `"${l.text}"`, note: { label: 'How should it sound?', placeholder: 'For example: more surprised, with a small pause before the last word' }, impact: { action: 'record', line: l.id }, spends: c.canRecordLine.spends, confirmLabel: 'Record and use credits', send: ({ note }) => record1(l, note), done: `Recording line ${l.n}. The other lines keep their recordings.` });
  const choose = (l, x, n) => change({ title: `Use take ${n} for line ${l.n}?`, sub: `"${l.text}"`, impact: { action: 'take', line: l.id }, hand: true, canUpdate: true, confirmLabel: `Use take ${n}`, send: ({ update }) => call('POST', `${base}/lines/${encodeURIComponent(l.id)}/take`, { version: x.version, update }, { wait: 180000 }), done: `Line ${l.n} uses take ${n}` });
  const sound = data.stages.find((x) => x.id === 'sound' && x.status === 'done');
  const music = () => change({ title: 'Change the music', note: { label: 'What should it be?', placeholder: 'For example: calmer piano, no drums, quieter in the first seconds', required: true }, impact: { action: 'stage', stage: 'sound' }, confirmLabel: 'Change the music', send: ({ note }) => call('POST', `${base}/steps/audio/message`, { text: `Music: ${note}`, mode: 'change', stageId: 'sound' }), done: 'Looking for other music' });
  const row = (id) => c.tracks?.find((x) => x.id === id); const frac = total ? t / total : 0; const L = c.loudness;
  const track = (id, body) => { const x = row(id); const on = can.supported && can.tracks?.includes(id); if (!x && id !== 'effects') return null; if (id === 'effects' && !x && !c.effects?.length) return null; return (
    <div className={s.track}><b>{x?.name || cap(id)}</b><div className={s.lane}>{body(x)}</div>
      {can.supported && mixer && <div className={s.volume}>{on ? <Volume id={id} value={vol[id] ?? saved[id] ?? 0} min={can.minDb} max={can.maxDb} disabled={live} onChange={(v) => setVol({ ...vol, [id]: v })} /> : null}</div>}</div>); };

  return (
    <Frame chat={chat} summary={total ? `${Math.round(total)} seconds` : ''} actions={sound && !live && <Button onClick={music}>Change music</Button>}>
      {c.mix && <audio ref={mix} src={c.mix.url} preload="metadata" onPlay={() => setPlaying(true)} onPause={() => { setPlaying(false); setT(mix.current?.currentTime || 0); }} onEnded={() => setPlaying(false)} />}
      <audio ref={takeEl} onEnded={() => setTake(null)} preload="none" />
      <section className={s.mix} aria-label="Full mix">
        <div className={s.head}>
          {c.mix && <button type="button" className={s.play} onClick={toggle} aria-label={playing ? 'Pause the full mix' : 'Play the full mix'}>{playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}</button>}
          <div className={s.name}><b>{c.mix ? 'Play full mix' : 'Voice only'}</b><span>{c.mix ? `${clock(t)} of ${clock(total)}` : 'The mix comes next'}</span></div>
          {L && !L.ok && <Status tone="turn" title={`Loudness ${L.lufs} LUFS, highest peak ${L.truePeak} dB. Instagram wants about ${L.target} LUFS.`}>{L.lufs > L.target ? 'A little too loud' : 'A little too quiet'}</Status>}
          {can.supported && c.mix && <IconButton icon={SlidersHorizontal} label={mixer ? 'Hide the volumes' : 'Change the volumes'} aria-pressed={mixer} onClick={() => setMixer(!mixer)} />}
        </div>
        {track('voice', (x) => (x.peaks ? <div className={s.seek} role="slider" tabIndex={0} aria-label="Place in the mix" aria-valuemin={0} aria-valuemax={Math.round(total)} aria-valuenow={Math.round(t)} aria-valuetext={`${clock(t)} of ${clock(total)}`} onClick={click} onKeyDown={keys}><Wave peaks={x.peaks} at={frac} from={line && total ? line.start / total : undefined} to={line && total ? line.end / total : undefined} /></div> : <p className={s.no}>{x.missing}</p>))}
        {track('music', (x) => (x.peaks ? <div className={s.seek} onClick={click}><Wave quiet height={28} peaks={x.peaks} at={frac} /></div> : <p className={s.no}>{x.missing}</p>))}
        {track('effects', () => <Effects list={c.effects || []} total={total} t={t} onSeek={seek} />)}
        {dirty.length > 0 && <div className={s.apply}><p>A new mix, for free.</p><Button size="sm" kind="ghost" onClick={() => setVol({})}>Reset</Button><Button size="sm" kind="primary" onClick={apply}>Apply</Button></div>}
      </section>

      {line && (
        <section className={s.line} ref={lineBox} aria-label="The picked line">
          <div className={s.lineHead}><span className={s.when}>{line.start != null ? clock(line.start) : line.n}</span><p>{line.text}</p>{c.canRecordLine?.supported && !live && <Button size="sm" icon={Mic} onClick={() => record(line)}>Record this line again</Button>}</div>
          {line.takes.length > 1 && <Button size="sm" kind="ghost" className={s.fold} aria-expanded={takes} onClick={() => setTakes(!takes)}>{takes ? 'Hide the takes' : plural(line.takes.length, 'take')}</Button>}
          {takes && line.takes.length > 1 && <ul className={s.takes}>{line.takes.map((x, i) => { const n = line.takes.length - i; const key = `${line.id}-${x.id}`; const pick = !x.current && line.canPick && !live; return (
            <li key={x.id} className={x.current ? s.used : ''}>
              <button type="button" className={s.choose} disabled={!pick} onClick={() => choose(line, x, n)} aria-label={x.current ? `Take ${n}, in use` : `Use take ${n}`}><span className={s.round} aria-hidden>{x.current && <Check size={12} strokeWidth={2.5} />}</span><b>Take {n}</b><span className={s.takeNote}>{[x.sameWords === false && x.says ? `Says "${x.says}"` : n === 1 ? 'First recording' : '', x.seconds ? `${x.seconds.toFixed(1)} s` : '', x.at ? ago(x.at) : ''].filter(Boolean).join(', ')}</span></button>
              <IconButton icon={take === key ? Pause : Play} label={take === key ? 'Stop' : `Play take ${n}`} onClick={() => playTake({ ...x, key })} />
            </li>); })}</ul>}
        </section>)}
      {lines.length > 1 && <section className={s.all}><Button size="sm" kind="ghost" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Hide the lines' : `All ${lines.length} lines`}</Button>
        {all && <ol>{lines.map((l) => <li key={l.id}><button type="button" aria-current={line?.id === l.id || undefined} onClick={() => { setSel(l.id); if (l.start != null) seek(l.start + 0.01); lineBox.current?.scrollIntoView({ block: 'nearest' }); }}><span>{l.start != null ? clock(l.start) : l.n}</span><span>{l.text}</span></button></li>)}</ol>}</section>}
      {c.missing && <Note>{c.missing}</Note>}
    </Frame>
  );
}

function Volume({ id, value, min, max, disabled, onChange }) {
  const label = db(value);
  return <label title={label}><Volume2 size={16} strokeWidth={1.75} aria-hidden /><input type="range" min={min} max={max} step={1} value={value} disabled={disabled} aria-label={`${cap(id)} volume`} aria-valuetext={label} style={{ '--at': `${((value - min) / (max - min)) * 100}%` }} onChange={(e) => onChange(Number(e.target.value))} /><output>{label}</output></label>;
}

/** Each effect where it plays. Names show where there is room; the others are a mark that says its name on hover and focus. */
function Effects({ list, total, t, onSeek }) {
  const [box, width] = useWidth(); let end = -99; const gap = Math.min(5, Math.max(1, width / (list.length || 1) - 5));
  // A name only shows when every effect after it still gets its mark.
  const placed = [...list].sort((a, b) => a.t - b.t).map((e, i) => { const name = fxName(e.name); const w = Math.ceil(name.length * 7.4 + 18); const x = (e.t / (total || 1)) * width; const fits = x >= end + gap && x + w + (list.length - 1 - i) * (5 + gap) <= width; const at = Math.max(x, end + gap); const wide = fits ? w : 5; end = at + wide; return { ...e, name, at, wide, fits }; });
  let edge = width; for (let i = placed.length - 1; i >= 0; i--) { const p = placed[i]; if (p.at + p.wide <= edge) break; p.at = Math.max(0, edge - p.wide); edge = p.at - gap; } // the last ones never run out of the row
  return <div className={s.fx} ref={box}>{width > 0 && placed.map((e) => <button key={e.id} type="button" className={`${e.fits ? s.chip : s.mark} ${t >= e.t && t < e.t + 0.6 ? s.now : ''}`} style={{ left: e.at, width: e.wide }} title={[e.name, clock(e.t), e.why].filter(Boolean).join(', ')} aria-label={`${e.name} at ${clock(e.t)}`} onClick={() => onSeek(e.t)}>{e.fits ? e.name : ''}</button>)}</div>;
}
