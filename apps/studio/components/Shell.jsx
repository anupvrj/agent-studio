'use client';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { House, Clapperboard, CalendarDays, Zap, History, ChartNoAxesColumn, LayoutPanelTop, Bot, Workflow, Plug, Cpu, Settings, Search, Plus, Menu as MenuIcon, X, UserRound, TriangleAlert } from 'lucide-react';
import '@/lib/guard';
import { api } from '@/lib/api';
import { onStream } from '@/lib/stream';
import { nav } from '@/lib/nav';
import { tidyAddress, workspaceId } from '@/lib/workspace';
import { setPlan } from '@/lib/plan';
import { andList, useConnections } from '@/lib/studio';
import { Beta, Button, IconButton, ToastProvider, useApi } from '@/components/kit';
import { focusables } from '@/components/kit/overlay';
import SignIn from './SignIn';
import FileViewer from './FileViewer';
import Notify from './Notify';
import Logo from './Logo';
import Palette from './Palette';
import { Switcher } from './Workspaces';
import s from './Shell.module.css';

// `beta: true` puts the Beta tag after a page that is still being tested.
export const NAV = [
  [
    { href: '/', label: 'Home', icon: House, also: ['/new'] },
    { href: '/projects', label: 'Projects', icon: Clapperboard, live: true },
    { href: '/calendar', label: 'Calendar', icon: CalendarDays },
    { href: '/automations', label: 'Automations', icon: Zap },
    { href: '/activity', label: 'Activity', icon: History },
    { href: '/posts', label: 'Your posts', icon: ChartNoAxesColumn },
  ], [
    { href: '/templates', label: 'Templates', icon: LayoutPanelTop },
    { href: '/agents', label: 'Agents', icon: Bot },
    { href: '/workflows', label: 'Workflows', icon: Workflow },
  ], [
    { href: '/apps', label: 'Apps', icon: Plug },
    { href: '/ai-models', label: 'AI models', icon: Cpu },
    { href: '/settings', label: 'Settings', icon: Settings },
  ],
];

const StudioCtx = createContext(null);
/** Facts about this Studio from /api/meta: folder, Claude Code version, tool and model lists. null while loading. */
export const useMeta = () => useContext(StudioCtx)?.meta ?? null;
/** { meta, runs: { working, waiting, stopped }, connections: { list, reload }, search() } shared by the whole app. */
export const useStudio = () => useContext(StudioCtx);
/** { id, name, icon, many } of the workspace this tab shows. `many`: there is more than one, so pages say which. `name` is '' while loading. */
export function useWorkspace() { const l = useContext(StudioCtx)?.runs?.workspaces; const w = l?.find((x) => x.id === workspaceId); return { id: workspaceId, name: w?.name || '', icon: w?.icon, many: !!w && l.length > 1 }; }

/** Which frame a page gets: the side bar, the narrow bar of a project (its page needs the room, app/projects/[id]/layout.jsx) or nothing (first start). */
const frameOf = (p) => (/^\/projects\/[^/]+/.test(p) ? 'project' : /^\/setup(\/|$)/.test(p) ? 'bare' : 'side');

/** The Studio, or in its place the page to sign in or to create the account. */
export default function Shell({ children }) {
  const [unknown, setUnknown] = useState(false); const { data } = useApi('/api/login');
  useEffect(() => { const on = () => setUnknown(true); window.addEventListener('studio:connect-browser', on); return () => window.removeEventListener('studio:connect-browser', on); }, []);
  if (unknown) return <SignIn />;
  // A browser that was connected before there were accounts: it only has to fill in the form.
  if (data && data.account === null) return <SignIn connected />;
  return <Studio me={data?.account}>{children}</Studio>;
}

function Studio({ me, children }) {
  const router = useRouter();
  const pathname = usePathname() || '/';
  const [meta, setMeta] = useState(null);
  const [runs, setRuns] = useState({ working: 0, waiting: 0, stopped: [] });
  const [claude, setClaude] = useState(null); // null = not checked yet
  const [hidden, setHidden] = useState(false);
  const [phone, setPhone] = useState(false);
  const [palette, setPalette] = useState(false);
  const connections = useConnections();
  const recheck = useRef(connections.reload); recheck.current = connections.reload;

  // Sign-in of the Claude plan, checked on load, every minute, and when the engine answers "signed out".
  useEffect(() => {
    let was = null;
    const check = () => api.get('/api/auth/state').then((a) => { setPlan(a.plan); setClaude(!!a.signedIn); if (was !== null && was !== !!a.signedIn) recheck.current(); was = !!a.signedIn; }).catch(() => {});
    check(); const t = setInterval(check, 60000);
    const out = () => { setClaude(false); recheck.current(); };
    window.addEventListener('studio:signed-out', out);
    return () => { clearInterval(t); window.removeEventListener('studio:signed-out', out); };
  }, []);
  useEffect(() => { nav.push = (href) => router.push(href); }, [router]);
  useEffect(() => { tidyAddress(); }, [pathname]);
  useEffect(() => { setHidden(localStorage.getItem('studio:collapsed') === '1'); }, []);
  useEffect(() => { api.get('/api/meta').then(setMeta).catch(() => setMeta({ offline: true })); }, []);
  useEffect(() => {
    let seen = '';
    const refresh = () => api.get('/api/status').then((x) => {
      const { stopped } = x; setRuns(x);
      const key = stopped.map((x) => x.id).join(); if (seen !== key && key) recheck.current(); seen = key;
    }).catch(() => {});
    refresh();
    const offs = [onStream('run', refresh), onStream('reconnect', refresh)]; window.addEventListener('studio:workspaces', refresh);
    return () => { offs.forEach((off) => off()); window.removeEventListener('studio:workspaces', refresh); };
  }, []);
  const toggleSide = useCallback(() => setHidden((h) => { localStorage.setItem('studio:collapsed', h ? '0' : '1'); return !h; }), []);
  useEffect(() => {
    const k = (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
      if (e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((x) => !x); }
      if (e.key === '\\') { e.preventDefault(); toggleSide(); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [toggleSide]);
  useEffect(() => { setPhone(false); }, [pathname]);

  const search = useCallback(() => setPalette(true), []);
  const menu = useCallback(() => setPhone(true), []);
  const studio = useMemo(() => ({ meta, runs, connections, search, menu }), [meta, runs, connections.list, connections.error, search, menu]); // eslint-disable-line react-hooks/exhaustive-deps
  const frame = frameOf(pathname);
  const bar = frame === 'bare' || pathname.startsWith('/ai-models') ? null : <SignInBar connections={connections.list} claude={claude} stopped={runs.stopped} />;

  return (
    <StudioCtx.Provider value={studio}>
      <ToastProvider>
        <FileViewer />
        <Notify news={runs.news} />
        <a href="#main" className={s.skip}>Skip to the page</a>
        <div className={`${s.app} ${frame === 'side' ? s.withSide : ''} ${hidden ? s.sideHidden : ''}`}>
          {frame === 'project' && <Rail pathname={pathname} runs={runs} search={search} me={me} />}
          {frame !== 'bare' && <SideBar over={frame === 'project'} pathname={pathname} runs={runs} meta={meta} me={me} search={search} open={phone} onClose={() => setPhone(false)} />}
          <div className={s.col}>
            {frame === 'side' && (
              <header className={s.phoneBar}>
                <IconButton icon={MenuIcon} label="Open the menu" aria-expanded={phone} onClick={() => { if (hidden && window.innerWidth >= 900) toggleSide(); else setPhone(true); }} />
                <Switcher phone list={runs.workspaces} />
                <IconButton icon={Search} label="Search" onClick={search} />
              </header>
            )}
            {bar}
            <main id="main" tabIndex={-1} className={s.main}>{children}</main>
          </div>
        </div>
        {palette && <Palette onClose={() => setPalette(false)} go={(href) => { setPalette(false); router.push(href); }} toggleSide={frame === 'side' ? () => { setPalette(false); toggleSide(); } : null} />}
      </ToastProvider>
    </StudioCtx.Provider>
  );
}

const isOn = (n, pathname) => (n.href === '/' ? pathname === '/' : pathname === n.href || pathname.startsWith(`${n.href}/`)) || n.also?.includes(pathname);

/** The menu of a project page: the same pages as the side bar, as icons that say their name on hover and focus. */
function Rail({ pathname, runs, search, me }) {
  const item = (n) => { const waits = n.live ? runs.waiting : 0; return (
    <li key={n.href}><Link href={n.href} className={`${s.icon} ${isOn(n, pathname) ? s.iconOn : ''}`} data-tip={n.label} aria-label={`${n.label}${n.beta ? ' (Beta)' : ''}${waits ? `, ${waits} waiting for you` : ''}`} aria-current={isOn(n, pathname) ? 'page' : undefined}><n.icon size={19} strokeWidth={1.75} aria-hidden />{waits > 0 && <i className={s.dot} aria-hidden />}</Link></li>); };
  const all = NAV.flat(); const settings = all.at(-1);
  return (
    <aside className={s.rail} aria-label="Main menu">
      <Link href="/" className={s.railLogo} data-tip="Agent Studio" aria-label="Agent Studio, home"><Logo /></Link>
      <Switcher small list={runs.workspaces} />
      <Link href="/?new=1" className={s.plus} data-tip="New project" aria-label="New project"><Plus size={18} strokeWidth={2} aria-hidden /></Link>
      <nav aria-label="Pages"><ul>{all.slice(0, -1).map(item)}<li><button type="button" className={s.icon} data-tip="Search (⌘K)" aria-label="Search" onClick={search}><Search size={19} strokeWidth={1.75} aria-hidden /></button></li></ul></nav>
      <ul className={s.railEnd}>{item(settings)}<li><Link href="/settings?tab=account" className={s.me} data-tip={me?.name || 'Your account'} aria-label="Your account"><UserRound size={16} strokeWidth={1.75} aria-hidden /></Link></li></ul>
    </aside>
  );
}

/** The menu with names. On a phone, and on a project page (`over`), it slides over the page. */
function SideBar({ over, pathname, runs, meta, me, search, open, onClose }) {
  const side = useRef(null);
  // On a phone the side bar slides over the page: focus goes in, stays in, and comes back.
  useEffect(() => {
    if (!open) return undefined;
    const back = document.activeElement; focusables(side.current)[0]?.focus();
    const k = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab') return;
      const l = focusables(side.current); const at = document.activeElement;
      if (e.shiftKey && at === l[0]) { e.preventDefault(); l.at(-1).focus(); } else if (!e.shiftKey && at === l.at(-1)) { e.preventDefault(); l[0].focus(); }
    };
    document.addEventListener('keydown', k);
    return () => { document.removeEventListener('keydown', k); if (back?.isConnected) back.focus?.(); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const on = (n) => isOn(n, pathname);
  return (
    <>
      {open && <div className={s.shade} onClick={onClose} />}
      <aside ref={side} className={`${s.side} ${over ? s.over : ''} ${open ? s.open : ''}`} aria-label="Main menu">
        <div className={s.top}>
          <Link href="/" className={s.brand}><Logo />Agent Studio</Link>
          <IconButton size="sm" icon={Search} label="Search (⌘K)" onClick={search} />
          <span className={s.closeMenu}><IconButton size="sm" icon={X} label="Close the menu" onClick={onClose} /></span>
        </div>
        <Switcher list={runs.workspaces} />
        <Button kind="primary" icon={Plus} href="/?new=1" wide className={s.new} onClick={onClose}>New project</Button>
        <nav className={s.nav} aria-label="Pages">
          {NAV.map((group, i) => (
            <ul key={group[0].href} aria-label={i === 1 ? 'Shared by all workspaces' : undefined}>
              {i === 1 && runs.workspaces?.length > 1 && <li className={s.shared} aria-hidden>Shared by all workspaces</li>}
              {group.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} className={`${s.link} ${on(n) ? s.on : ''}`} aria-current={on(n) ? 'page' : undefined} onClick={onClose}>
                    <n.icon size={17} strokeWidth={1.75} aria-hidden /><span>{n.label}</span>{n.beta && <Beta />}
                    {n.live && runs.waiting > 0 && <b className={s.count} title={`${runs.waiting} waiting for you`}>{runs.waiting}<span className="sr-only"> waiting for you</span></b>}
                    {n.live && !runs.waiting && runs.working > 0 && <b className={`${s.count} ${s.working}`} title={`${runs.working} working now`}>{runs.working}<span className="sr-only"> working now</span></b>}
                  </Link>
                </li>
              ))}
            </ul>
          ))}
        </nav>
        <Link href="/settings?tab=account" className={s.foot} title={meta?.claudeVersion ? `Claude Code ${meta.claudeVersion.split(' ')[0]}` : undefined} onClick={onClose}>
          <span className={s.avatar} aria-hidden><UserRound size={17} strokeWidth={1.75} /></span>
          <span className={s.footWords}><b>{me?.name || 'Your account'}</b><span className={meta?.offline ? s.bad : ''}>{meta?.offline ? 'The engine is not running' : 'This computer'}</span></span>
        </Link>
      </aside>
    </>
  );
}

const PROVIDER = { 'claude-plan': 'claude', 'codex-plan': 'openai', 'openai-key': 'openai', 'openrouter-key': 'openrouter', 'claude-key': 'claude', gemini: 'gemini' };

/** Says which AI needs a sign-in and what waits for it. Everything else in the Studio stays open. */
function SignInBar({ connections, claude, stopped }) {
  const [closed, setClosed] = useState('');
  const list = connections || (claude === false ? [{ id: 'claude-plan', name: 'Claude', status: 'off' }] : []);
  if (!connections && claude !== false) return null;
  const none = !list.some((c) => c.status === 'ready');
  const waits = (c) => stopped.filter((r) => r.provider === (c.provider || PROVIDER[c.id]) || r.provider === c.id);
  const bad = list.filter((c) => ['expired', 'problem'].includes(c.status) || (c.status === 'off' && waits(c).length));
  // The old engine can't start anything without Claude, so say so while it is signed out.
  if (claude === false && list.every((c) => c.old || !connections) && !bad.some((c) => c.id === 'claude-plan')) bad.unshift(list.find((c) => c.id === 'claude-plan') || { id: 'claude-plan', name: 'Claude', status: 'off' });
  if (!bad.length && !none) return null;
  const names = andList(bad.map((c) => c.name));
  const held = [...new Map(bad.flatMap(waits).map((r) => [r.id, r])).values()];
  const key = `${bad.map((c) => c.id + c.status).join()}|${held.map((r) => r.id).join()}`;
  if (closed === key) return null;
  const title = !bad.length ? 'Connect an AI to start' : `${names} ${bad.length > 1 ? 'need' : 'needs'} you to sign in${bad.every((c) => c.status === 'expired') ? ' again' : ''}`;
  const text = held.length ? `${held.length === 1 ? 'Waiting:' : `${held.length} projects are waiting:`} ${andList(held.slice(0, 3).map((r) => r.title))}${held.length > 3 ? ' and more' : ''}.`
    : !bad.length ? 'Agents need at least one. You can look around without it.' : `Nothing is stopped. New work on ${names} starts after you sign in.`;
  return (
    <div className={s.bar} role="status">
      <TriangleAlert size={17} strokeWidth={1.75} aria-hidden />
      <p><b>{title}</b> <span>{text}</span></p>
      <Button size="sm" href={`/ai-models?tab=connections${bad[0] ? `&connect=${bad[0].id}` : ''}`}>{bad.length ? 'Sign in' : 'Connect'}</Button>
      <IconButton size="sm" icon={X} label="Hide this message" onClick={() => setClosed(key)} />
    </div>
  );
}
