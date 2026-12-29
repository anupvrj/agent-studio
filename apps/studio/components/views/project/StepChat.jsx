'use client';
import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { FileText } from 'lucide-react';
import { qs } from '@/lib/api';
import { useRouter } from 'next/navigation';
import { Button, Chat, Checkbox, Confirm, Dialog, Field, ModelPicker, Select, splitRef } from '@/components/kit';
import { markdown, openFile } from '@/components/FileViewer';
import { useProject } from '@/components/ProjectShell';
import { decide, useRequests } from './Answer';
import { StopButton } from './Banners';
import TurnCard, { TYPED, useCard } from './Card';
import ResultCard from './ResultCard';
import { DOING, cap, call, eta, useActivity, useNow, useStepCtx } from './use';
import s from './StepChat.module.css';

// The user typed yes counts only when it says nothing else. One that says more ("yes, but shorter") is asked about.
const YES = /^(?:yes|yep|yeah|ok|okay|ha+n(?: ji)?|ji ha+n|(?:ha+n )?approve (?:karo|kar ?do)|approved?|i approve|approve (?:it|this)|looks (?:good|great|right)|perfect|love it|go ahead|yes,? (?:please|approved?|approve it|looks good|go ahead))[.! ]*$/i;
const NEARLY = /^(?!.*\b(?:nahi+n?|nhi|mat|not|but|lekin|magar)\b)(?:yes|yep|yeah|ok|okay|approved?|i approve|looks? (?:good|great|fine|right)|good|great|perfect|nice|fine|go ahead|love (?:it|this)|sure|ha+n|th?eek|thik|sahi|accha|acha|achha|badh?iya|mast|chalega)\b/i;
const raw = (run, stage, file) => `/api/raw?${qs({ run, stage, path: file })}`;
export const Rich = ({ text }) => <div className={s.rich} dangerouslySetInnerHTML={{ __html: markdown(text || '') }} />;

/** What the Studio said: two short sentences at most, the rest one press away. A list or a short text shows as it is. */
export function Say({ text }) {
  const [open, setOpen] = useState(false); const t = String(text || '').trim();
  const first = t.split(/\n\s*\n/)[0]; const parts = first.split(/(?<=[.!?])\s+(?=[A-Z0-9"'“*])/); let lead = parts.slice(0, 2).join(' '); if (lead.length > 260) lead = parts[0];
  if (lead.length > 260) lead = `${lead.slice(0, 240).replace(/\s+\S*$/, '')}…`;
  if (t.length - lead.length < 60) return <Rich text={t} />;
  return <><Rich text={open ? t : lead} /><button type="button" className={s.moreText} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Show less' : 'Show more'}</button></>;
}

/** Pictures and files the Studio showed in the chat. */
function Shown({ card }) {
  const files = card.files || card.frames || [];
  if (!files.length) return null;
  if (card.type === 'frames') return <div className={s.frames}>{files.map((f) => { const url = raw(card.runId, f.stage || card.stageId, f.file || f); return <button key={url} type="button" onClick={() => openFile({ url, name: f.title || 'Sample frames' })}><img src={url} alt={f.title || 'Sample frames'} loading="lazy" /></button>; })}</div>;
  return <div className={s.shown}>{files.map((f, i) => <button key={`${f.stage || card.stageId}/${f.file}`} type="button" onClick={() => openFile({ url: raw(card.runId, f.stage || card.stageId, f.file), name: f.title || `File ${i + 1}` })}><FileText size={16} strokeWidth={1.75} aria-hidden /><span><b>{f.title || `File ${i + 1}`}</b>{f.hook && <span>{`"${f.hook}"`}</span>}</span></button>)}</div>;
}

/** The model of the step a message goes to. A choice counts for this project only; the box in the dialog also keeps it for new projects. */
function StepModel({ at }) {
  const { data, base, act, busy } = useStepCtx(); const [ask, setAsk] = useState(null); const own = data.steps[at];
  const m = own.model; if (!m) return null;
  if (m.kind === 'tool') return <span className={s.script} title="A small program on this computer does this step.">Works without AI</span>;
  const jobs = own.stages.filter((x) => x.model && x.model.kind !== 'tool'); const job = ask && (jobs.find((x) => x.id === ask.stage) || jobs[0]);
  const save = async () => {
    const r = await act('model', () => call('PUT', `${base}/steps/${at}/model`, { stageId: job.id, modelRef: ask.ref, forNew: ask.forNew }), (x) => `${{ next: `${ask.name} is used the next time this step runs`, rerun: `${ask.name} is used when this step runs again`, start: `This step will use ${ask.name}` }[x.when]}${x.forNew ? ', and in new projects' : ''}`);
    if (r) setAsk(null);
  };
  return (
    <>
      <ModelPicker size="sm" label={`Model for ${own.name} in this project`} value={m.next} onChange={(ref, model) => setAsk({ ref, name: model?.name || splitRef(ref).model, stage: own.main, forNew: false })} />
      {ask && job && (
        <Dialog title={`Use ${ask.name} in this project?`} onClose={() => setAsk(null)} footer={<><Button onClick={() => setAsk(null)}>Cancel</Button><Button kind="primary" busy={busy === 'model'} onClick={save}>Use {ask.name}</Button></>}>
          <div className={s.modelAsk}>
            {jobs.length > 1 && <Field label="Which part"><Select value={job.id} onChange={(stage) => setAsk({ ...ask, stage })} options={jobs.map((x) => ({ value: x.id, label: cap(x.name), hint: x.model.nextName }))} /></Field>}
            <p>{job.status === 'done' ? `${cap(job.name)} is done and stays as it is. ${ask.name} is used when you run it again.` : job.status === 'running' ? `${cap(job.name)} is running and finishes with its present model. ${ask.name} is used the next time.` : `${cap(job.name)} will use ${ask.name}.`} Other projects do not change.</p>
            <Checkbox checked={ask.forNew} onChange={(forNew) => setAsk({ ...ask, forNew })} label="Use this for all new projects" hint="Also saves it in this workflow. Projects you already have stay the same." />
          </div>
        </Dialog>
      )}
    </>
  );
}

/** Words that name a step, for a message that is not about something on the screen. Two different ones name none. */
const NAMES = { script: /\b(script|hook|wording)\b/i, storyboard: /\b(storyboard|scenes?|look)\b/i, audio: /\b(audio|music|voice(?:-?over)?|sounds?|effects?)\b/i, video: /\b(video|captions? size|transitions?|animations?|subtitles?)\b/i, deliver: /\b(covers?|thumbnails?|caption|hashtags?)\b/i };
export function stepIn(text) { const l = Object.keys(NAMES).filter((k) => NAMES[k].test(text)); return l.length === 1 ? l[0] : null; }
/** A question to the Studio, which changes nothing: "Why is it so short?". "Can you make it shorter?" is a change. */
export const isQuestion = (text) => /\?\s*$/.test(text) && /^\s*(what|why|how|when|where|who|which|is|are|was|were|did|does|do)\b/i.test(text) && !/^\s*(how about|what about|what if|why not|why don.?t)\b/i.test(text);

/** Words for a stopped step, typed instead of pressed. */
const GO = /^(?:please |pls |plz )?(?:continue|go on|resume|carry on|keep going|try again|retry|(?:continue|resume|retry|chalu|shuru|start) (?:karo|kar ?do)|a+ge? bad?h(?:o|a+o)|(?:phir se|dobara) try karo)(?: please| pls| plz)?[.! ]*$/i;
/** Words that pause, whatever is on the card. */
const HOLD = /^(?:please |pls |plz )?(?:(?:stop|pause|halt)(?: (?:it|now|this|everything|all|the agents?|the work|the project|kar ?do|karo))?|wait|ruko|ruk ja+o?|roko|rok do|(?:kaam |sab )?band kar ?(?:o|do)|bas karo|abhi ruko|thoda ruko)(?: please| pls| plz)?[.! ]*$/i;
/** What a change is about, in the middle of a sentence. */
const THING = { deliver: 'cover and caption' };
/** The last thing an agent said is shown only when it is plain words: no file or folder names. */
const plain = (t) => (/\w\.\w{2,4}\b|\w[_/]\w/.test(t || '') ? null : t);
const at = (x) => Date.parse(x || 0) || 0;
/** The one conversation of the project: what was said, a card for each result, what the agents do now, the one thing that waits, and the box to write in. `view` is the step open on the right. */
export default function StepChat({ placeholder, send, context, card: extra, view, prefer }) {
  const { data, run, base, busy, change, act, toast, reload } = useStepCtx(); const { chat, href } = useProject(); const show = useSearchParams().get('show'); const router = useRouter(); const [plan, setPlan] = useState(null); const [reading, setReading] = useState(false);
  const later = view !== 'deliver' && data.canSave ? { key: 'save-open', kind: 'open', step: 'deliver', stepName: 'Deliver', title: 'Save the reel and create the drafts?', text: 'Nothing is posted for you.' } : null;
  const [part, setPart] = useState(''); const [loose, setLoose] = useState(null); const [mine, setMine] = useState(null); const [focus, setFocus] = useState(0); const card = useCard(extra || later, prefer); const { item } = card;
  const running = data.running || []; const t = useNow(running.length > 0); const said = useActivity(run?.id, running.length > 0);
  // What is typed goes to the item on the card, unless something on the page was chosen, or its name was taken off the message.
  // With a warning on the card, a typed change goes to what waits in that step behind it.
  const behind = item?.kind === 'lesson' ? card.list.find((x) => x.kind === 'approval' && x.step === item.step) : item;
  const typed = behind && TYPED.includes(behind.kind) && !context && loose !== behind.key ? behind : null; const gate = typed?.kind === 'approval' ? typed : null; const targets = gate?.targets || [];
  const waits = typed?.kind === 'wait' ? run?.stages.find((x) => x.id === typed.stageId && x.waiting) : null; const requests = useRequests(waits?.waiting);
  const intake = !run; const goesTo = targets.some((x) => x.id === part) ? part : targets[0]?.id;
  const stuck = item && ['continue', 'stopped', 'retry'].includes(item.kind) ? item.step : null; 
  // When all is done and nothing waits, a change without a named step is about the video.
  const now = run && !data.waits?.length && !running.length && data.steps.video?.main && data.steps[data.now]?.stages.every((x) => x.status === 'done') ? 'video' : data.now; const step = typed?.step || view || stuck || now; const [turn, setTurn] = useState({ at: null, n: 0 });
  useEffect(() => { const to = view || prefer; if (to) setTurn((x) => ({ at: `result-${to}`, n: x.n + 1 })); }, [view, prefer]);

  const full = new Map((chat?.messages || []).map((m) => [m.id, m])); const open = (data.waits || []).flatMap((x) => x.question?.questions.map((q) => q.text) || []);
  const talk = data.thread.filter((m) => m.from === 'you' || !open.some((q) => m.text?.includes(q))).map((m) => {
    const files = m.attachments?.length ? m.attachments : undefined; const c = full.get(m.id)?.card; const own = { id: m.id, t: at(m.t) };
    if (m.from === 'you') return { ...own, role: 'user', body: m.text.length > 700 ? <Say text={m.text} /> : undefined, text: m.text, files };
    return { ...own, role: 'agent', name: 'Studio', error: m.error, files, body: <><Say text={m.text} />{c && ['files', 'frames'].includes(c.type) && !c.resolved && <Shown card={c} />}</> };
  });
  const isOpen = (r) => view === r.step && (r.key === r.step || show === r.key);
  const messages = [...talk, ...data.results.filter((r) => run || r.key !== 'brief').map((r) => ({ id: `result-${r.key}`, role: 'result', t: at(r.at), anchor: `result-${r.step}`, body: <ResultCard r={r} open={isOpen(r)} /> }))].sort((a, b) => a.t - b.t);
  if (data.thread.at(-1)?.error && chat && !chat.thinking) messages.push({ id: 'again', role: 'result', body: <Button size="sm" onClick={() => act('reply', () => call('POST', `/api/chats/${chat.id}/retry`, {}))}>Try again</Button> });
  const used = data.steps[data.now]?.model; if (used?.backupUsed) messages.push({ id: 'backup', role: 'work', done: true, title: `Used the backup, ${used.usedName || 'another model'}`, more: used.backupWhy || `${used.askedName || 'The first choice'} was not available.` });
  for (const r of running) { const e = eta(r, t); messages.push({ id: `run-${r.stageId}`, role: 'work', title: DOING[r.stageId] || `Working on ${r.name}`, sub: / min left$/.test(e.short) ? `About ${e.short}` : e.short, more: <>{e.percent != null && <i className={s.meter}><i style={{ width: `${e.percent}%` }} /></i>}<span>{e.text}</span>{plain(said[r.stageId]) && <span className={s.said}>{said[r.stageId]}</span>}{r.agent?.name && <span className={s.said}>{r.agent.name}</span>}</> }); }
  if (data.queued) messages.push({ id: 'queued', role: 'work', title: `Next: ${data.queued.name}`, sub: 'Starts soon' });
  if (running.length || data.queued) messages.push({ id: 'stop', role: 'result', body: <div className={s.stop}><StopButton size="sm" /></div> });

  const upload = async (files) => {
    const out = [];
    for (const f of files) {
      const res = await fetch(`/api/chats/${encodeURIComponent(chat.id)}/upload?${qs({ name: f.name })}`, { method: 'POST', body: f }); const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || `${f.name} could not be added.`); out.push(d);
    }
    return out;
  };
  /** The Studio reads what was typed and does it. Resolves to null when it could not read it: then the rules below decide. */
  const understood = async (text, files) => {
    setReading(true); let r;
    try { r = await call('POST', `${base}/say`, { text, attachments: files.length ? await upload(files) : [], on: view || step, stageId: typed?.stageId }); } finally { setReading(false); }
    if (r.went === 'rules') return null;
    if (r.went === 'approve') { const w = (data.waits || []).find((x) => x.stageId === r.stageId && x.kind === 'approval'); if (!w) { await reload(); throw new Error('That changed just now. Look at the card.'); } card.show(w.key); card.setDoubt({ key: w.key, text, send: () => { card.setDoubt((d) => d && { ...d, busy: true }); return onSend({ text, files, sure: true }).then(() => card.setDoubt(null), (e) => { card.setDoubt((d) => d && { ...d, busy: false }); toast(e.message, 'error'); }); } }); return r; }
    await reload(); if (r.open) router.push(href(r.open), { scroll: false });
    if (r.went === 'confirm') { const ok = await new Promise((done) => setPlan({ ...r, done })); setPlan(null); if (!ok && !r.did) throw new Error('Nothing changed. Your words are still in the box.'); }
    return r;
  };
  const sayYes = async () => { const r = await act('say', () => call('POST', `${base}/say/yes`, { token: plan.token })); plan.done(!!r); };
  const onSend = async ({ text, files, sure }) => {
    if (item?.kind === 'lesson' && !context && !files.length && (YES.test(text) || NEARLY.test(text) || GO.test(text))) throw new Error('Use the buttons on the card for that.'); // "yes" could mean the repair or the approval
    if (run && !files.length && HOLD.test(text) && !(context && send)) { if (await understood(text, files)) return undefined; }
    const asks = !!chat && !!run && !files.length && isQuestion(text); let aim = asks ? null : typed; let to1 = goesTo;
    // Another step named while an approval waits: a part of what waits, or a finished step, which is asked about. Not after "Ask for a change", or with the waiting step open.
    const named = aim?.kind === 'approval' ? stepIn(text) : null; const fixed = sure || mine === aim?.key || view === aim?.step;
    if (named && named !== aim.step) { const own = data.steps[named]; const t1 = targets.find((x) => own.stages.some((y) => y.id === x.id)); if (t1) to1 = part || t1.id; else if (!fixed && own.stages.find((x) => x.id === own.main)?.status === 'done') aim = null; }
    const other = !!typed && !asks && !aim;
    if (run && !files.length && GO.test(text) && !(item && ['continue', 'stopped'].includes(item.kind)) && !(context && send)) { if (await understood(text, files)) return undefined; }
    // A bare "yes" or "continue" is for the card. It never starts work by itself.
    if (run && !asks && !aim && !context && !files.length && (GO.test(text) || YES.test(text))) {
      if (item && ['continue', 'stopped'].includes(item.kind)) { if (await card.again(item) === null) throw new Error('It did not start. Try the button on the card.'); return undefined; }
      if (item?.kind === 'save' && !item.busy && YES.test(text)) { await item.go(); return undefined; }
      throw new Error(item && !['note', 'retry'].includes(item.kind) ? 'Use the card over the box for that.' : 'Nothing waits for a yes right now. Say what should change.');
    }
    if (!asks && send && !aim && !intake) { if (files.length) throw new Error(`A comment has no files. Take "${context?.label || 'the comment'}" off the message, then attach them.`); return send(text); }
    // "yes" or "no" typed here answers the one request that is open, the same as its buttons.
    const yes = /^(yes|yes,? please|ok|okay|sure|allow(?: it)?)[.! ]*$/i.test(text) ? true : /^(no|don.?t|do not|don.?t allow)[.! ]*$/i.test(text) ? false : null;
    if (!asks && yes !== null && !files.length && waits?.waiting.kind === 'approval') {
      if (!requests.open.length) throw new Error('The buttons on the card did not load yet. Try again in a moment.');
      if (requests.open.length !== 1) throw new Error('More than one thing waits. Use the buttons, so it is clear which one you mean.');
      await decide(requests.open[0], yes); toast(yes ? 'Yes, sent. The step goes on.' : 'No, sent. The step goes on without it.'); await requests.reload(); await reload(); return undefined;
    }
    if (aim?.kind === 'approval' && !sure) {
      if (YES.test(text) && !files.length) { if (await card.ok(aim) === null) throw new Error('Not approved. Look at it again.'); return undefined; }
      if (/^no[.! ]*$/i.test(text) && !files.length) throw new Error('Say what should change, then it is made again.');
      if (NEARLY.test(text)) { card.setDoubt({ key: aim.key, text, send: () => { card.setDoubt((d) => d && { ...d, busy: true }); return onSend({ text, files, sure: true }).then(() => card.setDoubt(null), (e) => { card.setDoubt((d) => d && { ...d, busy: false }); toast(e.message, 'error'); }); } }); return undefined; }
    }
    // Everything else is read in plain language. Not a comment on the page, and not after "Ask for a change": there it is clear already.
    if (run && text && !context && !sure && mine !== typed?.key) { if (await understood(text, files)) return undefined; }
    // It could not be read (no AI, no internet). Where it goes: the item on the card, else the step it names, else the one on the right, else the one that works or comes next.
    const to = aim?.step || (intake || asks ? null : other && named ? named : view || stepIn(text) || stuck) || now; const own = data.steps[to]; const thing = THING[to] || own.name.toLowerCase();
    if (!aim && !asks && !intake && (data.waits || []).some((x) => x.step === to && ['question', 'wait'].includes(x.kind))) throw new Error('A question of this step waits too. Go to it with the arrows on the card, then answer.');
    const go = async () => {
      const attachments = files.length ? await upload(files) : [];
      const r = await call('POST', `${base}/steps/${to}/message`, { text: asks && context ? `${context.label}: ${text}` : text, attachments, mode: asks ? 'ask' : 'change', on: to, ...(aim?.stageId ? { answerFor: aim.stageId } : {}), ...(aim?.kind === 'approval' ? { target: to1 } : {}) });
      const words = { changes: `Sent. Your change to the ${thing} is being made.`, note: `Kept for the ${thing}. It is used when that step starts.`, step: `Sent. Your change to the ${thing} is being made.`, answer: 'Answer sent' }[r.went];
      if (words) toast(words); await reload(); return r;
    };
    const main = own.stages.find((x) => x.id === own.main); const waiting = (data.waits || []).some((x) => x.kind === 'approval' && x.step === to);
    // A finished step that nobody waits for: a change here makes it run again, and maybe the steps after it. The step is named, once.
    if (!asks && !intake && !aim && (text || !files.length) && !waiting && ['done', 'failed', 'cancelled', 'running'].includes(main?.status)) {
      const ok = await change({ title: `Change the ${thing}?`, sub: `"${text.length > 160 ? `${text.slice(0, 160)}…` : text}"`, impact: { action: 'stage', stage: main.id }, always: true, confirmLabel: `Change the ${thing}`, send: go });
      if (!ok) throw new Error(other && named ? `Not sent. If it is about the ${THING[typed.step] || typed.stepName.toLowerCase()}, press Ask for a change first.` : 'Not sent. Your words are still in the box.');
      return undefined;
    }
    return go();
  };
  const thinking = reading ? 'Reading your message' : chat?.thinking ? (chat.state === 'intake' ? 'Reading your message and files' : 'Reading your message') : false;
  const q = typed?.question?.questions;
  const words = context ? (/^Scene /.test(context.label) ? `Comment on ${context.label.toLowerCase()}` : placeholder || 'Describe a change') : q ? (q.length > 1 ? 'Or answer all in your own words' : q[0].options?.length ? 'Or type your own answer' : 'Type your answer') : gate ? 'Or say what to change' : intake && !data.thread.length ? 'Describe the video, or paste a link' : waits?.waiting.kind === 'approval' ? 'Or type yes or no' : (view && view !== 'brief' ? 'Describe a change' : 'Reply, or add a link or file');
  return (
    <>
    <Chat draftKey={data.id} agent={{ name: 'the Studio' }} messages={messages} show={turn} thinking={thinking} onSend={onSend} placeholder={words} attach={!!chat} focus={focus} context={context || (typed && view && typed.step !== view ? { label: typed.stepName, onClear: () => setLoose(typed.key) } : undefined)}
      above={item ? <TurnCard card={card} onChange={() => { context?.onClear?.(); setLoose(null); setMine(item.key); setFocus((n) => n + 1); }} /> : null}
      tools={run ? <><StepModel at={step} />{targets.length > 1 && <Select size="sm" label="Which part should change" value={goesTo} onChange={setPart} options={targets.map((x) => ({ value: x.id, label: `Change the ${x.label}`, short: cap(x.label) }))} />}</> : undefined}
      empty={intake ? 'Say what the video is about.' : null} />
    {plan && <Confirm title={plan.title} text={<>{plan.items.map((x) => <span key={x.what} className={s.planned}><b>{x.what}</b>{x.note && <span>{x.note}</span>}</span>)}</>} confirmLabel={plan.label} busy={busy === 'say'} onConfirm={sayYes} onClose={() => plan.done(false)} />}
    </>
  );
}
