'use client';
import React, { useState } from 'react';
import { Bot, Copy, Download, Pencil, Plus, Search as SearchIcon, Trash2, X } from 'lucide-react';
import {
  AppLogo, Button, Card, Chat, Checkbox, Chips, Confirm, Dialog, Drawer, Empty, ErrorState, Field, IconButton, Input, Menu, ModelPicker, ModelTag, Note, Page, PageHead,
  ProgressSegments, Radio, Row, Search, Select, Skeleton, Status, Steps, Switch, Table, Tabs, Textarea, Tile, VersionMenu, useToast,
} from '@/components/kit';
import s from './KitPage.module.css';

// Made-up examples, only to show the parts.
const MODELS = [
  { connection: { id: 'claude-plan', name: 'Claude', letter: 'C', status: 'ready' }, models: [
    { ref: 'claude-plan/big', id: 'big', name: 'Example Large', hint: 'Best quality', pays: 'plan' }, { ref: 'claude-plan/small', id: 'small', name: 'Example Small', hint: 'Fast and light', pays: 'plan' }] },
  { connection: { id: 'codex-plan', name: 'Codex', letter: 'X', status: 'expired' }, models: [
    { ref: 'codex-plan/a', id: 'a', name: 'Example A', hint: 'Good for research', pays: 'plan' }, { ref: 'codex-plan/b', id: 'b', name: 'Example B', pays: 'plan', blocked: 'Can’t search the web' }] },
  { connection: { id: 'openrouter-key', name: 'OpenRouter', letter: 'O', status: 'ready' }, models: [
    { ref: 'openrouter-key/maker/big', id: 'maker/big', name: 'Example Large', hint: 'The same model, paid by use', pays: 'paid' }, { ref: 'openrouter-key/maker/text', id: 'maker/text', name: 'Example Text', pays: 'paid', textOnly: true }] },
  { connection: { id: 'openai-key', name: 'OpenAI API key', letter: 'A', status: 'off' }, models: [{ ref: 'openai-key/a', id: 'a', name: 'Example A', pays: 'paid' }] },
];
const LOGOS = ['gmail', 'drive', 'calendar', 'sheets', 'youtube', 'google', 'canva', 'figma', 'elevenlabs', 'instagram', 'slack', 'notion', 'heygen', 'higgsfield', 'hyperframes'];
const COLOURS = ['ink', 'text', 'text-2', 'text-3', 'blue', 'blue-soft', 'amber', 'amber-soft', 'amber-ink', 'green', 'green-soft', 'red', 'red-soft', 'side', 'band', 'line', 'line-soft', 'line-strong'];
const STEPS = [{ id: 'brief', label: 'Brief', state: 'done', note: 'Approved' }, { id: 'script', label: 'Script', state: 'turn' }, { id: 'storyboard', label: 'Storyboard', state: 'work' }, { id: 'audio', label: 'Audio', state: 'bad' }, { id: 'video', label: 'Video', state: 'todo' }, { id: 'deliver', label: 'Deliver', state: 'todo' }];

const Part = ({ name, children }) => <section className={s.part}><h2>{name}</h2><div className={s.demo}>{children}</div></section>;
const Line = ({ children }) => <div className={s.line}>{children}</div>;

export default function KitPage() {
  const toast = useToast();
  const [v, setV] = useState({ text: 'Weekly hiring tips', q: 'demo', sel: 30, tab: 'all', chips: ['doc'], chip: 'all', sw: true, cb: true, radio: 'ask', model: 'codex-plan/a', backup: 'none', step: 'script', ver: 3 });
  const set = (k) => (x) => setV((o) => ({ ...o, [k]: x }));
  const [open, setOpen] = useState('');
  const [files, setFiles] = useState(['notes.pdf', 'a very long file name that has to be cut somewhere.mov']);
  const [chat, setChat] = useState([
    { id: 1, role: 'agent', text: 'The draft is ready. Line 2 is a little long.' }, { id: 2, role: 'user', text: 'Make line 2 shorter', files: ['notes.pdf'] }, { id: 3, role: 'work', title: 'Rewriting line 2', sub: 'About 20 seconds' }, { id: 4, role: 'agent', text: 'That did not work. Try again.', error: true }]);
  const close = () => setOpen('');
  const options = [{ value: 15, label: '15 seconds' }, { value: 30, label: '30 seconds', hint: 'Usual' }, { value: 60, label: '60 seconds' }, { value: 90, label: '90 seconds', disabled: true, hint: 'Too long for this format' }];
  return (
    <Page>
      <PageHead title="Kit" sub="Every shared part, in every state. The names and numbers are examples." actions={<><Button icon={Download}>Second</Button><Button kind="primary" icon={Plus}>Main action</Button></>} />

      <Part name="Colours"><div className={s.colours}>{COLOURS.map((c) => <div key={c}><i style={{ background: `var(--${c})` }} />{c}</div>)}</div></Part>
      <Part name="Button, IconButton">
        {['md', 'sm'].map((size) => <Line key={size}>{['primary', 'default', 'ghost', 'danger'].map((k) => <Button key={k} kind={k} size={size} icon={k === 'danger' ? Trash2 : undefined}>{k}</Button>)}<Button size={size} disabled>Disabled</Button><Button size={size} kind="primary" busy>Saving</Button><Button size={size} href="/kit">Link</Button><IconButton size={size} icon={Pencil} label="Edit" /><IconButton size={size} icon={X} label="Not now" disabled /></Line>)}
      </Part>
      <Part name="Status"><Line><Status tone="ok">Ready</Status><Status tone="work">Working</Status><Status tone="turn">Your turn</Status><Status tone="off">Not connected</Status><Status tone="bad">Failed</Status></Line>
        <Line><Status pill tone="ok">Done</Status><Status pill tone="work">Working</Status><Status pill tone="turn">Your approval</Status><Status pill tone="off">Draft</Status><Status pill tone="bad">Failed</Status></Line></Part>
      <Part name="Tile, AppLogo, ModelTag"><Line><Tile letter="C" size="sm" /><Tile letter="X" /><Tile icon={SearchIcon} /><Tile icon={Bot} size="lg" /></Line><Line>{LOGOS.map((l) => <span key={l} className={s.logo}><AppLogo id={l} />{l}</span>)}</Line>
        <Line><ModelTag name="Example Large" connection="claude-plan" /><ModelTag name="Example Large" connection="openrouter-key" strong /><ModelTag connection="codex-plan" /></Line></Part>
      <Part name="ModelPicker"><div className={s.cols}>
        <Field label="Runs on"><ModelPicker value={v.model} onChange={set('model')} options={MODELS} onConnect={(c) => toast(`Would connect ${c}`)} /></Field>
        <Field label="Backup" hint="Used when the first one can’t work."><ModelPicker value={v.backup} onChange={set('backup')} options={MODELS} allowNone /></Field>
        <Field label="From this Studio" hint="Loads /api/model-options."><ModelPicker value="" onChange={(r) => toast(r)} needs={['tools', 'web']} /></Field>
        <Field label="Loading or empty"><ModelPicker value="" options={[]} /></Field>
        <Field label="Off"><ModelPicker value="claude-plan/big" options={MODELS} disabled /></Field>
        <Field label="Small"><ModelPicker size="sm" value={v.model} onChange={set('model')} options={MODELS} /></Field></div></Part>
      <Part name="Field, Input, Textarea, Select, Search"><div className={s.cols}>
        <Field label="Name" hint="Shown in lists"><Input value={v.text} onChange={set('text')} /></Field>
        <Field label="Name" error="Give it a name first."><Input value="" placeholder="For example, Script writer" /></Field>
        <Field label="Off"><Input value="Can’t be changed" disabled /></Field>
        <Field label="Length"><Select wide value={v.sel} onChange={set('sel')} options={options} /></Field>
        <Field label="Notes"><Textarea grow value={v.text} onChange={set('text')} /></Field>
        <div><Search label="Search the kit" value={v.q} onChange={set('q')} /></div></div></Part>
      <Part name="Switch, Checkbox, Radio"><Line><Switch label="Example switch" checked={v.sw} onChange={set('sw')} /><Switch label="Off" checked={false} disabled /><Checkbox checked={v.cb} onChange={set('cb')} label="Ask me first" hint="Before anything is posted" /><Checkbox checked disabled label="Always on" /></Line>
        <Radio label="When it fails" value={v.radio} onChange={set('radio')} options={[{ value: 'ask', label: 'Ask me', hint: 'The project waits' }, { value: 'backup', label: 'Use the backup' }, { value: 'x', label: 'Not here', disabled: true }]} /></Part>
      <Part name="Tabs, Chips"><Tabs label="Example" value={v.tab} onChange={set('tab')} items={[{ value: 'all', label: 'All', count: 24 }, { value: 'turn', label: 'Your turn', count: 2 }, { value: 'done', label: 'Done' }]} />
        <Chips items={['Script', 'Research']} /><Chips items={files} onRemove={(f) => setFiles(files.filter((x) => x !== f))} />
        <Chips label="Look" value={v.chip} onChange={set('chip')} items={[{ value: 'all', label: 'All' }, { value: 'doc', label: 'Documentary' }]} /><Chips label="Looks" value={v.chips} onChange={set('chips')} items={[{ value: 'doc', label: 'Documentary' }, { value: 'clean', label: 'Clean' }]} /></Part>
      <Part name="Table"><Table label="Example projects" onRow={(r) => toast(`Opens ${r.name}`)} rowLabel={(r) => `Open ${r.name}`} columns={[
        { key: 'name', label: 'Project', render: (r) => <><b>{r.name}</b><div className={s.sub}>60 seconds</div></> }, { key: 'p', label: 'Progress', render: (r) => <ProgressSegments items={r.p} label={r.at} /> },
        { key: 'st', label: 'Status', render: (r) => <Status pill tone={r.tone}>{r.st}</Status> }, { key: 'go', label: 'Actions', hideLabel: true, align: 'right', render: () => <Menu items={[{ label: 'Rename', icon: Pencil }, { label: 'Duplicate', icon: Copy }, { label: 'Not now', disabled: true }, '-', { label: 'Delete', icon: Trash2, danger: true, onSelect: () => setOpen('confirm') }]} /> }]}
        rows={[{ id: 1, name: 'Example one', p: ['done', 'done', 'turn', 'todo', 'todo', 'todo'], at: 'Storyboard', st: 'Your approval', tone: 'turn' }, { id: 2, name: 'Example two', p: ['done', 'work', 'todo', 'todo', 'todo', 'todo'], at: 'Script', st: 'Working', tone: 'work' }]} /></Part>
      <Part name="Card, Row, Note"><div className={s.two}><Card band title="Example settings"><Row title="A setting" sub="What it does"><Switch label="A setting" checked={v.sw} onChange={set('sw')} /></Row><Row icon={<AppLogo id="gmail" />} title="Gmail" sub="Read emails"><Status tone="ok">Connected</Status></Row></Card>
        <Card title="Plain card" sub="With a line below" actions={<Button size="sm">Edit</Button>}>Text inside.</Card></div>
        <Note tone="turn" title="Codex needs you to sign in again" action={<Button kind="primary">Sign in</Button>}>One step is using its backup.</Note><Note title="Good to know">A neutral message.</Note><Note tone="ok">It worked.</Note><Note tone="bad" title="It stopped">And why.</Note></Part>
      <Part name="Drawer, Dialog, Confirm, Menu, Toast"><Line><Button onClick={() => setOpen('drawer')}>Drawer</Button><Button onClick={() => setOpen('dialog')}>Dialog</Button><Button onClick={() => setOpen('confirm')}>Confirm</Button><Menu text="Menu" items={[{ label: 'One', onSelect: () => toast('One') }, { label: 'Home', href: '/' }]} /><Button onClick={() => toast('Saved')}>Toast</Button><Button onClick={() => toast('It could not be saved.', 'error')}>Error toast</Button><Button onClick={() => toast('Scene removed', { action: { label: 'Undo', onClick: () => toast('Back again') } })}>Toast with Undo</Button></Line></Part>
      <Part name="Skeleton, Empty, ErrorState"><div className={s.three}><Card><Skeleton lines={3} /><br /><Skeleton rows={2} /></Card><Card><Empty title="No projects yet" text="Describe a video to start one." action={<Button kind="primary">New project</Button>} /></Card><Card><ErrorState error="The engine is not running." onRetry={() => toast('Trying again')} /></Card></div></Part>
      <Part name="Steps, ProgressSegments, VersionMenu"><Steps items={STEPS} value={v.step} onChange={set('step')} /><Line><ProgressSegments items={['done', 'done', 'work', 'bad', 'turn', 'todo']} label="Storyboard" /><VersionMenu value={v.ver} onChange={set('ver')} versions={[{ v: 3, note: 'Shorter ending', at: '2 min ago' }, { v: 2, note: 'New hook' }, { v: 1 }]} /></Line></Part>
      <Part name="Chat"><div className={s.chat}><Chat agent={{ name: 'Example agent', sub: 'Working on this step' }} model={{ value: v.model, onChange: set('model'), options: MODELS }} messages={chat} thinking onSend={async ({ text, files: f }) => setChat((c) => [...c, { id: Math.random(), role: 'user', text, files: f }])} /></div></Part>

      {open === 'drawer' && <Drawer title="Google" sub={<Status tone="ok">Connected</Status>} icon={<AppLogo id="google" size={44} />} onClose={close} footerStart={<Button kind="danger" onClick={() => setOpen('confirm')}>Disconnect</Button>} footer={<Button kind="primary" onClick={close}>Save</Button>}><Field label="Runs on"><ModelPicker value={v.model} onChange={set('model')} options={MODELS} /></Field><br /><Field label="Length"><Select wide value={v.sel} onChange={set('sel')} options={options} /></Field></Drawer>}
      {open === 'dialog' && <Dialog title="Rename" onClose={close} footer={<><Button onClick={close}>Cancel</Button><Button kind="primary" onClick={close}>Save</Button></>}><Field label="Name"><Input data-autofocus value={v.text} onChange={set('text')} /></Field></Dialog>}
      {open === 'confirm' && <Confirm danger title="Delete Example one?" text="Its files go to the Trash." confirmLabel="Delete" onConfirm={() => { close(); toast('Deleted (only an example)'); }} onClose={close} />}
    </Page>
  );
}
