'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
export const focusables = (el) => [...(el?.querySelectorAll(FOCUSABLE) || [])].filter((x) => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden');

const stack = [];
/**
 * Focus trap for Drawer and Dialog: moves focus in, keeps Tab inside, closes on Escape, locks the page scroll,
 * and gives focus back to what opened it. Only the top overlay answers. Put `ref` and `onKeyDown` on the panel.
 */
export function useOverlay(onClose) {
  const ref = useRef(null);
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const me = {}; stack.push(me);
    const back = document.activeElement;
    const panel = ref.current;
    if (panel && !panel.contains(document.activeElement)) (panel.querySelector('[data-autofocus]') || panel).focus({ preventScroll: true });
    const root = document.documentElement; const was = root.style.overflow; root.style.overflow = 'hidden';
    // If the focused button disappears, focus falls back to the page. Escape and Tab must still work then.
    const k = (e) => {
      if (stack.at(-1) !== me || document.activeElement !== document.body) return;
      if (e.key === 'Escape') { e.preventDefault(); close.current?.(); }
      if (e.key === 'Tab') { e.preventDefault(); panel?.focus(); }
    };
    document.addEventListener('keydown', k);
    return () => {
      document.removeEventListener('keydown', k);
      stack.splice(stack.indexOf(me), 1);
      root.style.overflow = was;
      if (back?.isConnected) back.focus?.({ preventScroll: true });
    };
  }, []);
  const onKeyDown = useCallback((e) => {
    if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close.current?.(); return; }
    if (e.key !== 'Tab') return;
    e.stopPropagation();
    const list = focusables(ref.current);
    if (!list.length) { e.preventDefault(); return; }
    const at = document.activeElement;
    if (e.shiftKey && (at === list[0] || at === ref.current)) { e.preventDefault(); list.at(-1).focus(); }
    else if (!e.shiftKey && at === list.at(-1)) { e.preventDefault(); list[0].focus(); }
  }, []);
  return { ref, onKeyDown };
}

/** Places a floating list next to its button (below, or above when there is more room), and closes it on a click outside. */
export function usePopover(open, onClose, { align = 'start', match = true, max = 360, minWidth = 0 } = {}) {
  const anchor = useRef(null); const pop = useRef(null);
  const [style, setStyle] = useState(null);
  const [host, setHost] = useState(null);
  const close = useRef(onClose); close.current = onClose;
  useLayoutEffect(() => {
    // Forget the host too: lists move the focus in when it appears, and a list that is still hidden can't take it.
    if (!open) { setStyle(null); setHost(null); return undefined; }
    // Inside a drawer or dialog the list stays inside it, so screen readers still reach it.
    setHost(anchor.current?.closest('[data-overlay]') || document.body);
    const place = () => {
      const r = anchor.current?.getBoundingClientRect(); if (!r) return;
      const W = document.documentElement.clientWidth; const H = window.innerHeight; const gap = 8; const edge = 12;
      const below = H - r.bottom - gap - edge; const above = r.top - gap - edge;
      const up = below < Math.min(max, 220) && above > below;
      const width = Math.min(Math.max(match ? r.width : 0, minWidth), W - 2 * edge);
      const st = { position: 'fixed', maxHeight: Math.min(max, up ? above : below), maxWidth: W - 2 * edge, ...(width ? { [match === 'min' || !match ? 'minWidth' : 'width']: width } : {}) };
      if (up) st.bottom = H - r.top + gap; else st.top = r.bottom + gap;
      const w = Math.max(width, pop.current?.offsetWidth || 0);
      if (align === 'end') st.right = Math.max(edge, Math.min(W - r.right, W - w - edge)); else st.left = Math.max(edge, Math.min(r.left, W - w - edge));
      setStyle((o) => (o && Object.keys(st).every((k) => o[k] === st[k]) ? o : st));
    };
    place(); const raf = requestAnimationFrame(place); // again once the list has a width
    const out = (e) => { if (!anchor.current?.contains(e.target) && !pop.current?.contains(e.target)) close.current?.(); };
    const scroll = (e) => { if (!pop.current?.contains(e.target)) place(); };
    document.addEventListener('pointerdown', out, true); window.addEventListener('scroll', scroll, true); window.addEventListener('resize', place);
    return () => { cancelAnimationFrame(raf); document.removeEventListener('pointerdown', out, true); window.removeEventListener('scroll', scroll, true); window.removeEventListener('resize', place); };
  }, [open, align, match, max, minWidth]);
  return { anchor, pop, style: style || { position: 'fixed', visibility: 'hidden', top: 0, left: 0 }, host };
}
