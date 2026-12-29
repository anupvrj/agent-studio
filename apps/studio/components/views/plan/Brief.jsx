'use client';
import React, { useRef, useState } from 'react';
import { HardDrive, Link2, Mail, Paperclip, Pencil, X } from 'lucide-react';
import { ACCEPT_FILES, Button, IconButton, Select, Textarea, useToast } from '@/components/kit';
import { fileIcon } from '@/components/views/home/BriefBox';
import { api } from '@/lib/api';
import { addFile } from '@/lib/drafts';
import { linkWords } from '@/lib/words';
import s from './Brief.module.css';

const LINK_USE = [{ value: '', label: 'Let the agents decide' }, { value: 'style', label: 'Style reference', hint: 'Copy its look and pace' }, { value: 'content', label: 'Content', hint: 'Take facts and story from it' }];
const FILE_USE = [{ value: '', label: 'Let the agents decide' }, { value: 'content', label: 'Content', hint: 'Script, notes or facts' }, { value: 'raw', label: 'My footage', hint: 'Used in the video' }, { value: 'reference', label: 'Style reference', hint: 'Copy its look and pace' }, { value: 'music', label: 'Music' }];
const SAID = { style: 'style reference', reference: 'style reference', content: 'content', raw: 'my footage', music: 'music' };

/** The brief, with everything that goes along. "Edit" changes it in place and says what each file and link is for. */
export default function Brief({ draft: d, onSaved }) {
  const toast = useToast(); const input = useRef(null); const edit = useRef(null);
  const [text, setText] = useState(null); const [busy, setBusy] = useState('');
  const editing = text !== null;
  const run = async (what, job) => { setBusy(what); try { await onSaved(await job()); return true; } catch (e) { toast(e.message, 'error'); return false; } finally { setBusy(''); } };
  const put = (body) => run('role', () => api.put(`/api/drafts/${d.id}`, body));
  const done = async () => { if (text === d.text || await run('save', () => api.put(`/api/drafts/${d.id}`, { text }))) { setText(null); setTimeout(() => edit.current?.querySelector('button')?.focus(), 0); } };
  const add = async (list) => { for (const f of list) if (!await run(`Adding ${f.name}`, () => addFile(d.id, f))) return; };
  const link = (url, role) => put({ links: d.links.map((l) => ({ url: l.url, role: (l.url === url ? role : l.role) || undefined })) });
  const items = [
    ...d.links.map((l) => ({ key: l.url, icon: Link2, name: linkWords(l.url), href: l.url, role: l.role, use: LINK_USE, onUse: (r) => link(l.url, r) })),
    ...d.files.map((f) => ({ key: f.name, icon: fileIcon(f.name), name: f.name, href: f.url, role: f.role, use: FILE_USE, onUse: (r) => r && put({ fileRoles: { [f.name]: r } }), onRemove: () => run('drop', () => api.del(`/api/drafts/${d.id}/files?name=${encodeURIComponent(f.name)}`)) })),
    ...d.references.map((r) => ({ key: r.id, icon: r.kind === 'gmail' ? Mail : HardDrive, name: `${r.kind === 'gmail' ? 'Email' : 'Drive'}: ${r.name || 'no name'}`, onRemove: () => put({ references: d.references.filter((x) => x.id !== r.id) }) })),
  ];
  return (
    <section className={s.card} aria-labelledby="brief">
      <header>
        <h3 id="brief">Your brief</h3>
        {editing ? <div className={s.acts}><Button disabled={!!busy} onClick={() => setText(null)}>Cancel</Button><Button kind="primary" busy={busy === 'save'} onClick={done}>Save</Button></div>
          : <span ref={edit}><Button kind="ghost" icon={Pencil} onClick={() => setText(d.text)}>Edit</Button></span>}
      </header>
      {editing ? <Textarea label="Your brief" autoFocus grow rows={4} maxHeight={420} value={text} onChange={setText} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); done(); } if (e.key === 'Escape' && text === d.text) setText(null); }} />
        : <Words text={d.text} />}
      {editing ? (
        <>
          {items.length > 0 && <ul className={s.list}>{items.map((x) => <li key={x.key}><x.icon size={16} strokeWidth={1.75} aria-hidden /><span title={x.name}>{x.name}</span>{x.use && <Select size="sm" label={`Use ${x.name} for`} width={190} align="end" value={x.role || ''} disabled={!!busy} onChange={x.onUse} options={x.use} />}{x.onRemove ? <IconButton size="sm" icon={X} label={`Remove ${x.name}`} disabled={!!busy} onClick={x.onRemove} /> : <i />}</li>)}</ul>}
          <div className={s.attach}><Button size="sm" icon={Paperclip} busy={busy.startsWith('Adding')} disabled={!!busy} onClick={() => input.current.click()}>{busy.startsWith('Adding') ? busy : 'Attach a file'}</Button><span>Links go in the text.</span></div>
          <input ref={input} type="file" multiple hidden accept={ACCEPT_FILES} onChange={(e) => { add([...e.target.files]); e.target.value = ''; }} />
        </>
      ) : items.length > 0 && <ul className={s.chips}>{items.map((x) => { const w = <><span>{x.name}</span>{SAID[x.role] && <em> ({SAID[x.role]})</em>}</>; return <li key={x.key}>{x.href ? <a href={x.href} target="_blank" rel="noreferrer">{w}</a> : w}</li>; })}</ul>}
    </section>
  );
}

function Words({ text }) {
  const [all, setAll] = useState(false); const long = text.length > 420 || text.split('\n').length > 6;
  if (!text.trim()) return <p className={s.none}>No text yet. The agents work from the files and links.</p>;
  return <><p className={`${s.text} ${long && !all ? s.cut : ''}`}>{text}</p>{long && <button type="button" className={s.more} aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show less' : 'Show all of it'}</button>}</>;
}
