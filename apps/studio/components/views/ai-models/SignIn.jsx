'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, ExternalLink } from 'lucide-react';
import { Button, Dialog, Field, Input, Note, Status, useApi, useToast } from '@/components/kit';
import { api } from '@/lib/api';
import { connectionsChanged } from './Connections';
import { ABOUT, isKey, titleOf } from './connections';
import s from './AiModels.module.css';

const SETUP = { 'claude-plan': 'claude', 'claude-key': 'claude', 'codex-plan': 'codex', 'openai-key': 'codex' };
const WHO = { 'claude-plan': 'Claude', 'codex-plan': 'OpenAI' };

/** Sign in, switch account or add a key, for one connection. `now` starts the plan sign-in at once (the person pressed Sign in). */
export function SignIn({ c, now, onClose }) {
  const missing = c.installed === false;
  const key = isKey(c);
  if (missing && !(c.id === 'gemini')) return <Install c={c} onClose={onClose} />;
  return key ? <KeyForm c={c} onClose={onClose} /> : c.id === 'gemini' ? <Gemini c={c} onClose={onClose} missing={missing} /> : <PlanSignIn c={c} now={now} onClose={onClose} />;
}

export function Command({ text }) {
  const toast = useToast();
  const copy = () => navigator.clipboard.writeText(text).then(() => toast('Copied.'), () => toast('Could not copy. Select the text and copy it.', 'error'));
  return <div className={s.command}><code>{text}</code><Button size="sm" icon={Copy} onClick={copy}>Copy</Button></div>;
}

function Install({ c, onClose }) {
  const { data } = useApi('/api/setup');
  const tool = data?.tools?.find((t) => t.id === SETUP[c.id]);
  const name = tool?.name || (SETUP[c.id] === 'codex' ? 'Codex' : 'Claude Code');
  const [busy, setBusy] = useState(false);
  const again = async () => { setBusy(true); await api.get('/api/connections?fresh=1').catch(() => {}); connectionsChanged(); setBusy(false); };
  return (
    <Dialog title={`Install ${name} first`} sub={`${name} is a free program from ${SETUP[c.id] === 'codex' ? 'OpenAI' : 'Anthropic'}. The Studio works through it.`} onClose={onClose}
      footer={<><Button onClick={onClose}>Close</Button><Button kind="primary" busy={busy} onClick={again}>Check again</Button></>}>
      <div className={s.stack}>
        <p>Open Terminal, paste this and press Return.</p>
        {tool?.install?.command ? <Command text={tool.install.command} /> : <p className={s.small}>Reading the command…</p>}
        {tool?.install?.url && <a className={s.out} href={tool.install.url} target="_blank" rel="noreferrer">Official instructions<ExternalLink size={14} aria-hidden /></a>}
      </div>
    </Dialog>
  );
}

function KeyForm({ c, onClose, children }) {
  const toast = useToast();
  const [v, setV] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const about = ABOUT[c.id] || {};
  const keyName = /key$/i.test(c.name) ? c.name : `${c.name} API key`;
  const save = async (e) => {
    e?.preventDefault(); if (!v.trim() || busy) return; setBusy(true); setErr('');
    try { const r = await api.post(`/api/connections/${c.id}/signin`, { apiKey: v.trim() }); setV(''); toast(r.detail || `${keyName} saved.`); connectionsChanged(); onClose(); }
    catch (x) { setErr(x.message); setBusy(false); }
  };
  return (
    <Dialog title={c.status === 'ready' || c.status === 'expired' ? `Replace the ${keyName}` : c.id === 'gemini' ? 'Connect Gemini' : `Add your ${keyName}`} sub={c.id === 'gemini' ? undefined : about.off} onClose={onClose}
      footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" busy={busy} disabled={!v.trim()} onClick={save}>Check and save</Button></>}>
      <form onSubmit={save} className={s.stack}>
        {children}
        <Field label="API key" error={err || null} hint={about.where && <>Create one at <a href={about.url} target="_blank" rel="noreferrer">{about.where}</a>.</>}><Input type="password" value={v} onChange={setV} autoComplete="off" spellCheck={false} data-autofocus={c.id === 'gemini' ? undefined : true} /></Field>
        <p className={s.small}>The check is free. The key is encrypted on this computer, is never shown again, and agents can’t read it.</p>
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}

const Gemini = ({ c, onClose, missing }) => (
  <KeyForm c={c} onClose={onClose}>
    <div className={s.stack}>
      <b>With your Google account</b>
      {missing && <><p>Install the Gemini program in Terminal.</p><Command text="npm install -g @google/gemini-cli" /></>}
      <p>Run <code>gemini</code> in Terminal and pick “Login with Google”. Then choose Check again in this card’s menu, or reload this page.</p>
      <b>Or with a Gemini key</b>
    </div>
  </KeyForm>
);

/** The program opens its own sign-in page in the browser. The Studio only shows the link and hands over a code if asked. */
function PlanSignIn({ c, now, onClose }) {
  const toast = useToast();
  const [job, setJob] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [code, setCode] = useState(''); const [sent, setSent] = useState(false);
  const live = useRef(true); const timer = useRef(null); const id = useRef(null); const started = useRef(false);
  const done = useRef(onClose); done.current = onClose;
  const poll = useCallback(async () => {
    try {
      const j = await api.get(`/api/connections/jobs/${id.current}`); if (!live.current) return;
      setJob(j);
      if (!j.done) { timer.current = setTimeout(poll, 1200); return; }
      id.current = null; connectionsChanged();
      if (j.ok) { toast(`Signed in to ${c.name}. Steps that waited for it carry on.`); done.current(); } else setErr(j.message || 'The sign-in did not finish.');
    } catch (e) { if (live.current) { id.current = null; setErr(e.message); } }
  }, [c.name, toast]);
  const start = useCallback(async () => {
    setErr(''); setJob(null); setSent(false); setCode(''); setBusy(true);
    try {
      const r = await api.post(`/api/connections/${c.id}/signin`);
      if (!live.current) { if (r.jobId) api.post(`/api/connections/jobs/${r.jobId}/cancel`).catch(() => {}); return; }
      id.current = r.jobId; setJob({ url: r.url }); poll();
    } catch (e) { if (live.current) setErr(e.message); }
    if (live.current) setBusy(false);
  }, [c.id, poll]);
  useEffect(() => {
    live.current = true;
    if (now && !started.current) { started.current = true; start(); }
    return () => { live.current = false; clearTimeout(timer.current); if (id.current) { api.post(`/api/connections/jobs/${id.current}/cancel`).catch(() => {}); id.current = null; } };
  }, [now, start]);
  const sendCode = async (e) => {
    e.preventDefault(); if (!code.trim()) return; setSent(true);
    try { await api.post(`/api/connections/jobs/${id.current}/code`, { code: code.trim() }); setCode(''); } catch (x) { setSent(false); toast(x.message, 'error'); }
  };
  const waiting = job && !job.done && !err; const who = WHO[c.id];
  const again = c.status === 'ready';
  return (
    <Dialog title={again ? `Switch the ${c.name} account` : `Sign in to ${c.name}`} onClose={onClose}
      sub={c.place === 'separate' ? 'This sign-in is only for Agent Studio. Claude Code on this computer keeps its own.' : c.id === 'claude-plan' ? 'This is Claude Code’s own sign-in, so it counts for this whole computer.' : 'This sign-in is only for Agent Studio. Your Codex app keeps its own.'}
      footer={waiting ? <><Button onClick={onClose}>Cancel</Button>{job.url && <Button kind="primary" href={job.url} target="_blank" rel="noreferrer" iconEnd={ExternalLink}>Open the sign-in page</Button>}</>
        : <><Button onClick={onClose}>Cancel</Button><Button kind="primary" busy={busy} onClick={start}>{err ? 'Try again' : `Sign in with ${c.id === 'codex-plan' ? 'ChatGPT' : 'Claude'}`}</Button></>}>
      <div className={s.stack} aria-live="polite">
        {err ? <Note tone="bad" title="The sign-in did not finish">{err}</Note>
          : waiting || busy ? <><Status tone="work">{job?.url || waiting ? 'Waiting for you in the browser' : 'Starting the sign-in'}</Status><p>A page from {who} opened in your browser. Finish there, and this window closes by itself. If no page opened, use the button below.</p></>
            : <p>A page from {who} opens in your browser. The Studio never sees your password.</p>}
        {waiting && job.wantsCode && (
          <form onSubmit={sendCode} className={s.code}>
            <Field label="Code from the page" hint="Only if the page shows one."><Input value={code} onChange={setCode} autoComplete="off" spellCheck={false} /></Field>
            <Button type="submit" busy={sent} disabled={!code.trim()}>Send</Button>
          </form>
        )}
      </div>
    </Dialog>
  );
}
