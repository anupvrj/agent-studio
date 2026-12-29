'use client';
import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, FileUp } from 'lucide-react';
import { Button, Checkbox, Empty, Field, Input, Note, PageHead, Status, refreshApi, useToast } from '@/components/kit';
import { api, filesToPayload, qs } from '@/lib/api';
import { count } from '@/lib/ago';
import { FileDrawer } from './FileDrawer';
import { size } from './SkillPage';
import s from './Agents.module.css';

/** /agents?tab=skills&view=import | upload. Files are checked first; nothing is installed until you pick it. */
export default function AddSkill({ view }) {
  const [found, setFound] = useState(null); const [busy, setBusy] = useState(false); const [bad, setBad] = useState('');
  const scan = async (fn) => { setBusy(true); setBad(''); try { setFound(await fn()); } catch (e) { setBad(e.message); } setBusy(false); };
  return (
    <>
      <Link href="/agents?tab=skills" className={s.backLink}><ArrowLeft size={16} aria-hidden />Skills</Link>
      <PageHead title={view === 'import' ? 'Import skills from GitHub' : 'Upload skills'} sub="The files are checked for risky lines first. Nothing is installed until you choose it."
        actions={<Button href={`/agents?tab=skills&view=${view === 'import' ? 'upload' : 'import'}`}>{view === 'import' ? 'Upload files instead' : 'Import from GitHub instead'}</Button>} />
      <div className={s.packs}>
        {!found && (view === 'import' ? <FromGithub busy={busy} bad={bad} onScan={(url) => scan(() => api.post('/api/import/github', { url }, 180000))} /> : <FromFiles busy={busy} bad={bad} onFiles={(l) => l.length && scan(async () => api.post('/api/import/upload', { files: await filesToPayload(l) }, 120000))} />)}
        {found && <Review key={found.id} meta={found} onDone={() => setFound(null)} />}
      </div>
    </>
  );
}

function FromGithub({ busy, bad, onScan }) {
  const [url, setUrl] = useState('');
  const go = () => url.trim() && !busy && onScan(url.trim());
  return (
    <form className={s.stack} style={{ maxWidth: 680 }} onSubmit={(e) => { e.preventDefault(); go(); }}>
      <Field label="Link" hint="A repository, a folder in it, or one SKILL.md file. Also works: owner/repo." error={bad}><Input value={url} onChange={setUrl} placeholder="https://github.com/owner/repo" spellCheck={false} /></Field>
      <div><Button kind="primary" busy={busy} disabled={!url.trim()} onClick={go}>{busy ? 'Getting the files' : 'Get and check'}</Button></div>
    </form>
  );
}

/** The files of a dropped folder, with their place in it. */
async function filesOf(data) {
  const entries = [...(data.items || [])].map((i) => i.webkitGetAsEntry?.()).filter(Boolean);
  if (!entries.some((e) => e.isDirectory)) return [...data.files];
  const out = [];
  const walk = (e, at) => new Promise((res) => {
    if (e.isFile) { e.file((f) => { Object.defineProperty(f, 'webkitRelativePath', { value: at + f.name }); out.push(f); res(); }, res); return; }
    const reader = e.createReader(); const all = [];
    const more = () => reader.readEntries(async (l) => { if (l.length) { all.push(...l); more(); } else { for (const x of all) await walk(x, `${at}${e.name}/`); res(); } }, res);
    more();
  });
  for (const e of entries) await walk(e, '');
  return out;
}
function FromFiles({ busy, bad, onFiles }) {
  const files = useRef(null); const folder = useRef(null); const [over, setOver] = useState(false);
  return (
    <>
      <section className={`${s.drop} ${over ? s.dropOn : ''}`} aria-label="Upload" onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={async (e) => { e.preventDefault(); setOver(false); onFiles(await filesOf(e.dataTransfer)); }}>
        <FileUp size={26} strokeWidth={1.5} aria-hidden />
        <h3>Drop skill files here</h3>
        <p>A folder with a SKILL.md, a .zip, or plain .md files. Each .md file becomes one skill.</p>
        <div className={s.dropButtons}><Button busy={busy} onClick={() => files.current.click()}>{busy ? 'Checking' : 'Choose files or a .zip'}</Button><Button disabled={busy} onClick={() => folder.current.click()}>Choose a folder</Button></div>
        <input ref={files} type="file" multiple hidden accept=".md,.zip,.txt,.json,.py,.sh,.js" onChange={(e) => { onFiles([...e.target.files]); e.target.value = ''; }} />
        <input ref={folder} type="file" hidden webkitdirectory="" directory="" onChange={(e) => { onFiles([...e.target.files]); e.target.value = ''; }} />
      </section>
      {bad && <Note tone="bad" title="Could not read these files">{bad}</Note>}
    </>
  );
}

function Review({ meta, onDone }) {
  const router = useRouter(); const toast = useToast(); const l = meta.candidates;
  const [picks, setPicks] = useState(l.filter((c) => !c.flags.length).map((c) => c.relPath)); const [enable, setEnable] = useState(true);
  const [file, setFile] = useState(null); const [review, setReview] = useState(''); const [busy, setBusy] = useState('');
  const at = (c, p) => `${c.relPath === '.' ? '' : `${c.relPath}/`}${p}`;
  const act = async (what, fn) => { setBusy(what); try { await fn(); } catch (e) { toast(e.message, 'error'); } setBusy(''); };
  const install = () => act('install', async () => {
    const r = await api.post(`/api/import/${meta.id}/install`, { picks, enable }, 120000); const not = r.installed.filter((x) => x.enableError);
    refreshApi('/api/skills'); toast(`${count(r.installed.length, 'skill')} installed.`); if (not.length) toast(`Not turned on: ${not.map((x) => `${x.name}, ${x.enableError}`).join('. ')}`, 'error');
    router.push('/agents?tab=skills');
  });
  return (
    <>
      <div className={s.foundHead}>
        <div><h2>{meta.source === 'github' ? `${meta.owner}/${meta.repo}` : 'Your files'}</h2><p className={s.hint}>{count(l.length, 'skill')} found{meta.subpath ? ` in ${meta.subpath}` : ''}{meta.sha ? `, version ${meta.sha.slice(0, 10)}` : ''}. {l.some((c) => c.flags.length) ? 'Skills with warnings are not ticked. Read the lines first.' : ''}</p></div>
        {l.length > 0 && <Button busy={busy === 'review'} onClick={() => act('review', async () => setReview((await api.post(`/api/import/${meta.id}/review`, {}, 200000)).text))} title="Uses your Claude plan">{busy === 'review' ? 'Claude is reading' : 'Ask Claude to check them'}</Button>}
      </div>
      {(meta.plugin || meta.marketplace) && <Note tone="info" title={`This is also a Claude Code ${meta.marketplace ? 'plugin marketplace' : 'plugin'}`}>To install it with updates, run this in a terminal, or take only the skills below.<pre className={s.file}>{meta.marketplace ? `claude plugin marketplace add ${meta.owner}/${meta.repo}\nclaude plugin install <plugin-name>@<marketplace-name>` : `claude plugin install ${meta.owner}/${meta.repo}`}</pre></Note>}
      {review && <section><h3 className={s.h3}>What Claude says</h3><div className={s.review}>{review}</div></section>}
      {!l.length ? <Empty title="No SKILL.md found" text="Use a link to the folder that holds the skills, or upload a folder with a SKILL.md." action={<Button onClick={onDone}>Try again</Button>} /> : (
        <>
          <ul className={s.found}>
            {l.map((c) => (
              <li key={c.relPath}>
                <div className={s.foundHead}>
                  <Checkbox checked={picks.includes(c.relPath)} onChange={(on) => setPicks(on ? [...picks, c.relPath] : picks.filter((x) => x !== c.relPath))} label={<b>{c.name}</b>} hint={c.description || 'No description'} />
                  <div>{c.hasScripts && <Status tone="turn">Has scripts</Status>}{c.flags.length ? <Status tone="bad">{count(c.flags.length, 'warning')}</Status> : <Status tone="ok">No warnings</Status>}</div>
                </div>
                {c.flags.length > 0 && <div className={s.flags}>{c.flags.slice(0, 12).map((f, i) => <p key={i}><b>{f.why}</b> in <button type="button" className={s.textButton} onClick={() => setFile(at(c, f.file))}>{f.file}{f.line ? `, line ${f.line}` : ''}</button><code>{f.text}</code></p>)}{c.flags.length > 12 && <p>And {c.flags.length - 12} more.</p>}</div>}
                <details className={s.fold2}><summary>{count(c.files.length, 'file')}</summary><ul className={s.files}>{c.files.map((f) => <li key={f.path}><button type="button" className={s.textButton} onClick={() => setFile(at(c, f.path))}>{f.path}</button><small>{size(f.size)}</small></li>)}</ul></details>
              </li>
            ))}
          </ul>
          <div className={s.footRow}><Checkbox checked={enable} onChange={setEnable} label="Turn them on after installing" /><Button disabled={!!busy} onClick={() => act('drop', async () => { await api.del(`/api/import/${meta.id}`); onDone(); })}>Discard</Button><Button kind="primary" busy={busy === 'install'} disabled={!picks.length || !!busy} onClick={install}>{picks.length ? `Install ${count(picks.length, 'skill')}` : 'Install'}</Button></div>
        </>
      )}
      {file && <FileDrawer path={file} load={() => api.get(`/api/import/${meta.id}/file?${qs({ path: file })}`)} onClose={() => setFile(null)} />}
    </>
  );
}
