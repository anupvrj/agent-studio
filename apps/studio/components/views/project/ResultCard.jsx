'use client';
import React from 'react';
import Link from 'next/link';
import { AudioLines, Clapperboard, FileText, Image as ImageIcon, LayoutGrid, Lightbulb, Palette, Search } from 'lucide-react';
import { useProject } from '@/components/ProjectShell';
import s from './ResultCard.module.css';

const ICON = { script: FileText, storyboard: LayoutGrid, audio: AudioLines, video: Clapperboard, deliver: ImageIcon, hooks: Lightbulb, research: Search, style: Palette, look: Palette };
export function ResultIcon({ icon }) { const I = ICON[icon] || FileText; return <span className={s.icon} aria-hidden><I size={18} strokeWidth={1.75} /></span>; }

/** One finished result in the chat. A press opens it on the right. */
export default function ResultCard({ r, open }) {
  const { href } = useProject();
  return <Link className={`${s.card} ${open ? s.open : ''}`} href={`${href(r.step)}${r.key === r.step ? '' : `?show=${encodeURIComponent(r.key)}`}`} aria-current={open ? 'true' : undefined}><ResultIcon icon={r.icon} /><span className={s.words}><b>{r.name}</b><span>{r.fact}</span></span><span className={s.go}>{open ? 'Open now' : 'Open'}</span></Link>;
}
