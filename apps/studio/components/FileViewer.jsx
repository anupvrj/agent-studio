'use client';
import React, { useEffect, useState } from 'react';
import { ExternalLink, Copy, Download } from 'lucide-react';
import { Button, Drawer, Note, Skeleton, useToast } from '@/components/kit';
import s from './FileViewer.module.css';

/** In-app file viewer, like a code editor's preview: Markdown, text, JSON, images, video and audio open in a side panel.
 *  Open it from anywhere with openFile({ url, name }). */
export function openFile(file) { document.dispatchEvent(new CustomEvent('open-file', { detail: file })); }

const kindOf = (name = '') => {
  const n = name.toLowerCase();
  if (/\.(png|jpe?g|webp|gif|svg)$/.test(n)) return 'image';
  if (/\.(mp4|mov|m4v|webm)$/.test(n)) return 'video';
  if (/\.(mp3|wav|m4a|aac|ogg)$/.test(n)) return 'audio';
  if (/\.(md|markdown)$/.test(n)) return 'markdown';
  if (/\.json$/.test(n)) return 'json';
  if (/\.(txt|srt|vtt|csv|log|html|css|js|yaml|yml)$/.test(n)) return 'text';
  if (/\.pdf$/.test(n)) return 'pdf';
  return 'other';
};
/** A file can be opened under a plain name ("Cover"): then its address says what it is. */
const kindOfFile = ({ name, url }) => { const k = kindOf(name); if (k !== 'other') return k; const q = new URL(url || '', 'http://x').searchParams; return kindOf(q.get('path') || q.get('file') || String(url || '').split('?')[0]); };

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const inline = (s) => esc(s)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
  .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');

/** Small, safe Markdown renderer (text is escaped first): headings, lists, quotes, tables, rules, code blocks. */
export function markdown(src) {
  const lines = src.replace(/\r/g, '').split('\n');
  const out = [];
  for (let i = 0; i < lines.length;) {
    const l = lines[i];
    if (/^```/.test(l)) { const buf = []; i += 1; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); i += 1; out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`); continue; }
    const h = l.match(/^(#{1,6})\s+(.*)/); if (h) { out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); i += 1; continue; }
    if (/^\s*(---|\*\*\*)\s*$/.test(l)) { out.push('<hr/>'); i += 1; continue; }
    if (/^\|/.test(l) && /^\|?\s*:?-{2,}/.test(lines[i + 1] || '')) {
      const row = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = row(l); i += 2; const body = [];
      while (i < lines.length && /^\|/.test(lines[i])) body.push(row(lines[i++]));
      out.push(`<table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
      continue;
    }
    if (/^>\s?/.test(l)) { const buf = []; while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(inline(lines[i++].replace(/^>\s?/, ''))); out.push(`<blockquote>${buf.join('<br/>')}</blockquote>`); continue; }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      const ordered = /^\s*\d+\./.test(l); const buf = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) buf.push(`<li>${inline(lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, ''))}</li>`);
      out.push(ordered ? `<ol>${buf.join('')}</ol>` : `<ul>${buf.join('')}</ul>`); continue;
    }
    if (!l.trim()) { i += 1; continue; }
    // Always take the current line (a '#hashtag' or '|' line that is no heading or table would otherwise loop forever).
    const buf = [inline(lines[i++])]; while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|>|\||```|\s*([-*]|\d+\.)\s)/.test(lines[i])) buf.push(inline(lines[i++]));
    out.push(`<p>${buf.join('<br/>')}</p>`);
  }
  return out.join('\n');
}

export default function FileViewer() {
  const [file, setFile] = useState(null);
  const [text, setText] = useState(null);
  const [err, setErr] = useState(''); const toast = useToast();
  useEffect(() => {
    const h = (e) => { setFile(e.detail); setText(null); setErr(''); };
    document.addEventListener('open-file', h); return () => document.removeEventListener('open-file', h);
  }, []);
  const kind = file ? kindOfFile(file) : null;
  useEffect(() => {
    if (!file || !['markdown', 'json', 'text'].includes(kind)) return undefined;
    let on = true; // a slow file must not land in the one opened after it
    fetch(file.url).then((r) => (r.ok ? r.text() : Promise.reject(new Error(r.status === 404 ? 'It is not there any more.' : `The Studio answered with ${r.status}.`)))).then((x) => on && setText(x)).catch((e) => on && setErr(e.message));
    return () => { on = false; };
  }, [file, kind]);
  if (!file) return null;
  let pretty = text;
  if (kind === 'json' && text) { try { pretty = JSON.stringify(JSON.parse(text), null, 2); } catch { /* show as is */ } }
  const reads = ['markdown', 'json', 'text'].includes(kind);
  const copy = async () => { try { await navigator.clipboard.writeText(text); toast('Copied'); } catch { toast('The browser did not allow copying. Select the text and copy it.', 'error'); } };
  return (
    <Drawer title={file.name} sub={file.sub} width={760} onClose={() => setFile(null)}
      footerStart={text ? <Button icon={Copy} onClick={copy}>Copy text</Button> : undefined}
      footer={<><Button icon={ExternalLink} href={file.url} target="_blank" rel="noreferrer">New tab</Button><Button icon={Download} href={file.url} download={file.name}>Download</Button></>}>
      {err && <Note tone="bad" title="The file could not be opened">{err}</Note>}
      {!err && reads && text === null && <Skeleton lines={6} />}
      {kind === 'markdown' && text !== null && <div className={s.md} dangerouslySetInnerHTML={{ __html: markdown(text) }} />}
      {(kind === 'json' || kind === 'text') && text !== null && <pre className={s.pre} tabIndex={0}>{pretty}</pre>}
      {kind === 'image' && <img className={s.media} src={file.url} alt={file.name} />}
      {kind === 'video' && <video className={s.media} src={file.url} controls autoPlay playsInline />}
      {kind === 'audio' && <audio className={s.audio} src={file.url} controls autoPlay />}
      {kind === 'pdf' && <iframe className={s.page} src={file.url} title={file.name} />}
      {kind === 'other' && <p>This kind of file has no preview. Download it, or open it in a new tab.</p>}
    </Drawer>
  );
}

/** A link that opens a file in the in-app viewer (middle-click or Cmd-click still opens a new tab). */
export function FileLink({ url, name, sub, className, title, children }) {
  return (
    <a href={url} className={className} title={title || `Open ${name}`}
      onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; e.preventDefault(); openFile({ url, name, sub }); }}>
      {children}
    </a>
  );
}
