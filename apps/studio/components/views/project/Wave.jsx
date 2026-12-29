'use client';
import React, { useEffect, useRef, useState } from 'react';

/** The width of an element, kept up to date. */
export function useWidth() {
  const ref = useRef(null); const [w, set] = useState(0);
  useEffect(() => { const el = ref.current; if (!el) return undefined; const o = new ResizeObserver(([e]) => set(Math.round(e.contentRect.width))); o.observe(el); return () => o.disconnect(); }, []);
  return [ref, w];
}

const PLAYED = '#121826'; const HERE = '#1b45d7'; const REST = '#a5adbf'; const SOFT = '#c6cddb'; const SOFT_PLAYED = '#7d879c';
/** Sound as bars on a canvas: what was played is dark, the chosen line blue, the rest grey. `quiet` is the lighter track under the voice. */
export function Wave({ peaks, at = 0, from, to, height = 44, quiet }) {
  const [box, width] = useWidth(); const canvas = useRef(null);
  useEffect(() => {
    const c = canvas.current; if (!c || !width || !peaks?.length) return;
    const dpr = window.devicePixelRatio || 1; c.width = width * dpr; c.height = height * dpr; const x = c.getContext('2d'); x.scale(dpr, dpr); x.clearRect(0, 0, width, height);
    const n = Math.max(1, Math.floor((width + 3) / 8)); const top = Math.max(0.05, ...peaks);
    for (let i = 0; i < n; i++) {
      const a = Math.floor((i * peaks.length) / n); const b = Math.max(a + 1, Math.floor(((i + 1) * peaks.length) / n)); let p = 0; for (let k = a; k < b; k++) p = Math.max(p, peaks[k]);
      const h = Math.max(4, (p / top) * height); const mid = (i + 0.5) / n;
      x.fillStyle = !quiet && from != null && mid >= from && mid <= to ? HERE : mid <= at ? (quiet ? SOFT_PLAYED : PLAYED) : quiet ? SOFT : REST;
      x.beginPath(); x.roundRect(i * 8, (height - h) / 2, 5, h, 1.5); x.fill();
    }
  }, [peaks, at, from, to, width, height, quiet]);
  return <div ref={box} style={{ height, minWidth: 0 }}><canvas ref={canvas} aria-hidden style={{ display: 'block', width: '100%', height }} /></div>;
}
