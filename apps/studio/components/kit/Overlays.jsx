'use client';
import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { X, Ellipsis } from 'lucide-react';
import { Button, IconButton } from './Button';
import { renderIcon } from './icon';
import { useOverlay, usePopover } from './overlay';
import s from './Overlays.module.css';

function Panel({ side, onClose, title, sub, icon, footer, footerStart, width, children, role = 'dialog', closeButton = true }) {
  const id = useId();
  const { ref, onKeyDown } = useOverlay(onClose);
  // Messages stay above the buttons of a side panel (Toast.module.css).
  const foot = useRef(null);
  useEffect(() => {
    if (!side || !foot.current) return undefined;
    const root = document.documentElement; const before = root.style.getPropertyValue('--drawer-foot');
    const watch = new ResizeObserver(() => { if (foot.current) root.style.setProperty('--drawer-foot', `${foot.current.offsetHeight}px`); });
    watch.observe(foot.current);
    return () => { watch.disconnect(); if (before) root.style.setProperty('--drawer-foot', before); else root.style.removeProperty('--drawer-foot'); };
  }, [side, !!(footer || footerStart)]); // eslint-disable-line react-hooks/exhaustive-deps
  return createPortal(
    <div data-overlay className={`${s.back} ${side ? s.right : s.center}`} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div ref={ref} tabIndex={-1} role={role} aria-modal="true" aria-labelledby={`${id}t`} aria-describedby={sub ? `${id}s` : undefined}
        className={side ? s.drawer : s.dialog} style={{ width }} onKeyDown={onKeyDown}>
        <header className={s.head}>
          {icon}
          <div className={s.titles}><h2 id={`${id}t`}>{title}</h2>{sub && <div className={s.sub} id={`${id}s`}>{sub}</div>}</div>
          {closeButton && <IconButton icon={X} label="Close" onClick={onClose} />}
        </header>
        {children && <div className={s.body}>{children}</div>}
        {(footer || footerStart) && <footer ref={foot} className={s.foot}><div className={s.start}>{footerStart}</div>{footer}</footer>}
      </div>
    </div>, document.body);
}

/**
 * {open && <Drawer title="Google" sub={<Status tone="ok">Connected</Status>} icon={<AppLogo id="google" size={44} />}
 *   onClose={close} footerStart={<Button kind="danger">Disconnect</Button>} footer={<Button kind="primary">Save</Button>}>…</Drawer>}
 * Slides in from the right; the full screen on a phone. Focus stays inside and goes back to the opener.
 */
export function Drawer({ open = true, width = 520, ...p }) { return open ? <Panel side width={width} {...p} /> : null; }

/** Same props as Drawer, in the middle of the screen. For a short question use Confirm. */
export function Dialog({ open = true, width = 500, ...p }) { return open ? <Panel width={width} {...p} /> : null; }

/** {ask && <Confirm title="Sign out of Codex?" text="…" confirmLabel="Sign out of Codex" onConfirm={go} onClose={close}>extra lines</Confirm>}. `danger` colours the button red; `busy` while it works. */
export function Confirm({ open = true, title, text, children, confirmLabel = 'Continue', cancelLabel = 'Cancel', danger, busy, onConfirm, onClose }) {
  if (!open) return null;
  return (
    <Panel role="alertdialog" width={500} title={title} sub={text} onClose={onClose} closeButton={false}
      footer={<><Button onClick={onClose} data-autofocus>{cancelLabel}</Button><Button kind={danger ? 'danger' : 'primary'} busy={busy} onClick={onConfirm}>{confirmLabel}</Button></>}>
      {children}
    </Panel>
  );
}

/**
 * <Menu label="More" items={[{ label: 'Duplicate', icon: Copy, onSelect }, '-', { label: 'Delete', danger: true, onSelect }]} />
 * An item can have `href` instead of onSelect. Shows a "…" button, or a text button when `text` is given.
 */
export function Menu({ label = 'More', text, icon = Ellipsis, items, kind = 'ghost', size = 'md', align = 'end' }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const { anchor, pop, style, host } = usePopover(open, () => setOpen(false), { align, match: false, minWidth: 184 });
  const btn = () => anchor.current?.querySelector('button');
  const first = useRef('first');
  useEffect(() => { if (open && host) { const l = [...pop.current.querySelectorAll('[role="menuitem"]')]; (first.current === 'last' ? l.at(-1) : l[0])?.focus(); } }, [open, host, pop]);
  const close = (focus) => { setOpen(false); if (focus) btn()?.focus(); };
  const openAt = (w) => { first.current = w; setOpen(true); };
  const keys = (e) => {
    const l = [...pop.current.querySelectorAll('[role="menuitem"]:not([aria-disabled="true"])')]; const i = l.indexOf(document.activeElement);
    const to = { ArrowDown: l[(i + 1) % l.length], ArrowUp: l.at(i <= 0 ? -1 : i - 1), Home: l[0], End: l.at(-1) }[e.key];
    if (to) { e.preventDefault(); to.focus(); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
    if (e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); close(true); }
    if (e.key.length === 1 && /\S/.test(e.key) && !e.metaKey && !e.ctrlKey) l.find((x) => x.textContent.toLowerCase().startsWith(e.key.toLowerCase()))?.focus();
  };
  const trigger = {
    kind, size, 'aria-haspopup': 'menu', 'aria-expanded': open, 'aria-controls': open ? id : undefined, onClick: () => (open ? close() : openAt('first')),
    onKeyDown: (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); openAt('first'); } if (e.key === 'ArrowUp') { e.preventDefault(); openAt('last'); } },
  };
  return (
    <span ref={anchor} className={s.anchor}>
      {text ? <Button icon={icon === Ellipsis ? undefined : icon} {...trigger}>{text}</Button> : <IconButton icon={icon} label={label} {...trigger} />}
      {open && host && createPortal(
        <div ref={pop} id={id} role="menu" aria-label={text || label} className={s.menu} style={style} onKeyDown={keys}>
          {items.filter(Boolean).map((it, i) => {
            if (it === '-') return <div key={i} role="separator" className={s.sep} />;
            const p = { role: 'menuitem', tabIndex: -1, className: `${s.item} ${it.danger ? s.red : ''}`, children: <>{renderIcon(it.icon, 16)}<span>{it.label}</span></> };
            if (it.href) return it.href.startsWith('/') && !it.href.startsWith('/api/') ? <Link key={i} href={it.href} onClick={() => close()} {...p} /> : <a key={i} href={it.href} onClick={() => close()} {...p} />;
            return <button key={i} type="button" aria-disabled={it.disabled || undefined} onClick={() => { if (it.disabled) return; close(true); it.onSelect?.(); }} {...p} />;
          })}
        </div>, host)}
    </span>
  );
}
