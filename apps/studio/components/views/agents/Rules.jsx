'use client';
import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { Plus, Upload } from 'lucide-react';
import { Button, Card, Checkbox, Confirm, Dialog, Drawer, Empty, ErrorState, Field, Input, Note, PageHead, Search, Skeleton, Status, Textarea, refreshApi, useApi, useToast } from '@/components/kit';
import { api, filesToPayload, qs } from '@/lib/api';
import { count } from '@/lib/ago';
import { agentTitle } from '@/lib/agents';
import { usersOfRule } from './data';
import s from './Agents.module.css';

const excerpt = (r) => r.body.replace(/^#+.*\n+/, '').replace(/[*`#]/g, '').replace(/\s+/g, ' ').trim();
const upper = (t) => t[0].toUpperCase() + t.slice(1);

export default function Rules({ tabs }) {
  const { data, error, reload } = useApi('/api/rules'); const agents = useApi('/api/agents').data; const flows = useApi('/api/pipelines').data;
  const [q, setQ] = useState(''); const [open, setOpen] = useState(''); const [form, setForm] = useState(null); const [upload, setUpload] = useState(false);
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = (data || []).filter((r) => words.every((w) => `${r.title} ${r.body} ${r.pack}`.toLowerCase().includes(w)));
  const packs = [...new Set((data || []).map((r) => r.pack))]; const current = data?.find((r) => r.id === open);
  const blank = () => setForm({ pack: packs[0] || 'global', name: '', title: '', body: '', checked: false });
  const users = (r) => { const u = usersOfRule(r, agents, flows); return [u.flows.length && count(u.flows.length, 'workflow'), u.agents.length && count(u.agents.length, 'agent')].filter(Boolean).join(', ') || 'Not used yet'; };
  return (
    <>
      <PageHead title="Rules" actions={<><Button icon={Upload} onClick={() => setUpload(true)}>Upload</Button><Button kind="primary" icon={Plus} onClick={blank}>New rule</Button></>} />
      {tabs}
      <div className={s.top}>
        {!data ? (error ? <ErrorState error={error} onRetry={reload} title="Could not load your rules" /> : <Skeleton rows={6} height={60} />)
          : !data.length ? <Empty title="No rules yet" text="A rule is something every agent must follow, for example: never post without my approval." action={<Button kind="primary" icon={Plus} onClick={blank}>New rule</Button>} /> : (
            <>
              <div className={s.bar}><Search value={q} onChange={setQ} placeholder="Search rules" className={s.search} /></div>
              {!list.length && <Empty title="No rule matches" text="Try another word." action={<Button onClick={() => setQ('')}>Show all rules</Button>} />}
              {packs.filter((p) => list.some((r) => r.pack === p)).map((p) => (
                <Card key={p} band title={upper(p)} actions={<span className={s.used}>{count(list.filter((r) => r.pack === p).length, 'rule')}</span>}>
                  <ul>{list.filter((r) => r.pack === p).map((r) => <li key={r.id}><button type="button" className={s.rule} onClick={() => setOpen(r.id)}><span className={s.agentWords}><b>{r.title}</b><small>{excerpt(r)}</small></span>{r.checked && <Status tone="ok">Checked</Status>}<span className={`${s.used} ${s.nowrap}`}>{users(r)}</span></button></li>)}</ul>
                </Card>
              ))}
            </>
          )}
      </div>
      {current && !form && <Rule r={current} agents={agents} flows={flows} onEdit={() => setForm({ ...current })} onClose={() => setOpen('')} />}
      {form && <RuleForm first={form} packs={packs} onClose={() => setForm(null)} onSaved={(r) => { setForm(null); reload(); setOpen(r.id); }} />}
      {upload && <UploadRules packs={packs} onClose={() => setUpload(false)} />}
    </>
  );
}

function Rule({ r, agents, flows, onEdit, onClose }) {
  const toast = useToast(); const [ask, setAsk] = useState(false); const [busy, setBusy] = useState(false); const u = usersOfRule(r, agents, flows);
  const remove = async () => { setBusy(true); try { await api.del(`/api/rules?${qs({ id: r.id })}`); refreshApi('/api/rules'); toast('Rule removed. It is in .studio/trash.'); onClose(); } catch (e) { toast(e.message, 'error'); setBusy(false); } };
  return (
    <Drawer title={r.title} sub={`In the pack “${r.pack}”${r.checked ? '. A check step looks at it by itself' : ''}`} onClose={onClose} footerStart={<Button kind="danger" onClick={() => setAsk(true)}>Remove</Button>} footer={<Button kind="primary" onClick={onEdit}>Edit</Button>}>
      <div className={s.packs}>
        <p className={s.ruleBody}>{r.body.replace(/^#+ .*\n+/, '')}</p>
        <section><h3 className={s.h3}>Used by</h3>
          {u.agents.length + u.flows.length ? <div className={s.links}>{u.flows.map((f) => <Link key={f.id} className={s.chipLink} href={`/workflows/${f.id}`}>{f.name}</Link>)}{u.agents.map((a) => <Link key={a.name} className={s.chipLink} href={`/agents/${a.name}`}>{agentTitle(a.name)}</Link>)}</div> : <p className={s.quiet}>Nothing uses it yet. Choose it in an agent, or for a whole workflow.</p>}
        </section>
        <p className={s.quiet}>Saved in rules/{r.pack}/{r.name}.md</p>
      </div>
      {ask && <Confirm danger busy={busy} title="Remove this rule?" text="It moves to .studio/trash. Agents keep the words already in their file until you save them again." confirmLabel="Remove rule" onConfirm={remove} onClose={() => setAsk(false)} />}
    </Drawer>
  );
}

function RuleForm({ first, packs, onClose, onSaved }) {
  const toast = useToast(); const [f, setF] = useState(first); const [busy, setBusy] = useState(false); const [bad, setBad] = useState(''); const old = !!first.id;
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const save = async () => { setBusy(true); setBad(''); try { const r = await api.post('/api/rules', f); toast('Rule saved.'); onSaved(r); } catch (e) { setBad(e.message); setBusy(false); } };
  return (
    <Dialog title={old ? 'Edit rule' : 'New rule'} width={640} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" busy={busy} disabled={!f.title.trim() || !f.body.trim() || !f.pack.trim()} onClick={save}>Save rule</Button></>}>
      <div className={s.stack}>
        <Field label="Title"><Input value={f.title} onChange={set('title')} placeholder="Never post without my approval" data-autofocus /></Field>
        <Field label="Rule" hint="Say it plainly. One rule at a time works best."><Textarea value={f.body} onChange={set('body')} rows={6} grow maxHeight={360} placeholder="All words on the screen are in proper English, also when the voice speaks Hinglish." /></Field>
        {!old && <div className={s.columnsEven}><Pack value={f.pack} onChange={set('pack')} packs={packs} /><Field label="File name" hint="Empty takes the title."><Input value={f.name} onChange={set('name')} placeholder="From the title" spellCheck={false} /></Field></div>}
        <Checkbox checked={f.checked} onChange={set('checked')} label="A check step looks at this rule by itself" />
        {bad && <Note tone="bad" title="Not saved">{bad}</Note>}
      </div>
    </Dialog>
  );
}
function Pack({ value, onChange, packs }) {
  return <div><Field label="Pack" hint="Rules in one pack can be chosen together."><Input value={value} onChange={onChange} placeholder="global" spellCheck={false} list="rule-packs" /></Field><datalist id="rule-packs">{packs.map((p) => <option key={p} value={p} />)}</datalist></div>;
}

function UploadRules({ packs, onClose }) {
  const toast = useToast(); const [pack, setPack] = useState(packs[0] || 'global'); const [busy, setBusy] = useState(false); const [bad, setBad] = useState(''); const pick = useRef(null);
  const send = async (l) => { if (!l.length) return; setBusy(true); setBad(''); try { await api.post('/api/rules/upload', { pack, files: await filesToPayload(l) }); refreshApi('/api/rules'); toast(`${count(l.length, 'rule')} uploaded.`); onClose(); } catch (e) { setBad(e.message); setBusy(false); } };
  return (
    <Dialog title="Upload rules" sub="Each .md or .txt file becomes one rule." onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" busy={busy} disabled={!pack.trim()} onClick={() => pick.current.click()}>Choose files</Button></>}>
      <div className={s.stack}><Pack value={pack} onChange={setPack} packs={packs} />{bad && <Note tone="bad" title="Not uploaded">{bad}</Note>}</div>
      <input ref={pick} type="file" multiple hidden accept=".md,.markdown,.txt" onChange={(e) => { send([...e.target.files]); e.target.value = ''; }} />
    </Dialog>
  );
}
