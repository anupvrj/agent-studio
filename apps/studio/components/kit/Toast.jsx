'use client';
import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CircleCheck, CircleAlert, X } from 'lucide-react';
import s from './Toast.module.css';

const Ctx = createContext(() => {});
/**
 * const toast = useToast();
 * toast('Saved');  toast(e.message, 'error');  toast('Scene 2 was removed', { action: { label: 'Undo', onClick: undo } });
 * Good news goes away by itself; errors stay longer. Hovering keeps one open.
 */
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const timers = useRef(new Map());
  const drop = useCallback((id) => { clearTimeout(timers.current.get(id)); timers.current.delete(id); setItems((x) => x.filter((i) => i.id !== id)); }, []);
  const wait = useCallback((t) => { clearTimeout(timers.current.get(t.id)); timers.current.set(t.id, setTimeout(() => drop(t.id), t.tone === 'error' ? 9000 : t.action ? 7000 : 3500)); }, [drop]);
  const push = useCallback((text, opt = 'ok') => {
    const t = { id: Math.random(), text: String(text ?? ''), ...(typeof opt === 'string' ? { tone: opt } : { tone: 'ok', ...opt }) };
    setItems((x) => [...x.slice(-3), t]); wait(t);
  }, [wait]);
  const box = <div className={s.toasts}>{items.map((t) => (
    <div key={t.id} role={t.tone === 'error' ? 'alert' : 'status'} className={`${s.toast} ${t.tone === 'error' ? s.error : ''}`} onMouseEnter={() => clearTimeout(timers.current.get(t.id))} onMouseLeave={() => wait(t)}>
      {t.tone === 'error' ? <CircleAlert size={18} aria-hidden /> : <CircleCheck size={18} aria-hidden />}
      <span>{t.text}</span>
      {t.action && <button type="button" className={s.act} onClick={() => { drop(t.id); t.action.onClick?.(); }}>{t.action.label}</button>}
      <button type="button" aria-label="Close message" onClick={() => drop(t.id)}><X size={15} aria-hidden /></button>
    </div>
  ))}</div>;
  return <Ctx.Provider value={push}>{children}{items.length > 0 && createPortal(box, document.body)}</Ctx.Provider>;
}
