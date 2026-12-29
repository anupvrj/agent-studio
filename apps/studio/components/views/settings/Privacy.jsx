'use client';
import React, { useState } from 'react';
import { Button, Card, Row, Skeleton, useApi, useToast } from '@/components/kit';
import { useMeta, useStudio } from '@/components/Shell';
import { andList } from '@/lib/studio';
import { api } from '@/lib/api';
import s from './Settings.module.css';

const WHERE = [
  ['Projects', 'projects/<project>/', 'One folder for each project, with a folder for each step.'], ['Agents', '.claude/agents/<name>.md', 'You can also use them in Claude Code itself.'],
  ['Skills', 'library/skills/{core,learned,vendor}', 'The ones that are on are linked into .claude/skills.'], ['Rules', 'rules/<pack>/<rule>.md', 'Short rules agents must follow.'],
  ['Workflows', 'pipelines/<name>.yaml', 'The steps, their order and their checkpoints.'], ['Automations', '.studio/schedules.json', 'What starts by itself.'],
  ['Keys', '.studio/vault/', 'Encrypted, so the files show nothing readable.'], ['Trash', '.studio/trash/', 'What you remove goes here first.'],
];

export default function Privacy() {
  const meta = useMeta(); const { connections } = useStudio(); const apps = useApi('/api/apps'); const toast = useToast(); const [busy, setBusy] = useState(false);
  const ai = connections.list?.filter((c) => c.status === 'ready').map((c) => c.name); const on = apps.data?.filter((a) => a.connected).map((a) => a.name);
  const open = async () => { setBusy(true); try { await api.post('/api/settings/open-folder'); } catch (e) { toast(e.message, 'error'); } setBusy(false); };
  return (
    <>
      <Card band title="Keys and sign-ins" className={s.group}>
        <Row title="AI accounts" sub={!ai ? 'Checking' : ai.length ? `Connected: ${andList(ai)}` : 'None is connected'}><Button href="/ai-models" aria-label="Review AI accounts">Review</Button></Row>
        <Row title="Apps" sub={!on ? (apps.error ? 'Could not check your apps' : 'Checking') : on.length ? `Connected: ${andList(on)}` : 'None is connected'}><Button href="/apps" aria-label="Review apps">Review</Button></Row>
        <p className={s.foot}>Keys and app sign-ins are encrypted on this computer and never shown again. The sign-ins of your Claude and ChatGPT plans are kept by Claude Code and Codex themselves, not by the Studio.</p>
      </Card>
      <Card band title="Project files" className={s.group}>
        <Row title="Your folder" sub="Stays on this computer unless you save it to an app"><Button busy={busy} disabled={!meta?.root} onClick={open}>Open folder</Button></Row>
        <div className={s.inside}>{meta?.root ? <code className={s.path}>{meta.root}</code> : <Skeleton height={40} />}</div>
        <dl className={s.where}>{WHERE.map(([k, p, h]) => <div key={k}><dt>{k}</dt><dd><code>{p}</code><p>{h}</p></dd></div>)}</dl>
      </Card>
      <Card band title="What leaves this computer" className={s.group}>
        <Row title="AI models" sub="What an agent reads and writes goes to the AI it runs on" />
        <Row title="Apps" sub="Only within your permissions" />
        <Row title="The Studio itself" sub="Only this computer can open the Studio" />
      </Card>
    </>
  );
}
