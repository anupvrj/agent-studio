'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { Check, Palette, WandSparkles } from 'lucide-react';
import { Button, Card, Dialog, useApi } from '@/components/kit';
import { upper } from '@/lib/words';
import s from './Look.module.css';

const nice = (l) => (l.kind === 'style' ? upper(l.name.replace(/^style-/, '').replace(/-/g, ' ')) : l.name);
const say = (l, reels) => (l.kind === 'reel' ? reels?.find((r) => r.slug === l.id)?.style || reels?.find((r) => r.slug === l.id)?.format || 'Learned from a reel' : 'A look your agents learned');

/** How the video will look: a saved look, or one the agents design and show first. */
export default function Look({ plan, save }) {
  const [open, setOpen] = useState(false); const reels = useApi(plan.looks.some((l) => l.kind === 'reel') ? '/api/reel-styles' : null).data;
  const [pick, setPick] = useState(null); const [busy, setBusy] = useState(false);
  const l = plan.look; const key = (x) => (x ? `${x.kind}:${x.id}` : '');
  const show = () => { setPick(l); setOpen(true); };
  const done = async () => { setBusy(true); const ok = await save({ look: pick ? { kind: pick.kind, id: pick.id } : null }); setBusy(false); if (ok) setOpen(false); };
  return (
    <Card>
      <h3 className={s.title}>Look</h3>
      <Picture look={l} className={l?.kind === 'reel' ? s.picture : s.blank} />
      <div className={s.line}><b>{l ? nice(l) : 'Made for this video'}</b><button type="button" onClick={show}>Change</button></div>
      <p className={s.sub}>{l ? String(say(l, reels)).slice(0, 120) : 'The agents design it and show you sample frames first.'}</p>
      {open && (
        <Dialog width={720} title="Choose a look" onClose={() => setOpen(false)} footer={<><Button onClick={() => setOpen(false)}>Cancel</Button><Button kind="primary" busy={busy} onClick={done}>Use this look</Button></>}>
          <div className={s.grid} role="radiogroup" aria-label="Looks" onKeyDown={arrows}>
            {[null, ...plan.looks].map((x) => { const on = key(x) === key(pick); return (
              <button key={key(x)} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} className={on ? s.on : ''} onClick={() => setPick(x)}>
                <Picture look={x} className={s.small} /><b>{x ? nice(x) : 'Made for this video'}</b><small>{x ? String(say(x, reels)).slice(0, 90) : 'The agents design one'}</small>{on && <i><Check size={14} strokeWidth={2.5} aria-hidden /></i>}
              </button>); })}
          </div>
          <p className={s.none}>{!plan.looks.length && 'You have no saved looks yet. '}<Link href="/templates">Learn a look from a reel</Link></p>
        </Dialog>
      )}
    </Card>
  );
}
function arrows(e) {
  const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
  const l = [...e.currentTarget.querySelectorAll('[role="radio"]')]; const to = l[(l.indexOf(document.activeElement) + d + l.length) % l.length]; e.preventDefault(); to.focus(); to.click();
}
function Picture({ look, className }) {
  const [bad, setBad] = useState(false); const Icon = look ? Palette : WandSparkles;
  return <span className={`${s.frame} ${className}`} aria-hidden>{look?.kind === 'reel' && !bad ? <img src={`/api/reel-styles/${encodeURIComponent(look.id)}/preview?which=sheet`} alt="" loading="lazy" onError={() => setBad(true)} /> : <Icon strokeWidth={1.5} />}</span>;
}
