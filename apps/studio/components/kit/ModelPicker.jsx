'use client';
import React, { useEffect, useId, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Check, ChevronDown, Search as SearchIcon } from 'lucide-react';
import { useField, useFieldName } from './Forms';
import { Status, Tile, connectionLabel } from './Status';
import { Button } from './Button';
import { focusables, usePopover } from './overlay';
import { useApi } from './useApi';
import s from './ModelPicker.module.css';

const PAYS = { 'claude-plan': 'Your Claude plan', 'codex-plan': 'Your ChatGPT plan', 'claude-key': 'Your API key', 'openai-key': 'Your API key', 'openrouter-key': 'Your API key', gemini: 'Your Google sign-in' };
const STATE = { ready: ['ok', 'Ready'], off: ['off', 'Not connected'], expired: ['turn', 'Sign-in ended'], checking: ['work', 'Checking'], problem: ['bad', 'Problem'] };
const MAX = 40; // rows per connection before "type to find more"

/** A ref is "<connection>/<model id>"; the model id can have slashes too. */
export const splitRef = (ref) => { const i = String(ref || '').indexOf('/'); return i < 0 ? { connection: '', model: String(ref || '') } : { connection: ref.slice(0, i), model: ref.slice(i + 1) }; };
export const modelOptionsUrl = (needs) => { const n = (Array.isArray(needs) ? needs : String(needs || '').split(',')).filter(Boolean); return `/api/model-options${n.length ? `?needs=${encodeURIComponent(n.join(','))}` : ''}`; };
/** A name for a model that is not in the list: `inherit` is what the account uses by itself. */
export const modelName = (id) => ({ inherit: 'Default model', '': 'Default model', opus: 'Latest Opus', sonnet: 'Latest Sonnet', haiku: 'Latest Haiku' }[id] || id);

const isMissing = (e) => /not found|no such|unknown|404/i.test(e?.message || '');

/**
 * <ModelPicker value={modelRef} onChange={(ref, model, connection) => …} needs={['tools', 'web']} />
 * Backup: <ModelPicker value={backupRef} onChange={setBackup} allowNone noneLabel="No backup, wait for me" />, where "none" is the value for no model.
 * Models are grouped by connection. A model that can't do the job is grey and says why. `onConnect(id)` handles Connect and
 * Sign in; without it they open the AI models page. `options` gives the list yourself instead of loading it. `size="sm"` is for a chat header.
 */
export function ModelPicker({ value, onChange, needs, allowNone, noneLabel = 'No backup, wait for me', label, placeholder = 'Choose a model', onConnect, options, disabled, size = 'md', width, className = '', ...p }) {
  const loaded = useApi(options ? null : modelOptionsUrl(needs));
  const { data, error, loading, reload } = options ? { data: options, reload: () => {} } : loaded;
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [at, setAt] = useState('');
  const id = useId();
  const router = useRouter();
  const f = useField({ ...p, label });
  const fieldName = useFieldName();
  const name = label || fieldName;
  const { anchor, pop, style, host } = usePopover(open, () => setOpen(false), { max: 560, minWidth: 340 });
  const groups = Array.isArray(data) ? data : null;

  const chosen = useMemo(() => {
    if (!value) return null;
    if (value === 'none') return { name: noneLabel, none: true };
    for (const g of groups || []) { const m = g.models.find((x) => x.ref === value); if (m) return { name: m.name, connection: g.connection }; }
    const r = splitRef(value); return { name: modelName(r.model), connection: r.connection };
  }, [value, groups, noneLabel]);

  // What is on screen, and the flat list the arrow keys walk through.
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = (groups || []).map((g) => {
    const all = g.models.filter((m) => { const t = `${m.name} ${m.id} ${m.hint || ''} ${g.connection.name}`.toLowerCase(); return words.every((w) => t.includes(w)); });
    let models = all.slice(0, MAX); const sel = all.find((m) => m.ref === value); if (sel && !models.includes(sel)) models = [sel, ...models.slice(0, MAX - 1)];
    return { ...g, models, more: all.length - models.length, total: all.length };
  }).filter((g) => !words.length || g.total);
  const off = (g) => g.connection.status === 'off';
  const showNone = allowNone && (!words.length || words.every((w) => noneLabel.toLowerCase().includes(w)));
  const flat = [...(showNone ? [{ ref: 'none' }] : []), ...shown.flatMap((g) => g.models.map((m) => ({ ref: m.ref, m, g, no: !!m.blocked || off(g) })))];
  const active = flat.find((x) => x.ref === at && !x.no) || flat.find((x) => !x.no);

  const show = () => { if (disabled) return; setQ(''); setAt(value || ''); setOpen(true); reload(); };
  const close = (focus = true) => { setOpen(false); if (focus) anchor.current?.focus(); };
  const pick = (x) => { if (!x || x.no) return; close(); if (x.ref !== value) onChange?.(x.ref, x.m || null, x.g?.connection || null); };
  const connect = (cid) => { close(); if (onConnect) onConnect(cid); else router.push(`/ai-models?tab=connections&connect=${encodeURIComponent(cid)}`); };
  const optId = (ref) => `${id}-${String(ref).replace(/[^\w-]/g, '_')}`;
  const activeId = active ? optId(active.ref) : undefined;
  useEffect(() => { if (open && host && activeId) pop.current?.querySelector(`#${CSS.escape(activeId)}`)?.scrollIntoView({ block: 'nearest' }); }, [open, host, activeId, pop]);
  useEffect(() => { if (open && host) pop.current?.querySelector('input')?.focus({ preventScroll: true }); }, [open, host, pop]);

  const keys = (e) => {
    const onInput = e.target.tagName === 'INPUT';
    const go = (d, from = flat.indexOf(active)) => { e.preventDefault(); let i = from + d; while (flat[i]?.no) i += d; if (flat[i]) setAt(flat[i].ref); };
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'Tab') {
      // Tab walks through the Sign in buttons, then leaves the menu.
      e.stopPropagation();
      const l = focusables(pop.current); const i = l.indexOf(document.activeElement);
      if ((e.shiftKey && i <= 0) || (!e.shiftKey && i === l.length - 1)) { e.preventDefault(); close(); }
    } else if (!onInput) return;
    else if (e.key === 'ArrowDown') go(1);
    else if (e.key === 'ArrowUp') go(-1);
    else if (e.key === 'PageDown') go(1, Math.min(flat.length - 2, flat.indexOf(active) + 7));
    else if (e.key === 'PageUp') go(-1, Math.max(1, flat.indexOf(active) - 7));
    else if (e.key === 'Enter') { e.preventDefault(); pick(active); }
  };

  const row = (x, name, hint, right) => (
    <div key={x.ref} id={optId(x.ref)} role="option" aria-selected={x.ref === value} aria-disabled={x.no || undefined}
      className={`${s.option} ${x === active ? s.at : ''} ${x.ref === value ? s.on : ''}`} onPointerMove={() => !x.no && at !== x.ref && setAt(x.ref)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(x)}>
      <span className={s.words}><span className={s.name}>{name}</span>{hint && <small>{hint}</small>}</span>
      {right && <span className={s.pays}>{right}</span>}
      <span className={s.tick}>{x.ref === value && <Check size={16} strokeWidth={1.75} aria-hidden />}</span>
    </div>
  );
  const via = chosen && !chosen.none && connectionLabel(chosen.connection);

  return (
    <>
      <button ref={anchor} type="button" aria-haspopup="dialog" aria-expanded={open} disabled={disabled} {...f} aria-label={`${name || 'Model'}: ${chosen?.name || placeholder}${via ? `, ${via.name}` : ''}`}
        className={`${s.trigger} ${s[size]} ${open ? s.open : ''} ${className}`} style={{ width }}
        onClick={() => (open ? close() : show())} onKeyDown={(e) => { if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); show(); } }}>
        <span className={chosen && !chosen.none ? s.value : s.placeholder}>{chosen?.name || placeholder}</span>
        {via && <span className={s.via}><Tile letter={via.letter} size="sm" /><span data-via>{via.name}</span></span>}
        <ChevronDown size={15} strokeWidth={1.75} aria-hidden />
      </button>
      {open && host && createPortal(
        <div ref={pop} role="dialog" aria-label={label || 'Choose a model'} className={s.pop} style={style} onKeyDown={keys}>
          <div className={s.search}>
            <SearchIcon size={15} strokeWidth={1.75} aria-hidden />
            <input type="text" role="combobox" aria-expanded="true" aria-controls={`${id}l`} aria-activedescendant={activeId} aria-autocomplete="list" aria-label="Search models" placeholder="Search models" autoComplete="off" spellCheck={false}
              value={q} onChange={(e) => { setQ(e.target.value); setAt(''); }} />
          </div>
          <div className={s.scroll}>
            {/* Buttons can't live inside a listbox, so each group is its own list, and all of them belong to the search box. */}
            <div id={`${id}l`}>
              {showNone && <div role="listbox" aria-label="No model">{row(flat[0], noneLabel, null, null)}</div>}
              {shown.map((g) => {
                const c = connectionLabel(g.connection); const st = STATE[g.connection.status] || STATE.checking;
                return (
                  <section key={g.connection.id}>
                    <header className={s.group}>
                      <Tile letter={c.letter} size="sm" /><b>{c.name}</b><span className={s.account}>{PAYS[g.connection.id] || g.connection.pays}</span>
                      <Status tone={st[0]}>{st[1]}</Status>
                      {['off', 'expired', 'problem'].includes(g.connection.status) && <Button size="sm" onClick={() => connect(g.connection.id)} aria-label={`${g.connection.status === 'off' ? 'Connect' : 'Sign in to'} ${c.name}`}>{g.connection.status === 'off' ? 'Connect' : 'Sign in'}</Button>}
                    </header>
                    <div role="listbox" aria-label={c.name}>
                      {g.models.map((m) => {
                        const x = flat.find((y) => y.ref === m.ref);
                        const why = m.blocked ? (typeof m.blocked === 'string' ? m.blocked : 'This model can’t do this step') : null;
                        return row(x, m.name, why || [m.hint, m.textOnly && !/text/i.test(m.hint || '') && 'Text steps only'].filter(Boolean).join('. '), m.pays === 'plan' ? 'In plan' : 'Paid');
                      })}
                    </div>
                    {g.more > 0 && <p className={s.info}>{g.more} more. Type a name to find one.</p>}
                    {!g.total && <p className={s.info}>No models to show yet.</p>}
                  </section>
                );
              })}
            </div>
            {!groups && loading && <div className={s.load} role="status"><span className="sr-only">Loading models</span>{[0, 1, 2, 3].map((i) => <i key={i} />)}</div>}
            {!groups && error && (
              <div className={s.fail} role="alert"><b>{isMissing(error) ? 'The model list is not ready yet' : 'The model list did not load'}</b><span>{isMissing(error) ? 'This Studio engine does not offer it. Your saved choice is kept.' : error.message}</span><Button size="sm" onClick={reload}>Try again</Button></div>
            )}
            {groups && !shown.length && !showNone && <p className={s.info} role="status">{words.length ? `No model matches “${q.trim()}”.` : 'Connect an AI first, on the AI models page.'}</p>}
          </div>
          <p className={s.foot}>The same model can appear twice, once per account.</p>
        </div>, host)}
    </>
  );
}
