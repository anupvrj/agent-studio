'use client';
import React, { useState } from 'react';
import { Clapperboard } from 'lucide-react';
import s from './Thumb.module.css';

/** A picture from the project, or a quiet empty frame when there is none yet. Size and corners come from the parent through `className`. */
export default function Thumb({ picture, className = '', width = 240 }) {
  const [bad, setBad] = useState('');
  const src = picture && (width > 240 ? picture.thumb.replace(/w=\d+$/, `w=${width}`) : picture.thumb);
  return (
    <span className={`${s.thumb} ${className}`} aria-hidden>
      {src && bad !== src ? <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBad(src)} /> : <Clapperboard strokeWidth={1.5} />}
    </span>
  );
}
