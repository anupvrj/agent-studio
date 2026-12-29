'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, Cpu, Download, Terminal, UserRound, Video } from 'lucide-react';
import { Button, Dialog, ErrorState, Note, Skeleton, Status } from '@/components/kit';
import { api } from '@/lib/api';
import { Command } from '../ai-models/SignIn';
import { Band, Foot, Head, Line } from './Frame';
import s from './Setup.module.css';

const ABOUT = {
  node: [Cpu, 'Runs the studio'], ffmpeg: [Video, 'Puts video and sound together'], python: [Terminal, 'Runs the tools that cut and measure video'],
  claude: [Bot, 'Uses your own Claude plan or API key'], codex: [Bot, 'Uses your own ChatGPT plan'],
  ytdlp: [Download, 'Gets the videos you paste as links'], footage: [UserRound, 'Python packages for editing your own footage'],
};
const GROUPS = [['required', 'To make videos'], ['ai', 'AI tools, choose at least one'], ['extra', 'For extra features']];
const SAYS = { next: ['off', 'Next'], working: ['work', 'Installing'], done: ['ok', 'Installed'], failed: ['bad', 'Not installed'], stopped: ['off', 'Stopped'] };
const version = (t) => (t.version ? ` Version ${String(t.version).replace(/^v/, '').split(' ')[0]}.` : '');
const count = (n) => `${n} ${n === 1 ? 'tool' : 'tools'}`;

/** What is on this computer, and installing what is missing. `next`: what the Continue button does ({ href } or { onClick }). */
export default function Install({ at, of, next, onReady }) {
  const [d, setD] = useState(null); const [error, setError] = useState(null); const [busy, setBusy] = useState('');
  const [picked, setPicked] = useState({}); const [ask, setAsk] = useState(false); const [details, setDetails] = useState(true); const [said, setSaid] = useState('');
  const load = useCallback(async () => { try { setD(await api.get('/api/install')); setError(null); } catch (e) { setError(e); } }, []);
  useEffect(() => { load(); }, [load]);
  const job = d?.job; const running = !!job?.running;
  // While something installs, ask every second. When it ends, look at the whole computer again.
  useEffect(() => {
    if (!running) return undefined; let on = true;
    const t = setInterval(async () => { try { const r = await api.get('/api/install/job'); if (!on) return; if (r.job?.running) setD((o) => ({ ...o, job: r.job })); else { on = false; await load(); } } catch { /* the next second tries again */ } }, 1000);
    return () => { on = false; clearInterval(t); };
  }, [running, load]);
  const log = useRef(null); useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [job?.log?.length, details]);

  const ready = !!d && d.tools.filter((t) => t.need === 'required').every((t) => t.installed);
  useEffect(() => { if (d) onReady?.(ready && !running); }, [ready, running, d?.tools, onReady]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d) return <><Head title="Install what is needed" sub="Checking this computer." />{error ? <ErrorState error={error} onRetry={load} title="Could not check this computer" /> : <Skeleton rows={6} height={56} />}</>;

  const missing = d.tools.filter((t) => !t.installed); const hasAi = d.tools.some((t) => t.need === 'ai' && t.installed);
  const wants = (t) => !t.installed && !t.install.terminal && (t.need === 'required' || (picked[t.id] ?? (t.need === 'extra' || (t.id === 'claude' && !hasAi))));
  const chosen = missing.filter(wants); const byHand = missing.filter((t) => t.install.terminal);
  const again = async () => { setBusy('again'); await load(); setBusy(''); };
  const go = async (ids) => { setAsk(false); setSaid(''); setBusy('install'); try { const r = await api.post('/api/install', { ids }); setD((o) => ({ ...o, job: r.job })); } catch (e) { setSaid(e.message); } setBusy(''); };
  const halt = async () => { setBusy('stop'); try { await api.post('/api/install/stop'); } catch (e) { setSaid(e.message); } setBusy(''); };
  const block = missing.filter((t) => t.need === 'required').map((t) => t.name).join(' and ');
  const on = <Button kind="primary" disabled={!ready} {...(ready ? next : {})}>Continue</Button>;
  const failed = !running && job ? job.items.filter((x) => x.state === 'failed' && missing.some((t) => t.id === x.id)) : [];

  if (running) {
    const n = job.items.findIndex((x) => x.state === 'working'); const done = job.items.filter((x) => ['done', 'failed'].includes(x.state)).length;
    return (
      <>
        <Head title="Installing" sub={`Tool ${Math.max(n, 0) + 1} of ${job.items.length}. You can leave this page open and do something else.`} />
        <div className={s.progress} role="progressbar" aria-label="Installed tools" aria-valuemin={0} aria-valuemax={job.items.length} aria-valuenow={done}><span style={{ width: `${((done + (n >= 0 ? 0.5 : 0)) / job.items.length) * 100}%` }} /></div>
        <div className={s.box}><ul aria-live="polite">{job.items.map((x) => <Line key={x.id} icon={ABOUT[x.id][0]} title={x.name} sub={x.state === 'done' ? `${ABOUT[x.id][1]}.${version(x)}` : x.says || ABOUT[x.id][1]}><Status tone={SAYS[x.state][0]}>{SAYS[x.state][1]}</Status></Line>)}</ul></div>
        <button type="button" className={s.toggle} aria-expanded={details} onClick={() => setDetails(!details)}>{details ? 'Hide details' : 'Show details'}</button>
        {details && <pre ref={log} className={s.log} tabIndex={0} aria-label="What the installer says">{job.log.join('\n')}</pre>}
        <Foot at={at} of={of}><Button onClick={halt} busy={busy === 'stop' || job.stopping}>Stop</Button><Button kind="primary" disabled>Continue</Button></Foot>
      </>
    );
  }
  const line = (t) => { const [Icon, sub] = ABOUT[t.id]; const f = failed.find((x) => x.id === t.id); return (
    <Line key={t.id} icon={Icon} title={t.name} sub={f ? `${f.says}.`.replace(/\.\.$/, '.') : `${sub}${t.installed && t.version ? `.${version(t)}` : ''}`}>
      {t.installed ? <Status tone="ok">Installed</Status> : f ? <><Status tone="bad">Not installed</Status><Button size="sm" aria-label={`Try ${t.name} again`} onClick={() => go([t.id])}>Try again</Button></>
        : t.install.terminal ? <Status tone={t.need === 'required' ? 'bad' : 'off'}>Missing</Status>
          : t.need === 'required' ? <Status tone="bad">Missing</Status>
            : <><Status tone="off">{wants(t) ? 'Will be installed' : 'Not chosen'}</Status><Button size="sm" aria-label={`${wants(t) ? 'Leave out' : 'Add'} ${t.name}`} onClick={() => setPicked({ ...picked, [t.id]: !wants(t) })}>{wants(t) ? 'Leave out' : 'Add'}</Button></>}
    </Line>
  ); };
  const title = failed.length ? (failed.length === 1 ? 'One tool did not install' : `${failed.length} tools did not install`) : !missing.length ? 'Everything is installed' : ready ? 'Your computer is ready' : 'Install what is needed';
  const sub = failed.length ? 'Try again, or install it yourself in a terminal.' : !missing.length ? 'Your computer can make videos now.' : ready ? 'You can go on now, or install more first.' : `We checked this computer. ${missing.length} ${missing.length === 1 ? 'thing is' : 'things are'} missing.`;
  const self = [...failed.map((x) => missing.find((t) => t.id === x.id)), ...byHand].filter((t, i, l) => l.indexOf(t) === i);
  const commands = [...new Set(self.filter((t) => !/own folder/.test(t.install.command)).map((t) => t.install.command))];
  return (
    <>
      <Head title={title} sub={sub} />
      {said && <Note tone="bad">{said}</Note>}
      <div className={s.box}>{GROUPS.map(([need, name]) => <React.Fragment key={need}><h3>{name}</h3><ul>{d.tools.filter((t) => t.need === need).map(line)}</ul></React.Fragment>)}</div>
      {!!commands.length && <div className={s.box}><h3>{failed.length ? 'Or do it yourself' : `Do this first for ${byHand.map((t) => t.name).join(' and ')}`}</h3><div className={s.self}><p>Open a terminal in the Agent Studio folder, paste this and press Return. Then press Check again.</p>{commands.map((c) => <Command key={c} text={c} />)}</div></div>}
      <Band title={`${d.memoryGb} GB memory found`}>{d.concurrency === 1 ? 'One agent will work at a time' : `Up to ${d.concurrency} agents will work at the same time`}, so your computer stays fast. You can change this in Settings.</Band>
      <Foot at={at} of={of} note={ready ? '' : chosen.length ? '' : `Install ${block} to go on`}>
        <Button onClick={again} busy={busy === 'again'}>Check again</Button>
        {ready && !!chosen.length && !failed.length && <Button onClick={() => setAsk(true)}>Install {count(chosen.length)}</Button>}
        {!ready && !!chosen.length ? <Button kind="primary" busy={busy === 'install'} onClick={() => setAsk(true)}>Install {count(chosen.length)}</Button> : on}
      </Foot>
      {ask && (
        <Dialog width={640} title={`Install ${chosen.length === 1 ? 'this tool' : `these ${chosen.length} tools`}?`} sub="They come from their official sources. The Studio runs exactly these commands and nothing else." onClose={() => setAsk(false)}
          footer={<><Button onClick={() => setAsk(false)}>Cancel</Button><Button kind="primary" onClick={() => go(chosen.map((t) => t.id))}>Install</Button></>}>
          <ul className={s.commands}>{chosen.map((t) => <li key={t.id}><b>{t.name}</b><code>{t.install.command}</code></li>)}</ul>
        </Dialog>
      )}
    </>
  );
}
