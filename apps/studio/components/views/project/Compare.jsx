'use client';
import React, { useEffect, useState } from 'react';
import { api, qs } from '@/lib/api';
import { Button, Checkbox, Dialog, Empty, ErrorState, Select, Skeleton, Status } from '@/components/kit';
import { openFile } from '@/components/FileViewer';
import { BY, cap, plural, when } from './use';
import s from './Dialogs.module.css';

const IMG = /\.(png|jpe?g|webp|gif)$/i; const VID = /\.(mp4|mov|webm|m4v)$/i; const SND = /\.(mp3|wav|m4a)$/i;

/** Two versions of a step side by side: lines, scenes, captions, pictures, sound and video. `stages`: [{ id, name }] that have versions. */
export default function Compare({ id, stages, stage: first, onClose, onRestore }) {
  const [stage, setStage] = useState(first); const [item, setItem] = useState(''); const [list, setList] = useState(null);
  const [a, setA] = useState(null); const [b, setB] = useState(null); const [out, setOut] = useState(null); const [error, setError] = useState(null); const [all, setAll] = useState(false);
  const base = `/api/projects/${encodeURIComponent(id)}`;
  useEffect(() => {
    let on = true; setList(null); setOut(null); setError(null);
    api.get(`${base}/steps/details/versions?${qs({ stage, item })}`).then((v) => {
      if (!on) return; setList(v); const cur = v.current || v.list[0]?.v; setB(cur || null); setA(v.list.find((x) => x.v !== cur && x.v < cur)?.v || v.list.find((x) => x.v !== cur)?.v || null);
    }, (e) => on && setError(e));
    return () => { on = false; };
  }, [base, stage, item]);
  useEffect(() => {
    if (!a || !b) return undefined; let on = true; setError(null);
    api.get(`${base}/compare?${qs({ stage, a, b, item })}`).then((x) => on && setOut(x), (e) => on && setError(e)); return () => { on = false; };
  }, [base, stage, item, a, b]);
  const opts = (list?.list || []).map((x) => ({ value: x.v, label: `Version ${x.v}${x.current ? ', in use' : ''}`, hint: [x.summary, when(x.at)].filter(Boolean).join(' · ') }));
  const items = list?.items || [];
  const parts = stages.flatMap((x) => [{ value: x.id, label: cap(x.name) }]);
  return (
    <Dialog width={1120} title="Compare versions" onClose={onClose}
      footer={<><Button onClick={onClose}>Close</Button>{out && !list?.list.find((x) => x.v === a)?.current && <Button kind="primary" onClick={() => onRestore({ stage, version: a, item: item || undefined, name: out.name })}>Use version {a}</Button>}</>}>
      <div className={s.pick}>
        {parts.length > 1 && <span>Part<Select label="Part" value={stage} onChange={(v) => { setItem(''); setA(null); setB(null); setStage(v); }} options={parts} /></span>}
        {(items.length > 0 || item) && <span>Scene<Select label="Scene" value={item} onChange={setItem} options={[{ value: '', label: 'The whole step' }, ...items.map((x) => ({ value: x.item, label: x.item }))]} /></span>}
        {opts.length > 1 && <><span>Left<Select label="Left version" value={a} onChange={setA} options={opts} /></span><span>Right<Select label="Right version" value={b} onChange={setB} options={opts} /></span></>}
        {(out?.lines || out?.scenes) && <Checkbox checked={all} onChange={setAll} label="Show what is the same too" />}
      </div>
      {error ? <ErrorState error={error} /> : !list ? <Skeleton rows={4} /> : opts.length < 2 ? <Empty title="Only one version so far" text="The next change makes a second one, and then you can see both here." /> : !out ? <Skeleton rows={5} /> : <Sides out={out} all={all} />}
    </Dialog>
  );
}

/** A file whose name carries its version (reel-v2.mp4, reel-v3.mp4) is the same file on both sides: show the two next to each other. */
function paired(files) {
  const bare = (x) => x.replace(/[-_]v\d+(?=[-_.])/g, ''); const used = new Set(); const lone = files.filter((f) => f.b && !f.a);
  const both = files.flatMap((f) => {
    if (f.b) return f.a ? [f] : [];
    const twin = lone.find((x) => !used.has(x) && bare(x.path) === bare(f.path)); if (!twin) return [f];
    used.add(twin); return [{ ...f, path2: twin.path, b: twin.b, change: 'changed' }];
  });
  // A new film next to films kept from before: the newest one is compared with the newest the older version had.
  const done = new Set();
  const news = lone.filter((x) => !used.has(x)).sort((x, y) => y.path.localeCompare(x.path, undefined, { numeric: true })).flatMap((f) => {
    if (!VID.test(f.path)) return [f]; if (done.has(bare(f.path))) return []; done.add(bare(f.path));
    const old = files.filter((x) => x.a && bare(x.path) === bare(f.path)).sort((x, y) => y.path.localeCompare(x.path, undefined, { numeric: true }))[0];
    return [old ? { path: old.path, path2: f.path, a: old.a, b: f.b, change: 'changed' } : f];
  });
  return [...both, ...news];
}

function Head({ x }) { return <div className={s.sideHead}><b>Version {x.v}</b><span>{[when(x.at), BY[x.by] || x.by].filter(Boolean).join(', ')}</span></div>; }

function Sides({ out, all }) {
  const heads = <><Head x={out.a} /><Head x={out.b} /></>;
  const pairs = out.lines || out.scenes; const shown = pairs?.filter((p) => all || !p.same);
  const media = paired(out.files).filter((f) => f.change !== 'same' && [IMG, VID, SND].some((r) => r.test(f.path)) && !(out.scenes && /(^|\/)(build|\.hyperframes)\//.test(f.path))); // the drawing tools' own working pictures only show in the list below
  const seen = new Set(media.flatMap((f) => [f.path, f.path2])); const rest = out.files.filter((f) => f.change !== 'same' && !seen.has(f.path));
  const cell = (p, k) => { const x = p[k]; const other = p[k === 'a' ? 'b' : 'a']; if (!x) return <div className={`${s.cell} ${s.gone}`}>Not in this version</div>;
    const words = out.lines ? <><b>{x.text}</b>{x.onScreen && <p>On screen: {x.onScreen}</p>}</> : <><b>{x.title || 'No title'}</b>{x.what && <p>{x.what}</p>}{x.seconds != null && <p>{x.seconds} s</p>}</>;
    return <div className={`${s.cell} ${!p.same && k === 'b' && other !== x ? s.new : ''}`}><small>{out.lines ? 'Line' : 'Scene'} {p.id}</small>{words}</div>; };
  if (!out.changed) return <Empty title="These two versions are the same" text="Every file is equal." />;
  return (
    <>
      {pairs && (shown.length ? <div className={s.sides}>{heads}{shown.map((p) => <React.Fragment key={p.id}>{cell(p, 'a')}{cell(p, 'b')}</React.Fragment>)}</div> : <Status tone="ok">The {out.lines ? 'words' : 'scenes'} are the same in both.</Status>)}
      {out.text && <div className={s.sides}>{heads}{['a', 'b'].map((k) => <div key={k} className={`${s.cell} ${s.text}`}>{out.text[k] || 'No caption'}</div>)}</div>}
      {media.length > 0 && <div className={s.sides}>{!pairs && !out.text && heads}{media.slice(0, 24).map((f) => <React.Fragment key={f.path}><div className={s.path}>{f.path2 ? `${f.path} and ${f.path2}` : f.path}</div>{['a', 'b'].map((k) => <Media key={k} name={f.path} file={f[k]} />)}</React.Fragment>)}</div>}
      {rest.length > 0 && <div className={s.filesOnly}><h3>{plural(rest.length, 'other file')} changed</h3>{rest.slice(0, 60).map((f) => <div key={f.path} className={s.fileRow}><span>{f.path}</span>{f.a && <button type="button" className={s.link} onClick={() => openFile({ url: f.a.url, name: f.path, sub: `Version ${out.a.v}` })}>Version {out.a.v}</button>}{f.b && <button type="button" className={s.link} onClick={() => openFile({ url: f.b.url, name: f.path, sub: `Version ${out.b.v}` })}>Version {out.b.v}</button>}<span>{f.change}</span></div>)}</div>}
    </>
  );
}
function Media({ name, file }) {
  if (!file) return <div className={`${s.cell} ${s.gone}`}>Not in this version</div>;
  if (IMG.test(name)) return <img className={s.media} src={file.url} alt={name} loading="lazy" />;
  if (VID.test(name)) return <video className={s.media} src={file.url} controls preload="metadata" />;
  return <audio style={{ width: '100%' }} src={file.url} controls preload="none" />;
}
