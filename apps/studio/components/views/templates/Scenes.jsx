'use client';
import React, { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Drawer, Empty, ErrorState, Search, Select, Skeleton, useApi, useToast } from '@/components/kit';
import { api } from '@/lib/api';
import { count } from '@/lib/ago';
import { Grid, PreviewCard, matcher, useCalm, words } from './parts';
import s from './Templates.module.css';

const SOURCES = { 'our-library': 'Studio library', 'our-library-hyperframes': 'HyperFrames, ready for reels', 'mined-reel': 'Learned from a reel', hyperframes: 'HyperFrames', vertical: 'HyperFrames, made vertical' };
const PAGE = 24; // previews on the page at once
const pic = (id, which) => `/api/templates/${encodeURIComponent(id)}/preview?which=${which}`;
const isTall = (t) => t.aspect !== '16:9';
const tally = (l, k) => { const m = new Map(); for (const t of l) m.set(t[k], (m.get(t[k]) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
const secs = (n) => (n ? `${+Number(n).toFixed(1)} s` : '');

export default function Scenes() {
  const { data, error, reload } = useApi('/api/templates');
  const [q, setQ] = useState(''); const [cat, setCat] = useState(''); const [src, setSrc] = useState(''); const [shape, setShape] = useState('tall'); const [page, setPage] = useState(0); const [open, setOpen] = useState('');
  const top = useRef(null); const set = (fn) => (v) => { fn(v); setPage(0); };
  const { fits, list } = useMemo(() => { const hit = matcher(q); const f = (data || []).filter((t) => (!cat || t.category === cat) && (!src || t.source === src) && hit(`${t.id} ${t.name} ${t.description} ${(t.best_for || []).join(' ')} ${(t.tags || []).join(' ')} ${t.category}`)); return { fits: f, list: f.filter((t) => isTall(t) === (shape === 'tall')) }; }, [data, q, cat, src, shape]);
  if (!data) return <div className={s.top}>{error ? <ErrorState error={error} onRetry={reload} title="Could not load the scenes" /> : <Skeleton rows={3} height={200} />}</div>;
  const n = { tall: data.filter(isTall).length }; n.wide = data.length - n.tall; const pages = Math.ceil(list.length / PAGE); const shown = list.slice(page * PAGE, (page + 1) * PAGE); const other = fits.length - list.length;
  const go = (p) => { setPage(p); top.current?.scrollIntoView({ block: 'start' }); };
  const tall = shape === 'tall';
  return (
    <div className={s.top} ref={top}>
      <div className={s.bar}>
        <div className={s.filters}>
          <Select label="Shape" value={shape} onChange={set(setShape)} options={[{ value: 'tall', label: 'Vertical', hint: `${count(n.tall, 'scene')}, for reels` }, { value: 'wide', label: 'Landscape', hint: count(n.wide, 'scene') }]} />
          <Select label="Category" value={cat} onChange={set(setCat)} options={[{ value: '', label: 'All categories' }, ...tally(data.filter((t) => isTall(t) === tall), 'category').map(([v, c]) => ({ value: v, label: words(v), hint: count(c, 'scene') }))]} />
          <Select label="Source" value={src} onChange={set(setSrc)} options={[{ value: '', label: 'All sources' }, ...tally(data, 'source').map(([v, c]) => ({ value: v, label: SOURCES[v] || words(v), hint: count(c, 'scene') }))]} />
        </div>
        <Search value={q} onChange={set(setQ)} placeholder="Search scenes" className={s.search} />
      </div>
      {!list.length ? <Empty title="No scene matches" text={other ? `${count(other, 'scene')} in ${tall ? 'landscape' : 'vertical'} ${other === 1 ? 'does' : 'do'}.` : 'Try another word or another filter.'} action={other ? <Button onClick={() => set(setShape)(tall ? 'wide' : 'tall')}>Show {tall ? 'landscape' : 'vertical'}</Button> : <Button onClick={() => { setQ(''); setCat(''); setSrc(''); setPage(0); }}>Show all scenes</Button>} /> : (
        <>
          <Grid tall={tall} label="Scenes">{shown.map((t) => <PreviewCard key={t.id} tall={tall} wide={!tall} poster={t.preview && pic(t.id, 'poster')} gif={t.preview && pic(t.id, 'gif')} title={t.name} meta={secs(t.duration)} sub={words(t.category)} onOpen={() => setOpen(t.id)} />)}</Grid>
          <div className={s.pages}><span role="status">{list.length <= PAGE ? count(list.length, 'scene') : `${page * PAGE + 1} to ${Math.min(list.length, (page + 1) * PAGE)} of ${list.length} scenes`}</span>{pages > 1 && <><Button disabled={!page} onClick={() => go(page - 1)}>Previous</Button><Button disabled={page >= pages - 1} onClick={() => go(page + 1)}>Next</Button></>}</div>
        </>
      )}
      {open && <Scene t={data.find((t) => t.id === open)} onClose={() => setOpen('')} />}
    </div>
  );
}

const show = (v) => (Array.isArray(v) ? v.map(show).join(', ') : v && typeof v === 'object' ? String(v.text ?? v.label ?? v.title ?? JSON.stringify(v)) : String(v)).slice(0, 90);
const TYPE = { text: 'Text', list: 'List', color: 'Colour', number: 'Number', image: 'Picture', boolean: 'On or off', select: 'Choice', enum: 'Choice' };

/** A project that starts with this scene. Home keeps the text as a draft, so nothing runs yet. */
export function useDraft() {
  const router = useRouter(); const toast = useToast(); const [busy, setBusy] = useState(false);
  return [busy, async (body) => { setBusy(true); try { const d = await api.post('/api/drafts', body); router.push(d.href); } catch (e) { toast(e.message, 'error'); setBusy(false); } }];
}
function Scene({ t, onClose }) {
  const calm = useCalm(); const [frame, setFrame] = useState(calm ? 'poster' : 'gif'); const [busy, use] = useDraft(); const params = t.params || []; const tall = isTall(t);
  return (
    <Drawer title={t.name} sub={[words(t.category), SOURCES[t.source] || words(t.source), tall ? 'Vertical' : 'Landscape', secs(t.duration)].filter(Boolean).join(', ')} width={600} onClose={onClose}
      footer={<><Button onClick={onClose}>Close</Button><Button kind="primary" busy={busy} onClick={() => use({ text: `Use the scene “${t.name}” (${t.id}) in this reel. ` })}>Use in a new project</Button></>}>
      <div className={s.detail}>
        {t.preview && (
          <div className={tall ? s.player : s.playerWide}>
            <img className={s.main} src={pic(t.id, frame)} alt={frame === 'gif' ? `${t.name}, playing` : `${t.name}, still picture`} />
            <div className={s.frames}>{['gif', 1, 2, 3, 4, 5, 6].map((f) => <button key={f} type="button" aria-pressed={frame === f} aria-label={f === 'gif' ? 'Play the scene' : `Show picture ${f}`} onClick={() => setFrame(f)}><img loading="lazy" src={pic(t.id, f === 'gif' ? 'poster' : f)} alt="" />{f === 'gif' && <span>Play</span>}</button>)}</div>
          </div>
        )}
        <p>{t.description}</p>
        {t.best_for?.length > 0 && <section><h3>Good for</h3><ul className={s.dots}>{t.best_for.map((b) => <li key={b}>{b}</li>)}</ul></section>}
        <section><h3>What you can change</h3>
          {!params.length ? <p className={s.quiet}>Nothing to set. An agent changes the design file itself.</p> : (
            <dl className={s.params}>{params.map((p) => <div key={p.name}><dt>{words(p.name)}<small>{[TYPE[p.type] || words(p.type), p.max_chars && `up to ${p.max_chars} letters`, p.max_items && `up to ${p.max_items} items`].filter(Boolean).join(', ')}</small></dt><dd>{p.description && <span>{p.description}</span>}{p.default !== undefined && p.default !== '' && <span className={s.quiet}>Now: {show(p.default)}</span>}</dd></div>)}</dl>
          )}
        </section>
        {t.folder && <p className={s.quiet}>Its files are in <code>{t.folder}</code></p>}
      </div>
    </Drawer>
  );
}
