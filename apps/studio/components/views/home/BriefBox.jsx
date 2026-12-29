'use client';
import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { FileText, Film, HardDrive, Image as ImageIcon, Link2, Mail, Mic, Music, Paperclip, X } from 'lucide-react';
import { ACCEPT_FILES, Button, IconButton, Select, useApi, useToast, useVoice } from '@/components/kit';
import { api } from '@/lib/api';
import { BRIEF } from '@/lib/workspace';
import { useWorkspace } from '@/components/Shell';
import { addFile, LENGTHS, lengthIn, linksIn, SHAPES } from '@/lib/drafts';
import { fileSize, lengthWords, linkWords } from '@/lib/words';
import s from './BriefBox.module.css';

const GooglePicker = dynamic(() => import('./GooglePicker'));
const KIND = [[/\.(mp4|mov|m4v|webm)$/i, Film], [/\.(mp3|wav|m4a)$/i, Music], [/\.(png|jpe?g|webp)$/i, ImageIcon]];
export const fileIcon = (name) => (KIND.find(([re]) => re.test(name)) || [0, FileText])[1];

/** Everything a new video can start from. "Plan my video" saves it as a draft and opens the plan; nothing runs yet. */
export default function BriefBox({ text, setText, draft, focus }) {
  const router = useRouter(); const toast = useToast(); const help = useId(); const menuId = useId();
  const [files, setFiles] = useState(() => (draft?.files || []).map((f) => ({ name: f.name, size: f.size, saved: true })));
  const [refs, setRefs] = useState(draft?.references || []);
  const [picked, setPicked] = useState(draft?.lengthPicked ? draft.lengthSec : null);
  const [google, setGoogle] = useState(null); // 'gmail' | 'drive' while the picker is open
  const [busy, setBusy] = useState('');
  const [drag, setDrag] = useState(false);
  const area = useRef(null); const input = useRef(null); const saved = useRef(draft?.id || null);
  const voice = useVoice((w) => setText((t) => (t.trim() ? `${t.trimEnd()} ${w}` : w)));
  const links = useMemo(() => linksIn(text), [text]);
  const length = picked || lengthIn(text) || 90;
  const lengths = [...new Set([...LENGTHS, length])].sort((a, b) => a - b).map((v) => ({ value: v, label: lengthWords(v) }));
  const can = (text.trim() || files.length || refs.length) && !busy;

  useLayoutEffect(() => { const t = area.current; t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight, 280)}px`; }, [text]);
  useEffect(() => { if (focus) { const t = area.current; t.focus(); t.setSelectionRange(t.value.length, t.value.length); } }, [focus]);

  const add = (list) => { const more = [...list].map((file) => ({ file, name: file.name, size: file.size })); if (!busy) setFiles((f) => [...f, ...more]); }; // copied at once: the input's own list is emptied after this
  const drop = async (f) => {
    setFiles((l) => l.filter((x) => x !== f));
    if (f.saved && saved.current) try { await api.del(`/api/drafts/${saved.current}/files?name=${encodeURIComponent(f.name)}`); } catch (e) { toast(e.message, 'error'); setFiles((l) => [...l, f]); }
  };

  const plan = async () => {
    if (!can) return;
    if (voice.on) voice.toggle();
    setBusy('Saving');
    try {
      const body = { text: text.trim(), references: refs, ...(picked ? { lengthSec: picked } : {}) };
      const d = saved.current ? await api.put(`/api/drafts/${saved.current}`, body) : await api.post('/api/drafts', body);
      saved.current = d.id;
      // "/style-…" is a learned look, and the plan has its own place for that.
      const look = /(?:^|\s)\/(style-(?:(mined)-)?([a-z0-9-]+))/.exec(text);
      if (look && !d.look) await api.put(`/api/drafts/${d.id}`, { look: look[2] ? { kind: 'reel', id: look[3] } : { kind: 'style', id: look[1] } }).catch(() => {});
      // One after another. When one fails, the ones before it stay and the next try goes on from there.
      for (const f of files) if (!f.saved) { setBusy(`Adding ${f.name}`); const now = await addFile(d.id, f.file); const name = now.files.at(-1).name; setFiles((l) => l.map((x) => (x === f ? { name, size: f.size, saved: true } : x))); }
      sessionStorage.removeItem(BRIEF);
      router.push(`/new?draft=${d.id}`);
    } catch (e) { toast(e.message, 'error'); setBusy(''); }
  };

  // ---------- "/" picks a skill for this video only ----------
  const [caret, setCaret] = useState(0); const [at, setAt] = useState(0); const [shut, setShut] = useState(-1);
  const word = /(^|\s)\/([a-z0-9-]*)$/.exec(text.slice(0, caret)); const start = word ? word.index + word[1].length : -1;
  const skills = useApi(word ? '/api/skills' : null);
  const found = useMemo(() => (!word || !Array.isArray(skills.data) ? [] : skills.data.filter((x) => x.enabled !== false && x.name.includes(word[2])).sort((a, b) => (b.source === 'learned') - (a.source === 'learned') || a.name.localeCompare(b.name)).slice(0, 7)), [word?.[2], skills.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const menu = found.length > 0 && shut !== start; const on = Math.min(at, found.length - 1);
  const pick = (x) => { const next = `${text.slice(0, start)}/${x.name} `; setText(next + text.slice(caret).replace(/^\s+/, '')); setAt(0); setTimeout(() => { area.current?.focus(); area.current?.setSelectionRange(next.length, next.length); setCaret(next.length); }, 0); };
  const keys = (e) => {
    if (e.nativeEvent.isComposing) return;
    if (menu) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt((on + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pick(found[on]); return; }
      if (e.key === 'Escape') { e.preventDefault(); setShut(start); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); plan(); }
  };

  const ws = useWorkspace();
  return (
    <section className={`${s.box} ${drag ? s.drag : ''}`} aria-label="New video"
      onDragOver={(e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); setDrag(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDrag(false); }}
      onDrop={(e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}>
      <div className={s.write}>
        <textarea ref={area} rows={1} value={text} placeholder={`Describe a video${ws.many ? ` for ${ws.name}` : ''}, paste a link, or drop a file`} aria-label="Describe a video, paste a link, or drop a file" aria-describedby={help}
          aria-autocomplete="list" aria-controls={menu ? menuId : undefined} aria-activedescendant={menu ? `${menuId}-${on}` : undefined}
          onChange={(e) => { setText(e.target.value); setCaret(e.target.selectionStart); setAt(0); setShut(-1); }} onSelect={(e) => setCaret(e.currentTarget.selectionStart)} onKeyDown={keys} onBlur={() => setShut(start)} onFocus={() => setShut(-1)}
          onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); add(e.clipboardData.files); } }} />
        <span id={help} className="sr-only">Type / to use a skill for this video. Enter opens the plan, Shift and Enter starts a new line.</span>
        {menu && (
          <div id={menuId} role="listbox" aria-label="Skills" className={s.menu}>
            {found.map((x, i) => <div key={x.name} id={`${menuId}-${i}`} role="option" aria-selected={i === on} className={i === on ? s.at : ''} onPointerMove={() => setAt(i)} onMouseDown={(e) => { e.preventDefault(); pick(x); }}><b>/{x.name}</b>{x.source === 'learned' && <em>Learned look</em>}<small>{x.description}</small></div>)}
          </div>
        )}
      </div>
      {(files.length > 0 || links.length > 0 || refs.length > 0) && (
        <ul className={s.items} aria-label="Goes with your brief">
          {links.map((l) => <Item key={l} icon={Link2} name={linkWords(l)} />)}
          {files.map((f, i) => <Item key={`${f.name}${i}`} icon={fileIcon(f.name)} name={f.name} note={fileSize(f.size)} onRemove={busy ? null : () => drop(f)} />)}
          {refs.map((r) => <Item key={r.id} icon={r.kind === 'gmail' ? Mail : HardDrive} name={r.name || 'No subject'} note={r.kind === 'gmail' ? 'Gmail' : 'Drive'} onRemove={busy ? null : () => setRefs((l) => l.filter((x) => x.id !== r.id))} />)}
        </ul>
      )}
      {(voice.on || voice.error) && <p className={s.voice} role="status">{voice.error || 'Listening. Your browser may send the sound to its maker to write it down.'}</p>}
      <div className={s.bar}>
        <Button icon={Paperclip} disabled={!!busy} onClick={() => input.current.click()}>Attach</Button>
        <input ref={input} type="file" multiple hidden accept={ACCEPT_FILES} onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
        <Button icon={Mail} disabled={!!busy} onClick={() => setGoogle('gmail')}>From Gmail</Button>
        <Button icon={HardDrive} disabled={!!busy} onClick={() => setGoogle('drive')}>From Drive</Button>
        <Select label="Length" value={length} onChange={setPicked} options={lengths} disabled={!!busy} />
        <Select label="Shape" value="9:16" options={SHAPES} disabled={!!busy} />
        <span className={s.end}>
          {voice.supported && <IconButton icon={Mic} label={voice.on ? 'Stop listening' : 'Speak your brief'} aria-pressed={voice.on} className={voice.on ? s.live : ''} onClick={voice.toggle} />}
          <Button kind="primary" disabled={!can} busy={!!busy} onClick={plan}>{busy ? <span className={s.busy}>{busy}</span> : 'Plan my video'}</Button>
        </span>
      </div>
      {google && <GooglePicker from={google} chosen={refs} onClose={() => setGoogle(null)} onAdd={(l) => { setRefs((x) => [...x.filter((r) => r.kind !== google), ...l]); setGoogle(null); }} />}
    </section>
  );
}

function Item({ icon: Icon, name, note, onRemove }) {
  return <li><Icon size={14} strokeWidth={1.75} aria-hidden /><span>{name}</span>{note && <small>{note}</small>}{onRemove && <button type="button" aria-label={`Remove ${name}`} onClick={onRemove}><X size={13} aria-hidden /></button>}</li>;
}
