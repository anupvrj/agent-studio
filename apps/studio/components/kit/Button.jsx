'use client';
import React from 'react';
import Link from 'next/link';
import { LoaderCircle } from 'lucide-react';
import { renderIcon } from './icon';
import s from './Button.module.css';

const cx = (...a) => a.filter(Boolean).join(' ');

function Base({ href, disabled, busy, children, ...p }) {
  if (href && !disabled && !busy) {
    return href.startsWith('/') && !href.startsWith('/api/') ? <Link href={href} {...p}>{children}</Link> : <a href={href} {...p}>{children}</a>;
  }
  return <button type="button" disabled={disabled || busy} aria-busy={busy || undefined} {...p}>{children}</button>;
}

/**
 * <Button kind="primary" icon={Plus} onClick={add}>New agent</Button>
 * <Button href="/projects">Open</Button>   <Button busy>Saving</Button>
 * kind: primary | default | ghost | danger. size: md (36 px) | sm (30 px). `wide` fills the row.
 */
export function Button({ kind = 'default', size = 'md', icon, iconEnd, busy, wide, className, children, ...p }) {
  return (
    <Base busy={busy} className={cx(s.btn, s[kind], s[size], wide && s.wide, className)} {...p}>
      {busy ? <LoaderCircle size={16} className={s.spin} aria-hidden /> : renderIcon(icon, 16)}
      {children !== undefined && <span className={s.text}>{children}</span>}
      {renderIcon(iconEnd, 16)}
    </Base>
  );
}

/** <IconButton icon={X} label="Close" onClick={close} />. The label is required: it is read out and shown on hover. */
export function IconButton({ icon, label, size = 'md', kind = 'ghost', busy, className, ...p }) {
  return (
    <Base busy={busy} className={cx(s.btn, s[kind], s[size], s.square, className)} aria-label={label} title={label} {...p}>
      {busy ? <LoaderCircle size={18} className={s.spin} aria-hidden /> : renderIcon(icon, 18)}
    </Base>
  );
}
