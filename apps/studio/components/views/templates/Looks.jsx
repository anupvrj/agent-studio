'use client';
import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Link2 } from 'lucide-react';
import { Button, Drawer, Empty, ErrorState, Search, Skeleton, Status, useApi, useToast } from '@/components/kit';
import { api } from '@/lib/api';
import { count } from '@/lib/ago';
import { useDraft } from './Scenes';
import { Categories, Grid, PreviewCard, matcher, words } from './parts';
import s from './Templates.module.css';

const look = (r, which) => `/api/reel-styles/${encodeURIComponent(r.slug)}/preview?which=${which}`;
const num = (n) => (n == null ? '' : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : String(n));
const secs = (r) => (r.duration_s ? `${Math.round(r.duration_s)} s` : '');
/** "Calm tutorial": the feel of a look in two words, for the picture. */
const feel = (r) => words([r.tags?.mood || r.mood, r.tags?.format || String(r.format || '').split(' (')[0]].filter(Boolean).join(' ')) || r.name;
const Loading = () => <div className={s.top}><Skeleton rows={2} height={216} /></div>;

export function ReelLooks({ onLearn }) {
  const { data, error, reload } = useApi('/api/reel-styles'); const [q, setQ] = useState(''); const [cat, setCat] = useState(''); const [open, setOpen] = useState('');
  const cats = useMemo(() => [...new Set((data || []).flatMap((r) => [r.tags?.format, r.tags?.niche]).filter(Boolean))], [data]);
  if (!data) return error ? <div className={s.top}><ErrorState error={error} onRetry={reload} title="Could not load the looks" /></div> : <Loading />;
  if (!data.length) return <Empty title="No reel looks yet" text="Paste a link to a reel you like. The Studio learns its hook, scenes, colours and pace, and you can start your own reel from it." action={<Button icon={Link2} onClick={onLearn}>Learn a look from a reel</Button>} />;
  const hit = matcher(q); const list = data.filter((r) => (!cat || r.tags?.format === cat || r.tags?.niche === cat) && hit(`${r.name} ${r.format} ${r.niche} ${r.mood} ${r.hook?.pattern} ${r.creator?.name} ${r.creator?.handle}`));
  return (
    <div className={s.top}>
      <div className={s.bar}><Categories label="Kind of reel" value={cat} onChange={setCat} items={[{ value: '', label: 'All' }, ...cats.map((c) => ({ value: c, label: words(c) }))]} /><Search value={q} onChange={setQ} placeholder="Search looks" className={s.search} /></div>
      {!list.length ? <Empty title="No look matches" text="Try another word or another kind." action={<Button onClick={() => { setQ(''); setCat(''); }}>Show all looks</Button>} />
        : <Grid label="Reel looks">{list.map((r) => <PreviewCard key={r.slug} onDark poster={r.cover || r.preview ? look(r, r.cover ? 'cover' : 'sheet') : null} frames={r.preview ? [1, 2, 3, 4].map((n) => look(r, `scene-${n}`)) : null} line={feel(r)} title={r.name} meta={count(r.scenes, 'scene')} sub={`Learned from ${r.creator?.handle ? `@${r.creator.handle}` : r.creator?.name || 'a reel'}`} onOpen={() => setOpen(r.slug)} />)}</Grid>}
      {open && <Look r={data.find((r) => r.slug === open)} onClose={() => setOpen('')} />}
    </div>
  );
}

function Look({ r, onClose }) {
  const router = useRouter(); const toast = useToast(); const [busy, setBusy] = useState(false); const p = r.performance || {};
  const use = async () => { setBusy(true); try { const { chatId } = await api.post(`/api/reel-styles/${encodeURIComponent(r.slug)}/use`, { pipelineId: 'reel-v2' }); router.push(`/projects/${chatId}`); } catch (e) { toast(e.message, 'error'); setBusy(false); } };
  const facts = [['Kind', words(r.tags?.format || r.format)], ['Topic', words(r.tags?.niche || r.niche)], ['Mood', words(r.mood)], ['Pace', words(r.pace)], ['Length', secs(r)], ['Hook', words(r.tags?.hook_type)]].filter(([, v]) => v);
  const seen = [p.views != null && `${num(p.views)} views`, p.likes != null && `${num(p.likes)} likes`, p.comments != null && `${num(p.comments)} comments`, p.followers != null && `${num(p.followers)} followers`, p.ratio != null && `${p.ratio} views for each follower`].filter(Boolean);
  return (
    <Drawer title={r.name} sub={`${count(r.scenes, 'scene')}${secs(r) ? `, ${secs(r)}` : ''}. ${r.mapped} from your library, ${r.missing} made new`} width={640} onClose={onClose}
      footerStart={r.installed ? <Status tone="ok">Ready to use</Status> : <span className={s.quiet}>Is added to your skills when you use it</span>} footer={<Button kind="primary" busy={busy} disabled={!r.skill} onClick={use}>Use in a new project</Button>}>
      <div className={s.detail}>
        {r.preview && <figure><img className={s.sheet} src={look(r, 'sheet')} alt={`Four scenes in the look ${r.name}`} /><figcaption>Made with your own templates and sample text, in the colours of this look.</figcaption></figure>}
        <dl className={s.facts}>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {r.hook?.pattern && <section><h3>How it starts</h3><p>{r.hook.pattern}</p></section>}
        {r.palette?.length > 0 && <section><h3>Colours</h3><ul className={s.swatches}>{r.palette.map((h) => <li key={h}><i style={{ background: h }} />{h}</li>)}</ul></section>}
        {r.sequence?.length > 0 && <section><h3>Scenes</h3><ol className={s.seq}>{r.sequence.map((x) => <li key={x.n}><span>{x.n}</span><div><b>{words(x.role)}</b><p>{x.on_screen}</p><small>{x.template ? `Uses “${words(x.template)}”` : 'Made new for each reel'}</small></div><span>{x.start != null && x.end != null ? `${+(x.end - x.start).toFixed(1)} s` : ''}</span></li>)}</ol></section>}
        {r.missing_components?.length > 0 && <section><h3>Not in your library yet</h3><ul className={s.dots}>{r.missing_components.map((m) => <li key={m.id}><b>{words(m.id)}.</b> {m.description}</li>)}</ul></section>}
        <p className={s.credit}>Look learned from {r.creator?.name || 'the creator'}{r.creator?.handle ? ` (@${r.creator.handle}${r.creator.platform ? `, ${r.creator.platform}` : ''})` : ''}{/^https?:/i.test(r.creator?.url || '') && <>, <a href={r.creator.url} target="_blank" rel="noreferrer">see the original reel</a></>}. {seen.length ? `${seen.join(', ')}. ` : ''}Only the idea is kept. No footage of the original is used.</p>
      </div>
    </Drawer>
  );
}

/** Looks learned from whole channels: each is a skill with its own scene parts. */
export function YourLooks({ onLearn }) {
  const { data, error, reload } = useApi('/api/styles'); const scenes = useApi('/api/templates').data; const [open, setOpen] = useState('');
  if (!data) return error ? <div className={s.top}><ErrorState error={error} onRetry={reload} title="Could not load your looks" /></div> : <Loading />;
  if (!data.length) return <Empty title="No look of your own yet" text="Paste a link to an Instagram channel. The Studio studies its reels and saves the style, so every new reel can use it." action={<Button icon={Link2} onClick={onLearn}>Learn a look from a channel</Button>} />;
  const name = (x) => words(x.name.replace(/^style-/, '')); const parts = (x) => (x.components || []).map((id) => scenes?.find((t) => t.id === id)).filter((t) => t?.preview); const pic = (t, w) => `/api/templates/${encodeURIComponent(t.id)}/preview?which=${w}`;
  const x = data.find((k) => k.name === open);
  return (
    <div className={s.top}>
      <Grid label="Your looks">{data.map((k) => { const p = parts(k); return <PreviewCard key={k.name} onDark poster={p[0] && pic(p[0], 'poster')} frames={p.slice(0, 8).map((t) => pic(t, 'poster'))} line={name(k)} title={name(k)} meta={count(k.components?.length || 0, 'scene part')} onOpen={() => setOpen(k.name)} />; })}</Grid>
      {x && <YourLook x={x} title={name(x)} parts={parts(x)} pic={pic} onClose={() => setOpen('')} />}
    </div>
  );
}
function YourLook({ x, title, parts, pic, onClose }) {
  const [busy, use] = useDraft();
  return (
    <Drawer title={title} sub={count(x.components?.length || 0, 'scene part')} width={640} onClose={onClose} footerStart={<Button href={`/agents/skills/${encodeURIComponent(x.name)}`}>Open its skill</Button>} footer={<Button kind="primary" busy={busy} onClick={() => use({ text: '', look: { kind: 'style', id: x.name } })}>Use in a new project</Button>}>
      <div className={s.detail}>
        <p>{x.description}</p>
        {parts.length > 0 && <section><h3>Scene parts</h3><ul className={s.parts}>{parts.map((t) => <li key={t.id}><img loading="lazy" src={pic(t, 'poster')} alt="" /><span>{t.name}</span></li>)}</ul></section>}
        {x.components?.length > parts.length && <section><h3>{parts.length ? 'Without a preview' : 'Scene parts'}</h3><p>{x.components.filter((id) => !parts.some((t) => t.id === id)).map(words).join(', ')}</p></section>}
      </div>
    </Drawer>
  );
}
