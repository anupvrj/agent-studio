// A draft is what the user typed on Home before anything runs: the text, files, links, length and look, plus the plan of the
// workflow with the user's changes. It lives in .studio/drafts/. Only start() makes a chat and a run, the same way Create does.
import fs from 'node:fs';
import path from 'node:path';
import { P, HttpError, readJson, writeJson, rid, trash } from '../util.js';
import { pastedScript, linkKind, skillsIn, LINK_RE } from '../chats.js';
import * as settings from '../settings.js';
import * as workspaces from '../workspaces.js';
import { listPipelines, getPipeline, normalizePipeline, validatePipeline, topoOrder } from '../pipelines.js';
import { getAgent } from '../agents.js';
import { listReelStyles } from '../templates.js';
import { gateInfo, nameOf } from '../stages.js';
import { stepsOf, STEPS, filesOf, gateStep } from './map.js';
import { usual, longest, agentTitle, modelName } from './progress.js';
import { lengthIn } from './store.js';

const DIR = path.join(P.studio, 'drafts');
const now = () => new Date().toISOString();
const clip = (t, n) => { const x = String(t || '').replace(/\s+/g, ' ').trim(); return x.length > n ? `${x.slice(0, n - 1).trimEnd()}…` : x; };
const fail = (status, message, extra) => { const e = new HttpError(status, message); if (extra) e.extra = extra; throw e; };
export const PLAN_ID = /-my-plan$/;
const AUTO_KEEPS = ['voice', 'storyboard', 'retime', 'install']; // the same steps an autonomous chat still asks about
const LENGTHS = [15, 180];

// A model is written "<connection>/<model id>"; the engine of today wants { provider, id }. Both are handed over.
const PROVIDER_OF = { 'claude-plan': 'claude', 'claude-key': 'claude', 'codex-plan': 'openai', 'openai-key': 'openai', 'openrouter-key': 'openrouter', gemini: 'gemini' };
const CONNECTION_OF = { claude: 'claude-plan', openai: 'codex-plan', openrouter: 'openrouter-key', gemini: 'gemini' };
const toRef = (m) => (m ? `${CONNECTION_OF[m.provider] || 'claude-plan'}/${m.id || 'inherit'}` : null);
function toModel(ref) {
  const i = String(ref).indexOf('/'); const provider = PROVIDER_OF[String(ref).slice(0, i)]; const id = String(ref).slice(i + 1);
  if (i < 0 || !provider || !id) fail(400, `"${ref}" is not a model. It looks like claude-plan/sonnet.`);
  if (/fable/i.test(id)) fail(400, 'That model is not used in the Studio.');
  return { provider, id: id === 'inherit' ? '' : id };
}

export class Drafts {
  constructor({ runner, chats, store, gate }) { Object.assign(this, { runner, chats, store, gate }); this.starting = new Set(); }
  file(id) { if (!/^draft-[\w-]{4,40}$/.test(id || '')) fail(404, 'Draft not found.'); return path.join(DIR, `${id}.json`); }
  folder(id) { this.file(id); return path.join(DIR, id, 'files'); }
  read(id) { const d = readJson(this.file(id)); if (!d) fail(404, 'Draft not found.'); return d; }
  write(d) { d.updatedAt = now(); writeJson(this.file(d.id), d); return d; }
  show(d) { return { ...d, files: d.files.map(({ path: _p, textPath: _t, ...f }) => ({ ...f, url: `/api/drafts/${d.id}/file?name=${encodeURIComponent(f.name)}` })), href: `/new?draft=${d.id}`, title: this.titleOf(d), shapes: this.shapes() }; }
  titleOf(d) { return d.title || clip(String(d.text || '').split('\n').find((l) => l.trim() && !/^https?:\S+$/.test(l.trim())), 60) || (d.links.length ? 'Video from a link' : 'New video'); }
  shapes() { return [{ id: '9:16', supported: true }, ...['1:1', '16:9'].map((id) => ({ id, supported: false, reason: 'The templates and the render of the workflows are made for 9:16.' }))]; }

  /** The drafts of one workspace. `null`: all of them. */
  list(workspace = workspaces.current()) {
    let names = []; try { names = fs.readdirSync(DIR); } catch { return []; }
    return names.filter((n) => /^draft-[\w-]+\.json$/.test(n)).map((n) => readJson(path.join(DIR, n))).filter((d) => d && (!workspace || workspaces.of(d) === workspace)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((d) => ({ id: d.id, title: this.titleOf(d), text: clip(d.text, 160), files: d.files.length, links: d.links.length, lengthSec: d.lengthSec, updatedAt: d.updatedAt, href: `/new?draft=${d.id}` }));
  }

  fields(d, b) {
    if (b.text !== undefined) {
      d.text = String(b.text || '').slice(0, 60000);
      const found = [...new Set((d.text.match(LINK_RE) || []).map((u) => u.replace(/[.,;:!?]+$/, '')))];
      d.links = [...d.links.filter((l) => l.added || found.includes(l.url)), ...found.filter((u) => !d.links.some((l) => l.url === u)).map((url) => ({ url, kind: linkKind(url) }))];
      if (b.lengthSec === undefined && !d.lengthPicked) d.lengthSec = lengthIn(d.text) || settings.get().newProjects.seconds;
    }
    if (b.links !== undefined) {
      const inText = d.links.filter((l) => !l.added);
      const add = (b.links || []).map((l) => (typeof l === 'string' ? { url: l } : l)).filter((l) => /^https?:\/\/\S+$/.test(l?.url || '')).map((l) => ({ url: l.url, kind: linkKind(l.url), role: ['content', 'style'].includes(l.role) ? l.role : undefined, added: true }));
      d.links = [...inText.filter((l) => !add.some((x) => x.url === l.url)), ...add.map((l) => ({ ...l, added: !inText.some((x) => x.url === l.url) }))];
    }
    // Things from Google are kept as a pointer only. Nothing is read or downloaded here.
    if (b.references !== undefined) d.references = (b.references || []).filter((r) => ['gmail', 'drive'].includes(r?.kind) && /^[\w-]{4,200}$/.test(r.id || '')).slice(0, 20).map((r) => ({ kind: r.kind, id: r.id, name: clip(r.name || '', 160) }));
    if (b.lengthSec !== undefined) { const n = Math.round(Number(b.lengthSec)); if (!(n >= LENGTHS[0] && n <= LENGTHS[1])) fail(400, `The length goes from ${LENGTHS[0]} to ${LENGTHS[1]} seconds.`); d.lengthSec = n; d.lengthPicked = true; }
    if (b.shape !== undefined) { const s = this.shapes().find((x) => x.id === b.shape); if (!s) fail(400, 'That shape is not known.'); if (!s.supported) fail(400, `${s.id} is not possible yet. ${s.reason}`); d.shape = s.id; }
    if (b.title !== undefined) d.title = clip(b.title, 80);
    if (b.mode !== undefined) d.mode = b.mode === 'auto' ? 'auto' : 'ask';
    if (b.workflow !== undefined && b.workflow !== d.workflow) { if (b.workflow && b.workflow !== 'auto') getPipeline(b.workflow); d.workflow = b.workflow || 'auto'; d.changes = {}; }
    if (b.look !== undefined) d.look = b.look ? this.look(b.look) : null;
    if (b.fileRoles && typeof b.fileRoles === 'object') for (const f of d.files) if (['raw', 'reference', 'music', 'content'].includes(b.fileRoles[f.name])) f.role = b.fileRoles[f.name];
    return d;
  }
  look(x) { const id = typeof x === 'string' ? x : x.id; const l = this.looks().find((k) => k.id === id && (!x.kind || x.kind === k.kind)); if (!l) fail(404, `There is no look called "${id}".`); return l; }
  looks() {
    const dir = path.join(P.library, 'learned'); let names = []; try { names = fs.readdirSync(dir); } catch { /* none */ }
    let reels = []; try { reels = listReelStyles(); } catch { /* none */ }
    return [...names.filter((n) => fs.existsSync(path.join(dir, n, 'SKILL.md'))).map((n) => ({ kind: 'style', id: n, name: n })), ...reels.filter((r) => r.installed).map((r) => ({ kind: 'reel', id: r.slug, name: r.name || r.title || r.slug }))];
  }

  create(b = {}) {
    const n = settings.get().newProjects;
    const d = { id: `draft-${Date.now().toString(36)}-${rid(4)}`, title: '', text: '', links: [], files: [], references: [], lengthSec: n.seconds, shape: n.shape, mode: n.mode, checkpoints: n.checkpoints, workflow: 'auto', look: null, changes: {}, workspace: workspaces.current(), createdAt: now() };
    return this.show(this.write(this.fields(d, b)));
  }
  get(id) { return this.show(this.read(id)); }
  update(id, b) { return this.show(this.write(this.fields(this.read(id), b || {}))); }
  async remove(id) { const d = this.read(id); if (this.starting.has(id)) fail(409, 'This draft is starting right now.'); await trash(this.file(d.id)); if (fs.existsSync(path.join(DIR, id))) await trash(path.join(DIR, id)); return { ok: true }; }
  async addFile(id, name, req) {
    this.read(id); const att = await this.chats.upload.call({ get: () => null, filesDir: () => this.folder(id) }, id, name, req);
    const d = this.read(id); d.files.push(att); this.write(d); return this.show(d);
  }
  dropFile(id, name) { const d = this.read(id); const f = d.files.find((x) => x.name === name); if (!f) fail(404, 'That file is not in the draft.'); d.files = d.files.filter((x) => x !== f); for (const p of [f.path, f.textPath].filter(Boolean)) fs.rmSync(path.join(P.root, p), { force: true }); return this.show(this.write(d)); }
  filePath(id, name) { const f = this.read(id).files.find((x) => x.name === name); if (!f) fail(404, 'That file is not in the draft.'); return path.join(P.root, f.path); }

  // ---------- the plan ----------
  workflowOf(d) {
    if (d.workflow && d.workflow !== 'auto') return d.workflow;
    const own = d.files.some((f) => f.kind === 'video' && f.role !== 'reference') && /\b(my (own )?(footage|recording|video)|talking[- ]head|i recorded|raw footage|me talking)\b/i.test(d.text);
    const ids = listPipelines().filter((p) => !p.error && p.stages.length).map((p) => p.id);
    return own && ids.includes('talking-head-reel') ? 'talking-head-reel' : ids.includes('explainer-reel') ? 'explainer-reel' : ids[0] || fail(400, 'There is no workflow yet. Make one first.');
  }
  /** The workflow with the user's changes in it, and what will really happen with each step. */
  resolve(d) {
    const from = getPipeline(this.workflowOf(d)); const p = structuredClone(from); const script = pastedScript([{ role: 'user', text: d.text }]); let edited = false;
    const hasReference = this.hasReference(d); const skip = script ? new Set(['research', 'hooks', ...(hasReference ? [] : ['breakdown', 'style'])]) : new Set(!hasReference && p.stages.some((s) => s.id === 'breakdown' && !s.tool) ? ['breakdown'] : []);
    // The user's own choice of checkpoints from Settings. A gate that spends stays, and a workflow without a stop after a
    // chosen step gets one. What the user changes in this plan comes after it.
    if (d.mode === 'ask' && Array.isArray(d.checkpoints)) {
      const order = topoOrder(p); const steps = stepsOf(p); const live = order.filter((s) => !skip.has(s.id)); const fake = { pipeline: p, stages: order.map((s) => ({ ...s, status: 'done', skipped: skip.has(s.id) || undefined })) };
      const gated = live.filter((s) => s.gate === 'approval').map((s) => ({ s, step: gateStep(fake, s) }));
      for (const g of gated) if (!d.checkpoints.includes(g.step) && !this.spends(p, g.s)) { p.stages.find((s) => s.id === g.s.id).gate = 'none'; edited = true; }
      for (const step of d.checkpoints) {
        if (gated.some((g) => g.step === step)) continue;
        const last = live.filter((s) => steps[s.id] === step).at(-1); const next = last && live.find((s) => s.needs.includes(last.id));
        if (next && next.gate !== 'approval') { p.stages.find((s) => s.id === next.id).gate = 'approval'; edited = true; }
      }
    }
    if (d.mode === 'auto') for (const s of p.stages) if (s.gate === 'approval' && !AUTO_KEEPS.includes(s.id)) s.auto = true;
    for (const s of p.stages) {
      const c = d.changes?.[s.id]; if (!c) continue;
      if (c.modelRef) { s.model = toModel(c.modelRef); s.modelRef = c.modelRef; edited = true; }
      if (c.backupRef) { s.fallback = c.backupRef === 'none' ? undefined : toModel(c.backupRef); s.backupRef = c.backupRef; edited = true; }
      if (c.gate !== undefined && (c.gate ? 'approval' : 'none') !== (s.auto ? 'none' : s.gate)) { s.gate = c.gate ? 'approval' : 'none'; delete s.auto; edited = true; }
    }
    return { from, p, script, hasReference, skip, edited };
  }
  hasReference(d) { return d.links.length > 0 || d.files.some((f) => f.role === 'reference' || (f.kind === 'video' && !f.role)); }

  plan(id) {
    const d = this.read(id); const { from, p, script, skip, edited } = this.resolve(d); const t = usual(this.runner); const steps = stepsOf(p); const order = topoOrder(p);
    const fake = { pipeline: p, stages: order.map((s) => ({ ...s, status: 'done', skipped: skip.has(s.id) || undefined })) };
    const live = order.filter((s) => !skip.has(s.id)); const gates = live.filter((s) => s.gate === 'approval' && !s.auto).map((s) => ({ s, info: gateInfo(fake, s) }));
    const rows = order.map((s) => {
      const agent = s.agent ? getAgent(s.agent) : null; const gate = gates.find((g) => g.info.from.includes(s.id)); const next = live.find((x) => x.needs.includes(s.id)); const tool = !!s.tool;
      const modelRef = s.modelRef || toRef(s.model) || agent?.modelRef || (tool ? null : `${CONNECTION_OF[agent?.provider] || 'claude-plan'}/${agent?.model || 'inherit'}`);
      const before = gate?.s || next; const locked = before && this.spends(p, before);
      return {
        stageId: s.id, name: nameOf(s).replace(/^./, (c) => c.toUpperCase()), step: steps[s.id], what: clip(s.instructions || agent?.description || '', 220), agent: agentTitle(tool ? null : s.agent), kind: tool ? 'tool' : s.forEach ? 'agents' : 'agent',
        modelRef, modelName: tool ? null : modelName(modelRef?.split('/').slice(1).join('/')) || 'Default', backupRef: s.backupRef || toRef(s.fallback) || agent?.backupRef || null, canPickModel: !tool,
        minutes: skip.has(s.id) ? 0 : t[s.id]?.min ?? null, samples: t[s.id]?.n || 0, skipped: skip.has(s.id), skipWhy: !skip.has(s.id) ? null : script ? 'You gave a finished script.' : 'You gave no reference video.',
        checkpoint: !!gate, checkpointText: gate ? `You approve ${gate.info.what}` : null, gateStage: before?.id || null, canCheckpoint: !!before && !locked, checkpointWhy: !before ? 'Nothing comes after this step.' : locked ? 'The next step uses ElevenLabs credits, so the Studio always asks first.' : null, spendsCredits: this.spends(p, s),
      };
    });
    const time = longest(live, (s) => t[s.id]?.min ?? null); const voice = live.find((s) => this.spends(p, s));
    const problems = [...validatePipeline(p), ...(!d.text.trim() && !d.files.length && !d.links.length && !d.references.length ? ['Say what the video is about, or add a file or a link.'] : [])];
    return {
      draftId: d.id, title: this.titleOf(d), workflow: { id: from.id, name: from.name, picked: d.workflow !== 'auto' }, workflows: listPipelines().filter((x) => !x.error).map((x) => ({ id: x.id, name: x.name, steps: x.stages.length })),
      groups: STEPS.map((s) => ({ ...s, rows: rows.filter((r) => r.step === s.id) })).filter((g) => g.rows.length), rows, edited, mode: d.mode, lengthSec: d.lengthSec, shape: d.shape, look: d.look, looks: this.looks(), ownScript: !!script,
      minutes: time.unknown.length < live.length ? Math.round(time.min) : null, minutesUnknown: time.unknown, checkpoints: gates.length,
      voiceCredits: voice ? { about: Math.round(((d.lengthSec * 178) / 60) * 6 / 100) * 100, how: 'One credit for each letter, at the usual speaking speed. The step asks before it spends.' } : null,
      problems, canStart: !problems.length, nothingRuns: 'Nothing runs, and nothing is spent, before you press Start.',
    };
  }
  spends(p, s) { return filesOf(p.stages.find((x) => x.id === s.id)).some((f) => /^vo\.(wav|mp3)$/i.test(f)); }

  /** { steps: { <stage>: { modelRef, backupRef, checkpoint } }, reset, + the fields of a draft } */
  editPlan(id, b = {}) {
    const d = this.read(id); this.fields(d, b); if (b.reset) d.changes = {};
    const before = this.plan(id);
    for (const [stage, c] of Object.entries(b.steps || {})) {
      const { p } = this.resolve(d); const s = p.stages.find((x) => x.id === stage); if (!s) fail(404, `No step called "${stage}" in this workflow.`);
      const to = (d.changes[stage] ||= {});
      for (const k of ['modelRef', 'backupRef']) if (c[k] !== undefined) { if (s.tool) fail(400, `The ${nameOf(s)} step is a script. It uses no model.`); if (!c[k]) delete to[k]; else { if (!(k === 'backupRef' && c[k] === 'none')) toModel(c[k]); to[k] = String(c[k]); } }
      if (c.checkpoint !== undefined) {
        const row = (d.workflow === this.read(id).workflow ? before.rows : []).find((r) => r.stageId === stage); if (!row?.gateStage) fail(400, row?.checkpointWhy || 'Open the new workflow first.');
        if (!c.checkpoint && !row.canCheckpoint) fail(409, row.checkpointWhy); (d.changes[row.gateStage] ||= {}).gate = !!c.checkpoint;
      }
      if (!Object.keys(to).length) delete d.changes[stage];
    }
    const bad = validatePipeline(this.resolve(d).p); if (bad.length) fail(400, bad.join('\n'));
    this.write(d); return this.plan(id);
  }

  /** The files of a draft, copied into a chat. On a Mac a copy takes no extra room and no time. */
  copyFiles(d, chatId) {
    const dir = this.chats.filesDir(chatId);
    return d.files.map((f) => {
      fs.mkdirSync(dir, { recursive: true }); const out = { ...f };
      for (const k of ['path', 'textPath']) if (f[k]) { const to = path.join(dir, path.basename(f[k])); fs.copyFileSync(path.join(P.root, f[k]), to, fs.constants.COPYFILE_FICLONE); out[k] = path.relative(P.root, to); }
      return out;
    });
  }

  // ---------- start ----------
  /** The other way to start: a chat that reads the brief and asks questions before it plans. The draft goes along. */
  async talk(id) {
    if (this.starting.has(id)) fail(409, 'This draft is starting right now.');
    this.starting.add(id); let c;
    try {
      const d = this.read(id); const reel = d.look?.kind === 'reel' ? d.look : null;
      if (!d.text.trim() && !d.files.length && !d.links.length && !d.references.length) fail(400, 'Say what the video is about, or add a file or a link.');
      c = this.chats.create({ workspace: workspaces.of(d), mode: d.mode, pipelineId: d.workflow || 'auto', style: d.look?.kind === 'style' ? d.look.id : undefined, ...(reel ? { skills: [`style-mined-${reel.id}`], minedStyle: reel.id, styleName: reel.name } : {}) });
      const attachments = this.copyFiles(d, c.id).map(({ role, ...f }) => f);
      const extra = [...d.links.filter((l) => l.added && !d.text.includes(l.url)).map((l) => l.url), ...d.references.map((r) => `From ${r.kind === 'gmail' ? 'Gmail' : 'Google Drive'}: ${r.name || 'no name'} (id ${r.id})`), ...(d.lengthPicked ? [`Target length: ${d.lengthSec} s`] : [])];
      this.chats.send(c.id, { text: [d.text.trim(), extra.join('\n')].filter(Boolean).join('\n\n') || 'Use the attached files.', attachments });
      await trash(this.file(id)); if (fs.existsSync(path.join(DIR, id))) await trash(path.join(DIR, id));
      return { ok: true, chatId: c.id, href: `/projects/${encodeURIComponent(c.id)}` };
    } catch (e) { if (c && !this.chats.get(c.id).messages.some((m) => m.role === 'user')) this.chats.remove(c.id); throw e; } finally { this.starting.delete(id); }
  }
  async start(id, { anyway } = {}) {
    if (this.starting.has(id)) fail(409, 'This draft is starting right now.');
    this.starting.add(id); try { return await this.go(id, anyway); } finally { this.starting.delete(id); }
  }
  async go(id, anyway) {
    const d = this.read(id); const plan = this.plan(id); if (!plan.canStart) fail(400, plan.problems.join('\n'));
    const { from, p, script, hasReference, edited } = this.resolve(d);
    if (script && !anyway) {
      const key = (t) => String(t || '').toLowerCase().replace(/[^a-z]/g, '').slice(0, 200); const mine = key(script);
      const twin = mine.length > 100 && this.chats.list().find((x) => x.runId && workspaces.of(x) === workspaces.of(d) && this.chats.get(x.id).messages.some((m) => m.role === 'user' && key(m.text) === mine));
      if (twin) fail(409, `This script already has a video: "${twin.title}". Continuing there avoids paying for the same steps a second time.`, { twin: { id: twin.runId, title: twin.title, href: `/projects/${encodeURIComponent(twin.runId)}` }, needsAnyway: true });
    }
    await this.gate({ pipeline: from.id });
    const reel = d.look?.kind === 'reel' ? d.look : null; const auto = d.mode === 'auto';
    const c = this.chats.create({ workspace: workspaces.of(d), mode: d.mode, pipelineId: from.id, style: d.look?.kind === 'style' ? d.look.id : undefined, skills: [...(reel ? [`style-mined-${reel.id}`] : []), ...skillsIn(d.text)], ...(reel ? { minedStyle: reel.id, styleName: reel.name } : {}) });
    const copied = this.copyFiles(d, c.id);
    const files = copied.map(({ role, ...f }) => f); const roles = Object.fromEntries(copied.filter((f) => f.role).map((f) => [f.name, f.role]));
    const links = d.links.map(({ url, kind }) => ({ url, kind }));
    let run;
    try {
      c.title = this.titleOf(d); c.messages.push({ id: rid(8), role: 'user', t: now(), text: d.text, attachments: files, links }); this.chats.save(c);
      const lines = [d.text.trim() || 'Use the files and links below.', ...(d.references.length ? ['', 'From Google, named by the user (pointers only, read them with the Google tools if this Mac is connected):', ...d.references.map((r) => `- ${r.kind === 'gmail' ? 'Email' : 'Drive file'} ${r.name ? `"${r.name}" ` : ''}(id ${r.id})`)] : [])];
      const goal = this.chats.composeGoal(c, { lengthSec: d.lengthSec, brief: lines.join('\n'), linkRoles: d.links.filter((l) => l.role) }, files, links).replace(/^- Target length:.*$/m, (m) => `${m}\n- Shape: ${d.shape}`);
      const prepare = (runDir, g) => {
        const moved = files.map((f) => {
          const role = roles[f.name] || (f.kind === 'video' || f.kind === 'image' ? 'raw' : f.kind === 'audio' ? 'music' : 'content'); const folder = { raw: 'raw-footage', reference: 'reference/source', music: 'sounds-music', content: '00-brief/files' }[role];
          fs.mkdirSync(path.join(runDir, folder), { recursive: true }); for (const rel of [f.path, f.textPath].filter(Boolean)) fs.copyFileSync(path.join(P.root, rel), path.join(runDir, folder, path.basename(rel)));
          return `- ${f.name} (${role}): ${path.join(runDir, folder, f.name)}${f.textPath ? ` · text copy: ${path.join(runDir, folder, path.basename(f.textPath))}` : ''}`;
        });
        return moved.length ? g.replace(/## Files from the user \(absolute paths\)[\s\S]*?(?=\n## |$)/, () => `## Files from the user (sorted into the project folders)\n\n${moved.join('\n')}\n`) : g;
      };
      // An edited plan is this project's own workflow. The one in the library stays as it is.
      const mine = edited ? normalizeKeep({ ...p, id: `${from.id}-my-plan` }) : undefined;
      run = this.runner.start({ pipelineId: from.id, pipelineOverride: mine, goal, trigger: auto ? 'chat-auto' : 'chat', chatId: c.id, workspace: workspaces.of(d), autoApprove: auto, title: c.title, prepare, userScript: script, hasReference, style: c.style, skills: c.skills });
      if (edited && auto) { run.keepGates = [...new Set([...run.keepGates, ...plan.rows.filter((r) => r.checkpoint).map((r) => r.gateStage)])]; this.runner.save(run); }
    } catch (e) { if (!run) this.chats.remove(c.id); throw e; }
    c.state = 'running'; c.runId = run.id; c.pipelineUsed = from.id;
    c.messages.push({ id: rid(8), role: 'assistant', t: now(), text: script ? 'You gave me a finished script, so I skip research and hook writing. First you get your script as a timed table.' : 'Got it. Starting now.', card: { type: 'run', runId: run.id } });
    this.chats.save(c); await this.chats.onRun(run);
    this.store.keep(run.id, (s) => { s.references = d.references; s.draft = d.id; if (edited) s.planChanges = d.changes; });
    await trash(this.file(id)); if (fs.existsSync(path.join(DIR, id))) await trash(path.join(DIR, id));
    return { ok: true, projectId: run.id, runId: run.id, chatId: c.id, href: `/projects/${encodeURIComponent(run.id)}` };
  }
}
/** normalizePipeline keeps only what it knows; the model refs stay for the engine that reads them. */
function normalizeKeep(p) {
  const n = normalizePipeline(p); for (const s of n.stages) { const o = p.stages.find((x) => x.id === s.id); for (const k of ['modelRef', 'backupRef']) if (o?.[k] && s[k] === undefined) s[k] = o[k]; } return n;
}
