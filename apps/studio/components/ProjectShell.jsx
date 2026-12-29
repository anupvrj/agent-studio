'use client';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRightLeft, ChevronDown, FolderOpen, ListTree, Menu as MenuIcon, PanelRight, Pencil, Redo2, Search, Share, Sparkles, Undo2 } from 'lucide-react';
import { api } from '@/lib/api';
import { onStream } from '@/lib/stream';
import { goalTitle, isChatId, projectSteps } from '@/lib/project';
import { Button, Dialog, Field, IconButton, Input, Menu, Steps, useApi, useToast } from '@/components/kit';
import { addressIn } from '@/lib/workspace';
import { useStudio, useWorkspace } from './Shell';
import { MoveTo } from './Workspaces';
import { WorkspaceTile } from './WorkspaceTile';
import s from './ProjectShell.module.css';

const Ctx = createContext(null);
/** { id, run, chat, title, loading, error, reload, href(step) } of the project on screen, kept live. `run` or `chat` can be null. */
export const useProject = () => useContext(Ctx);

/**
 * A step view puts its own actions in the header: useProjectActions({ undo, redo, share }).
 * Leave undo or redo out (or null) while there is nothing to undo. ⌘Z and ⇧⌘Z call them too, except while typing. Gone when the view closes.
 */
export function useProjectActions(actions) {
  const { setActions } = useContext(Ctx);
  const now = useRef(actions); now.current = actions;
  const key = ['undo', 'redo', 'share'].map((k) => (actions?.[k] ? 1 : 0)).join('');
  useEffect(() => {
    const call = (k) => (key['undo redo share'.split(' ').indexOf(k)] === '1' ? () => now.current?.[k]?.() : null);
    setActions({ undo: call('undo'), redo: call('redo'), share: call('share'), on: true });
    return () => setActions({});
  }, [key, setActions]);
}

/** The six steps on top of the chat. A press opens the step's result; one that has none yet is only marked. */
export function StepTrack({ at, made, by, turns }) {
  const { run, href } = useProject(); const step = at || usePathname().split('/')[3] || '';
  const items = useMemo(() => projectSteps(run, by, turns).map((x) => ({ ...x, href: !made || made.has(x.id) ? href(x.id) : `${href('')}?step=${x.id}` })), [run, href, made, by, turns]);
  return <Steps items={items} value={step} />;
}

/** A phone: Undo and Redo move into the menu, so the project's name keeps its room. */
function useNarrow() {
  const [on, set] = useState(false);
  useEffect(() => { const m = window.matchMedia('(max-width: 760px)'); const f = () => set(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return on;
}

export default function ProjectShell({ id, children }) {
  const pathname = usePathname(); const step = pathname.split('/')[3] || '';
  const studio = useStudio(); const narrow = useNarrow();
  const [state, setState] = useState({ run: null, chat: null, loading: true, error: null });
  const [actions, setActions] = useState({});

  // The id can be the chat's or the run's. The other half is found from it.
  const load = useCallback(async () => {
    try {
      let run = null; let chat = null;
      if (isChatId(id)) {
        chat = await api.get(`/api/chats/${encodeURIComponent(id)}`);
        if (chat.runId) run = await api.get(`/api/runs/${encodeURIComponent(chat.runId)}`).catch(() => null);
      } else {
        run = await api.get(`/api/runs/${encodeURIComponent(id)}`);
        const chats = await api.get('/api/chats').catch(() => []);
        chat = chats.find((c) => c.id === run.chatId) || chats.find((c) => c.runId === run.id) || null;
      }
      setState({ run, chat, loading: false, error: null });
    } catch (error) { setState((x) => ({ ...x, loading: false, error: x.run || x.chat ? null : error })); }
  }, [id]);
  useEffect(() => { load(); }, [load]);
  const now = useRef(state); now.current = state;
  useEffect(() => {
    const offs = [
      onStream('reconnect', load),
      onStream('run', (r) => { if (r.id === now.current.run?.id) setState((x) => ({ ...x, run: { ...x.run, ...r } })); }),
      onStream('chat', (d) => { if (d.id === now.current.chat?.id) load(); }),
    ];
    return () => offs.forEach((off) => off());
  }, [load]);
  useEffect(() => {
    const k = (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' || e.target.closest?.('input, textarea, [contenteditable="true"], [data-overlay]')) return;
      const f = e.shiftKey ? actions.redo : actions.undo; if (f) { e.preventDefault(); f(); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [actions]);

  const { run, chat, loading, error } = state;
  // The server's name is the one on Home and in the lists. "Video from a link" becomes the script's own first line there.
  const { data: line, reload: again } = useApi(run || chat ? `/api/projects/${encodeURIComponent(id)}?at=${run?.status || ''}${step}` : null);
  const title = line?.title || chat?.title || run?.title || (run && (goalTitle(run.goal) || run.pipelineName)) || '';
  const base = `/projects/${encodeURIComponent(id)}`;
  const href = useCallback((x) => (x ? `${base}/${x}` : base), [base]);
  const toast = useToast(); const [name, setName] = useState(null); const [saving, setSaving] = useState(false); const ws = useWorkspace(); const [move, setMove] = useState(false);
  const rename = async (t) => {
    setSaving(true);
    try { await api.patch(`/api/projects/${encodeURIComponent(id)}`, { title: t.trim() }); await Promise.all([again(), load()]); setName(null); toast('Name changed'); } catch (e) { toast(e.message, 'error'); } finally { setSaving(false); }
  };
  const suggested = line?.suggestedTitle;
  const value = useMemo(() => ({ id, run, chat, title, loading, error, reload: load, href, setActions }), [id, run, chat, title, loading, error, load, href]);
  useEffect(() => { if (title) document.title = `${title} · Agent Studio`; }, [title, step]);

  const undoRedo = actions.on ? [{ label: 'Undo', icon: Undo2, disabled: !actions.undo, onSelect: () => actions.undo?.() }, { label: 'Redo', icon: Redo2, disabled: !actions.redo, onSelect: () => actions.redo?.() }, '-'] : [];
  return (
    <Ctx.Provider value={value}>
      <div className={s.frame}>
        <header className={s.head}>
          <span className={s.menu}><IconButton icon={MenuIcon} label="Open the menu" onClick={studio?.menu} /></span>
          <h1 className={s.name} title={title}><span className={s.title}>{title || (loading ? 'Loading' : 'Project')}</span></h1>
          {!error && <Menu icon={ChevronDown} size="sm" align="start" label="Project menu" items={[
            ...(narrow ? undoRedo : []),
            suggested && { label: `Name it "${suggested}"`, icon: Sparkles, onSelect: () => rename(suggested) },
            { label: 'Rename', icon: Pencil, onSelect: () => setName(title) }, ws.many && { label: 'Move to another workspace', icon: ArrowRightLeft, onSelect: () => setMove(true) },
            { label: 'Details and log', icon: ListTree, href: href('details') }, { label: 'All projects', icon: FolderOpen, href: '/projects' }, narrow && { label: 'Search', icon: Search, onSelect: studio?.search }]} />}
          {ws.many && <span className={s.where} title={`This project is in ${ws.name}`}><WorkspaceTile icon={ws.icon} size={22} /><span>{ws.name}</span></span>}
          <div className={s.actions}>
            {actions.on && !narrow && <><IconButton icon={Undo2} label="Undo" title="Undo (⌘Z)" disabled={!actions.undo} onClick={() => actions.undo?.()} /><IconButton icon={Redo2} label="Redo" title="Redo (⇧⌘Z)" disabled={!actions.redo} onClick={() => actions.redo?.()} /></>}
            <Button icon={PanelRight} href={href(step === 'results' ? '' : 'results')} aria-expanded={step === 'results'} aria-label="Results" title={narrow ? 'Results' : undefined}>{narrow ? undefined : 'Results'}</Button>
            {actions.share && <Button icon={Share} onClick={actions.share} aria-label="Share">{narrow ? undefined : 'Share'}</Button>}
          </div>
        </header>
        <div className={s.body}>{children}</div>
        {move && <MoveTo what="project" item={{ id, title }} onClose={() => setMove(false)} onMoved={(w) => window.location.assign(addressIn(w.id, window.location.href))} />}
        {name !== null && <Dialog title="Rename this project" onClose={() => setName(null)} footer={<><Button onClick={() => setName(null)}>Cancel</Button><Button kind="primary" busy={saving} disabled={!name.trim() || name.trim() === title} onClick={() => rename(name)}>Save</Button></>}>
          <Field label="Name"><Input value={name} onChange={setName} maxLength={80} autoFocus onKeyDown={(e) => { if (e.key === 'Enter' && name.trim() && name.trim() !== title) { e.preventDefault(); rename(name); } }} /></Field>
        </Dialog>}
      </div>
    </Ctx.Provider>
  );
}
