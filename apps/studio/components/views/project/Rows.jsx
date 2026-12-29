'use client';
import React, { useEffect, useId, useState } from 'react';
import { ChevronDown, FileText } from 'lucide-react';
import { Button } from '@/components/kit';
import { renderIcon } from '@/components/kit/icon';
import { openFile } from '@/components/FileViewer';
import { useProject } from '@/components/ProjectShell';
import { cap } from './use';
import s from './Rows.module.css';

const LABEL = { 'research.md': 'Read research', 'hooks.md': 'Read the ideas', 'style-guide.md': 'Read the style guide', 'breakdown.md': 'Read the breakdown', 'look.md': 'Read why', 'script.md': 'Read the script', 'transcript.md': 'Read the transcript', 'patterns.md': 'Read the patterns' };
/** What a user calls a file: never its name. */
export const fileLabel = (p) => { const n = String(p).split('/').pop(); return LABEL[n] || cap(n.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ')); };
/** The files a person can read or look at. Data for the next agent stays on the Details page. */
export const readable = (files = []) => files.filter((f) => !/\.(json|ya?ml|csv|txt|srt|py|mjs|js|css|html)$/i.test(f.path) && !/(^|\/)(prompt|handoff)\./.test(f.path));

/** <Rows label="Getting ready"><ResultRow … /></Rows> */
export const Rows = ({ label, children }) => <section className={s.rows}>{label && <h3>{label}</h3>}<ul>{children}</ul></section>;

/** One result in one line: what it is and a short fact. A press opens a sentence and its buttons. `stage` adds the way to the technical details. */
export function ResultRow({ icon, name, fact, tone, text, files = [], stage, children, sub, start = false }) {
  const [open, setOpen] = useState(start); useEffect(() => { if (start) setOpen(true); }, [start]); const id = useId(); const { href } = useProject(); const own = readable(files).slice(0, 6); const more = !!(text || own.length || children);
  const line = <>{icon && <span className={s.icon} aria-hidden>{renderIcon(icon, 17)}</span>}<b>{name}</b><span className={`${s.fact} ${s[tone] || ''}`}>{fact}</span>{more && <ChevronDown size={16} strokeWidth={1.75} className={open ? s.up : ''} aria-hidden />}</>;
  return (
    <li className={open ? s.open : ''}>
      {more ? <button type="button" className={s.line} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>{line}</button> : <div className={s.line}>{line}</div>}
      {open && <div id={id} className={s.more}>{text && <p>{text}</p>}<div>{own.map((f) => <Button key={f.path} size="sm" icon={FileText} onClick={() => openFile({ url: f.url, name: fileLabel(f.path), sub: sub || name })}>{fileLabel(f.path)}</Button>)}{children}{stage && <Button size="sm" kind="ghost" href={`${href('details')}?stage=${encodeURIComponent(stage)}`}>Technical details</Button>}</div></div>}
    </li>
  );
}
