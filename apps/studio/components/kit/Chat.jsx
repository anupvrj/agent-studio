'use client';
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ArrowUp, Check, ChevronDown, FileText, LoaderCircle, Mic, Paperclip, X } from 'lucide-react';
import { ModelPicker } from './ModelPicker';
import { Chips } from './Tabs';
import { useToast } from './Toast';
import s from './Chat.module.css';

export const ACCEPT_FILES = '.pdf,.md,.markdown,.txt,.doc,.docx,.rtf,.odt,.pages,.mp4,.mov,.m4v,.webm,.mp3,.wav,.m4a,.png,.jpg,.jpeg,.webp';

/**
 * Speak instead of typing: const voice = useVoice((words) => setText((t) => `${t} ${words}`)); then voice.supported, voice.on, voice.toggle().
 * It uses the browser's own speech service. Chrome sends the sound to Google to turn it into text, so say so next to the button.
 */
export function useVoice(onText) {
  const [on, setOn] = useState(false);
  const [supported, setSupported] = useState(false);
  const [error, setError] = useState('');
  const rec = useRef(null); const cb = useRef(onText); cb.current = onText;
  useEffect(() => { setSupported(!!(window.SpeechRecognition || window.webkitSpeechRecognition)); return () => rec.current?.abort(); }, []);
  const toggle = useCallback(() => {
    if (rec.current) { rec.current.stop(); return; }
    const R = window.SpeechRecognition || window.webkitSpeechRecognition; if (!R) return;
    const r = new R(); r.continuous = true; r.interimResults = false; r.lang = navigator.language || 'en-US';
    r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) cb.current?.(e.results[i][0].transcript.trim()); };
    r.onerror = (e) => setError(e.error === 'not-allowed' ? 'The microphone is blocked for this page. Allow it in the browser, then try again.' : e.error === 'no-speech' || e.error === 'aborted' ? '' : 'Voice typing stopped. Type instead, or try again.');
    r.onend = () => { rec.current = null; setOn(false); };
    setError(''); rec.current = r;
    try { r.start(); setOn(true); } catch { rec.current = null; }
  }, []);
  return { supported, on, error, toggle };
}

/** What was typed and not sent, by `draftKey`, so it is still there after going to another step and back. */
const drafts = new Map();

/** One line about work: an icon, what it is, a short fact on the right. With `more` it opens. */
function Work({ m }) {
  const [open, setOpen] = useState(false); const id = useId(); const Icon = m.icon || (m.done ? Check : LoaderCircle);
  const line = <><Icon size={16} strokeWidth={1.75} className={m.done || m.icon ? s.did : s.doing} aria-hidden /><b>{m.title}</b>{m.sub && <span aria-live="off">{m.sub}</span>}{m.more && <ChevronDown size={15} strokeWidth={1.75} className={open ? s.up : ''} aria-hidden />}</>;
  return <div className={s.work}>{m.more ? <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>{line}</button> : <div className={s.workLine}>{line}</div>}{open && m.more && <div id={id} className={s.workMore} aria-live="off">{m.more}</div>}</div>;
}

/**
 * The chat of a step: messages in a readable column, and the box to write in at the bottom.
 * <Chat agent={{ name: 'Script writer' }} model={{ value, onChange, needs }} placeholder="Ask for a change"
 *   messages={[{ id, role: 'user' | 'agent' | 'work', text, files, title, sub, more, done, error }]} onSend={async ({ text, files }) => …} />
 * `role: 'work'` is one line (title, sub at the right); `more` is what it shows when it is opened. A message may have `body` (any element) instead of text.
 * `role: 'result'` is only its `body`: a card or a button. `above` stands right over the box: the one question that waits. `context={{ label: 'Scene 5', onClear }}` shows what the message is about.
 * `ideas` are short first messages, shown while nothing is said yet: a press writes one in the box, it is not sent.
 * A new number in `focus` puts the cursor in the box.
 * `tools` and `model` sit in the bar of the box. `draftKey` keeps what was typed while the page is away.
 * `files` are browser File objects: upload them in onSend. If onSend throws, the text stays and the error shows. `thinking` shows the agent is busy.
 */
export function Chat({ messages = [], agent, model, tools, above, context, onSend, placeholder = 'Ask for a change', thinking, disabled, empty, ideas, attach = true, voice = true, draft = '', draftKey, focus = 0, show }) {
  const [text, setText] = useState(() => (draftKey && drafts.get(draftKey)) || draft);
  useEffect(() => { if (draftKey) drafts.set(draftKey, text); }, [draftKey, text]);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const input = useRef(null); const area = useRef(null); const log = useRef(null); const column = useRef(null); const top = useRef(null); const held = useRef(false); const pinned = useRef(true);
  const toast = useToast(); const hint = useId();
  const mic = useVoice((w) => setText((t) => (t.trim() ? `${t.trimEnd()} ${w}` : w)));
  const add = (l) => { if (attach && !disabled) setFiles((f) => [...f, ...l]); };
  // Follow new messages, unless the reader scrolled up.
  useEffect(() => { const l = log.current; if (l && pinned.current) l.scrollTop = l.scrollHeight; }, [messages, thinking, above]);
  // Also when a picture loads or the card over the box grows.
  useEffect(() => { const l = log.current; const o = new ResizeObserver(() => { if (pinned.current) l.scrollTop = l.scrollHeight; }); o.observe(l); o.observe(column.current); return () => o.disconnect(); }, []);
  // A button that was pressed can be gone or off after it: the focus goes to the card, or to the messages when there is none.
  useEffect(() => { const a = document.activeElement; if (!held.current || (a && a !== document.body && !(a.disabled && log.current.parentElement.contains(a))) || document.querySelector('[data-overlay]')) return; (top.current || log.current)?.focus({ preventScroll: true }); });
  useEffect(() => { const t = area.current; if (t) { t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight, 200)}px`; } }, [text]);
  useEffect(() => { if (focus) area.current?.focus(); }, [focus]);
  // `show` = { at, n }: brings the message with that `anchor` into view.
  useEffect(() => { if (!show?.at || !log.current) return; const l = [...log.current.querySelectorAll('[data-anchor]')].filter((x) => x.dataset.anchor === show.at).at(-1); if (l) { pinned.current = false; l.scrollIntoView({ block: 'center' }); } }, [show?.at, show?.n]);
  const can = (text.trim() || files.length) && !busy && !disabled;
  const send = async () => {
    if (!can) return;
    if (mic.on) mic.toggle();
    setBusy(true); pinned.current = true;
    // What was written or added while it was sent stays.
    try { await onSend?.({ text: text.trim(), files }); setText((t) => (t === text ? '' : t)); setFiles((l) => l.filter((f) => !files.includes(f))); }
    catch (e) { toast(e.message, 'error'); }
    finally { setBusy(false); area.current?.focus(); }
  };
  return (
    <section className={s.chat} onFocus={() => { held.current = true; }} onBlur={() => { held.current = false; }} aria-label={agent?.name ? `Chat with ${agent.name}` : 'Chat'}>
      <div className={s.log} ref={log} role="log" aria-label="Messages" tabIndex={0} onScroll={(e) => { const t = e.currentTarget; pinned.current = t.scrollHeight - t.scrollTop - t.clientHeight < 60; }}>
        <div className={s.column} ref={column}>
          {!messages.length && !thinking && empty && <p className={s.empty}>{empty}</p>}
          {messages.map((m, i) => (m.role === 'work' ? <Work key={m.id ?? i} m={m} /> : m.role === 'result' ? <div key={m.id ?? i} data-anchor={m.anchor}>{m.body}</div> : (
            <div key={m.id ?? i} data-anchor={m.anchor} className={`${m.role === 'user' ? s.user : s.agent} ${m.error ? s.error : ''}`}>
              <span className="sr-only">{m.role === 'user' ? 'You:' : `${m.name || agent?.name || 'Studio'}:`}</span>
              {m.body || (m.text && <div className={s.text}>{m.text}</div>)}
              {m.files?.length > 0 && <div className={s.files}><Chips items={m.files.map((f) => ({ value: f.name || f, label: f.name || f, icon: FileText }))} /></div>}
            </div>
          )))}
          {thinking && <div className={s.thinking} role="status"><i /><i /><i /><span>{typeof thinking === 'string' ? thinking : 'Working on it'}</span></div>}
        </div>
      </div>
      {above && <div ref={top} role="group" aria-label="Waiting for you" tabIndex={-1} className={s.above}>{above}</div>}
      {!above && !text && !thinking && !messages.length && ideas?.length > 0 && <div className={s.ideas}>{ideas.map((x) => <button key={x} type="button" onClick={() => { setText(x); area.current?.focus(); }}>{x}</button>)}</div>}
      <div className={`${s.composer} ${drag ? s.drag : ''}`} onDragOver={(e) => { if (attach) { e.preventDefault(); setDrag(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDrag(false); }}
        onDrop={(e) => { e.preventDefault(); setDrag(false); add([...e.dataTransfer.files]); }}>
        {context && <span className={s.context}>{context.label}<button type="button" aria-label={`Remove ${context.label} from this message`} onClick={() => { context.onClear(); area.current?.focus(); }}><X size={14} strokeWidth={2} aria-hidden /></button></span>}
        {files.length > 0 && <Chips label="Files to send" items={files.map((f, i) => ({ value: i, label: f.name, icon: FileText }))} onRemove={(i) => { setFiles((x) => x.filter((_, j) => j !== i)); area.current?.focus(); }} />}
        <textarea ref={area} rows={1} value={text} disabled={disabled} placeholder={placeholder} aria-label={placeholder} aria-describedby={mic.on || mic.error ? hint : undefined} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
          onPaste={(e) => { if (attach && e.clipboardData.files.length) { e.preventDefault(); add([...e.clipboardData.files]); } }} />
        {(mic.on || mic.error) && <p id={hint} className={s.voice} role="status">{mic.error || 'Listening. Your browser may send the sound to its maker to write it down.'}</p>}
        <div className={s.bar}>
          {attach && <><button type="button" className={s.tool} aria-label="Attach files" title="Attach files" disabled={disabled} onClick={() => input.current.click()}><Paperclip size={17} strokeWidth={1.75} aria-hidden /></button>
            <input ref={input} type="file" multiple hidden accept={ACCEPT_FILES} onChange={(e) => { add([...e.target.files]); e.target.value = ''; }} /></>}
          <div className={s.tools}>{tools}{model && (React.isValidElement(model) ? model : <ModelPicker size="sm" label="Model" {...model} />)}</div>
          {voice && mic.supported && <button type="button" className={`${s.tool} ${mic.on ? s.live : ''}`} aria-pressed={mic.on} aria-label="Speak your message" title={mic.on ? 'Stop listening' : 'Speak your message'} disabled={disabled} onClick={mic.toggle}><Mic size={17} strokeWidth={1.75} aria-hidden /></button>}
          <button type="button" className={s.send} aria-label="Send" title="Send (Enter)" disabled={!can} onClick={send}>{busy ? <LoaderCircle size={17} className={s.spin} aria-hidden /> : <ArrowUp size={17} strokeWidth={2} aria-hidden />}</button>
        </div>
      </div>
    </section>
  );
}
