// Automations: something happens (a time, an email, a row, a file) and a list of steps runs. They live in the same file as
// the older schedules (.studio/schedules.json). An older entry is shown as one step and stays as it is until it is saved here.
// The steps run in the normal runner (compile.js). A new automation is off until the user turns it on.
import fs from 'node:fs';
import { Cron } from 'croner';
import { HttpError, rid } from '../util.js';
import { cleanRef, cleanBackup } from '../refs.js';
import { getAgent, listAgents } from '../agents.js';
import { getPipeline, listPipelines } from '../pipelines.js';
import { refuseMissing } from '../needs.js';
import * as apps from '../apps.js';
import * as google from '../google/config.js';
import * as gauth from '../google/auth.js';
import * as gmail from '../google/gmail.js';
import * as sheets from '../google/sheets.js';
import { watch } from '../google/watch.js';
import * as workspaces from '../workspaces.js';
import { watchFolder, checkFolder, filesIn, KINDS } from './folder.js';
import { compile, prepareItem, titleOf } from './compile.js';

const HISTORY = 50; const PENDING = 20; const MAX_PER_DAY = 200;
const bad = (m, extra) => Object.assign(new HttpError(400, m), extra ? { extra } : {});
const day = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const str = (v, n) => String(v ?? '').trim().slice(0, n);

// ---------- times ----------
export const PRESETS = [
  { label: 'Every weekday at 10:00', cron: '0 10 * * 1-5' }, { label: 'Every day at 09:00', cron: '0 9 * * *' }, { label: 'Every Monday at 08:30', cron: '30 8 * * 1' },
  { label: 'Every hour', cron: '0 * * * *' }, { label: 'Every 15 minutes', cron: '*/15 * * * *' },
];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** A cron time in plain words. */
export function timeText(cron) {
  const f = String(cron).trim().split(/\s+/); const known = PRESETS.find((p) => p.cron === f.join(' ')); if (known) return known.label;
  const [m, h, dom, mon, dow] = f; const n = (x) => /^\d+$/.test(x || '');
  if (f.length === 5 && mon === '*') {
    const at = `at ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    if (n(m) && n(h) && dom === '*') {
      if (dow === '*') return `Every day ${at}`; if (dow === '1-5') return `Every weekday ${at}`;
      if (/^[0-7](,[0-7])*$/.test(dow)) { const l = dow.split(',').map((d) => DAYS[d]); return `Every ${l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]} ${at}`; }
    }
    if (n(m) && n(h) && n(dom) && dow === '*') return `On day ${dom} of every month ${at}`;
    const e = /^\*\/(\d+)$/.exec(m); if (e && h === '*' && dom === '*' && dow === '*') return `Every ${e[1]} minutes`;
  }
  try { const c = new Cron(cron, { paused: true }); const t = c.describe?.(); c.stop(); return t ? t.replace(/\.$/, '') : `At the times "${cron}"`; } catch { return 'This time is not valid'; }
}
export function nextTimes(cron, n = 3) { try { const c = new Cron(cron, { paused: true }); const l = c.nextRuns(n); c.stop(); return l; } catch { return []; } }
const perDay = (cron) => { const end = Date.now() + 86400000; return Math.min(MAX_PER_DAY, Math.max(10, nextTimes(cron, MAX_PER_DAY).filter((d) => d <= end).length)); };

// ---------- one automation, in the new shape ----------
/** An older entry in the new shape. Nothing is written. */
const shape = (s) => (s.steps ? s : { ...s, description: '', trigger: { type: 'time', cron: s.cron }, steps: [{ id: 'workflow', type: 'workflow', pipelineId: s.pipelineId }], maxPerDay: null, legacy: true });
export function triggerText(t) {
  if (t.type === 'time') return timeText(t.cron);
  if (t.type === 'gmail') return `A new email with the label "${t.label}"`;
  if (t.type === 'sheet') return `A new row in "${t.tab}"`;
  return `A new ${t.kind && t.kind !== 'any' ? `${t.kind} ` : ''}file in ${t.folder}`;
}

function cleanTrigger(t = {}) {
  if (t.type === 'time') { const cron = str(t.cron, 100); try { new Cron(cron, { paused: true }).stop(); } catch { throw bad('This time is not valid. Choose one from the list.'); } if (!nextTimes(cron, 1).length) throw bad('This time never comes. Choose another one.'); return { type: 'time', cron }; }
  if (t.type === 'gmail') { const label = str(t.label, 200); if (!label) throw bad('Choose the Gmail label to look for.'); return { type: 'gmail', label }; }
  if (t.type === 'sheet') { const tab = str(t.tab, 200); if (!tab) throw bad('Give the name of the tab in the sheet.'); let sheet; try { sheet = sheets.sheetId(str(t.sheet, 500)); } catch { throw bad('Paste the address of the Google Sheet.'); } return { type: 'sheet', sheet, tab }; }
  if (t.type === 'folder') { const kind = Object.hasOwn(KINDS, t.kind) ? t.kind : 'any'; return { type: 'folder', folder: checkFolder(t.folder), kind }; }
  throw bad('Choose what starts this automation: a time, an email, a row in a sheet, or a file.');
}

function cleanStep(st, i) {
  const id = /^[\w-]{1,40}$/.test(st?.id || '') ? st.id : `st-${rid(6)}`; const n = `Step ${i + 1}`;
  if (st?.type === 'approval') return { id, type: 'approval', name: str(st.name, 80) || 'Wait for your approval' };
  if (st?.type === 'workflow') { try { getPipeline(st.pipelineId); } catch { throw bad(`${n}: choose a workflow that exists.`); } return { id, type: 'workflow', pipelineId: st.pipelineId, ...(str(st.name, 80) ? { name: str(st.name, 80) } : {}) }; }
  if (st?.type !== 'agent') throw bad(`${n}: choose an agent, a workflow or an approval.`);
  const agent = getAgent(str(st.agent, 64)); if (!agent) throw bad(`${n}: choose an agent that exists.`);
  for (const [k, ok] of [['modelRef', cleanRef], ['backupRef', cleanBackup]]) if (st[k] && !ok(st[k])) throw bad(`${n}: "${str(st[k], 80)}" is not a model the Studio knows.`);
  const list = (Array.isArray(st.apps) ? st.apps : []).slice(0, 20).map((a) => {
    const app = typeof a === 'string' ? { id: a } : a || {}; let name; try { name = apps.find(app.id).name; } catch { throw bad(`${n}: the app "${str(app.id, 40)}" is not known here.`); }
    if (!agent.apps.includes(app.id)) throw bad(`${n}: the agent "${agent.name}" may not use ${name}. Allow it on the agent's page first.`);
    if (app.service) { if (app.id !== 'google') throw bad(`${n}: ${name} has no parts to choose.`); google.service(app.service); }
    return { id: app.id, ...(app.service ? { service: app.service } : {}), ...(['read', 'draft'].includes(app.only) ? { only: app.only } : {}) };
  });
  const min = Number(st.maxMinutes); if (st.maxMinutes != null && st.maxMinutes !== '' && !(min >= 1 && min <= 240)) throw bad(`${n}: the time limit is 1 to 240 minutes.`);
  return { id, type: 'agent', name: str(st.name, 80) || agent.name, agent: agent.name, ...(st.modelRef ? { modelRef: cleanRef(st.modelRef) } : {}), ...(st.backupRef ? { backupRef: cleanBackup(st.backupRef) } : {}),
    instructions: str(st.instructions, 8000), apps: list, maxMinutes: min || 10 };
}

/** The user's input, checked. Throws a plain reason. */
function clean(input) {
  const name = str(input.name, 80); if (!name) throw bad('Give this automation a name.');
  const trigger = cleanTrigger(input.trigger);
  if (!Array.isArray(input.steps) || !input.steps.length) throw bad('Add at least one step.');
  if (input.steps.length > 12) throw bad('An automation can have 12 steps at most.');
  const steps = input.steps.map(cleanStep);
  if (steps.filter((x) => x.type === 'workflow').length > 1) throw bad('An automation can run one workflow. Make a second automation for the other one.');
  const queue = (Array.isArray(input.queue) ? input.queue : String(input.queue || '').split('\n')).map((x) => str(x, 4000)).filter(Boolean).slice(0, 500);
  const goal = str(input.goal, 8000);
  if (trigger.type === 'time' && steps[0].type === 'workflow' && !goal && !queue.length) throw bad('Say what each run is about, or give a list that is used one by one.');
  const max = input.maxPerDay == null || input.maxPerDay === '' ? (trigger.type === 'time' ? perDay(trigger.cron) : 10) : Math.round(Number(input.maxPerDay));
  if (!(max >= 1 && max <= MAX_PER_DAY)) throw bad(`Runs per day is a number from 1 to ${MAX_PER_DAY}.`);
  const out = { name, description: str(input.description, 500), trigger, steps, goal, queue: trigger.type === 'time' ? queue : [], maxPerDay: max };
  const { problems } = compile(out); if (problems.length) throw bad(problems.join('\n'));
  return out;
}
/** The fields the older schedules page and its routes read, when this automation is that simple. */
function mirror(s) { const simple = s.trigger.type === 'time' && s.steps.length === 1 && s.steps[0].type === 'workflow'; if (simple) { s.cron = s.trigger.cron; s.pipelineId = s.steps[0].pipelineId; } else { delete s.cron; delete s.pipelineId; } }

// ---------- what is wrong, and how to fix it ----------
const FIX = { apps: (label) => ({ label, href: '/apps' }), edit: (id) => ({ label: 'Edit', href: `/automations/${id}` }) };
function googleProblem(id) {
  const name = google.service(id).name; const a = gauth.account();
  const p = (code, text, label) => ({ code, text, fix: FIX.apps(label) });
  if (['no-key', 'signed-out', 'signing-in'].includes(a.state)) return p('google-off', 'Google is not connected.', 'Connect Google');
  if (a.state === 'ended') return p('google-ended', 'The Google sign-in has ended.', 'Sign in again');
  if (!google.allows(id, 'read')) return p('google-service-off', `${name} is switched off.`, `Turn on ${name}`);
  if (!gauth.granted(id, a)) return p('google-signin', `Google has not allowed ${name} yet.`, 'Sign in again');
  return null;
}

export class Automations {
  constructor(scheduler, runner) {
    Object.assign(this, { scheduler, runner, watchers: new Map(), errors: new Map(), starting: new Set() });
    // An item that waited (its automation was busy) goes on when that run ends.
    runner.on('run', (run) => { if (run.automationId && ['done', 'failed', 'cancelled'].includes(run.status)) setImmediate(() => this.drain(run.automationId)); });
  }
  get items() { return this.scheduler.items; }
  find(id) { const s = this.items.find((x) => x.id === id); if (!s) throw new HttpError(404, 'This automation does not exist any more.'); return s; }
  persist() { this.scheduler.persist(); }
  /** Work on one automation uses the Google account and the settings of its own workspace. */
  in(s, fn) { return workspaces.run(workspaces.of(s), fn); }

  problem(raw) { return this.in(raw, () => this.problemHere(raw)); }
  problemHere(raw) {
    const s = shape(raw); const t = s.trigger;
    if (t.type === 'gmail' || t.type === 'sheet') { const p = googleProblem(t.type === 'gmail' ? 'gmail' : 'sheets'); if (p) return p; }
    if (t.type === 'folder') { try { checkFolder(t.folder); } catch (e) { return { code: 'folder', text: e.message, fix: FIX.edit(s.id) }; } }
    if (t.type === 'time' && !nextTimes(t.cron, 1).length) return { code: 'time', text: 'The time is not valid.', fix: FIX.edit(s.id) };
    const { problems } = compile(s); if (problems.length) return { code: 'steps', text: problems[0], fix: FIX.edit(s.id) };
    for (const st of s.steps) for (const a of st.apps || []) {
      if (!getAgent(st.agent)?.apps.includes(a.id)) return { code: 'agent-app', text: `The agent "${st.agent}" may not use ${a.id} any more.`, fix: { label: 'Open the agent', href: `/agents/${st.agent}` } };
      if (a.id === 'google') { const p = a.service && google.service(a.service).api ? googleProblem(a.service) : null; if (p) return p; continue; }
      let on = false; let name = a.id; try { name = apps.find(a.id).name; on = apps.status(a.id).connected; } catch { /* taken away */ } if (!on) return { code: 'app-off', text: `${name} is not connected.`, fix: FIX.apps(`Connect ${name}`) };
    }
    const e = raw.enabled && this.errors.get(s.id); if (e) return { code: 'watch', text: `The last check did not work: ${e}`, fix: t.type === 'folder' ? FIX.edit(s.id) : FIX.apps('Open Apps') };
    return null;
  }

  // ---------- runs ----------
  runsOf(id) { return [...this.runner.runs.values()].filter((r) => r.automationId === id || r.scheduleId === id); }
  active(id) { return this.starting.has(id) || this.runsOf(id).some((r) => !r.test && ['running', 'queued', 'needs_you'].includes(r.status)); }
  today(s) { return s.today?.day === day() ? s.today.count : 0; }
  note(s, e) { const entry = { at: new Date().toISOString(), ...e }; s.history = [entry, ...(s.history || [])].slice(0, HISTORY); if (!e.test && !e.missed && !e.skipped) s.lastRunAt = entry.at; if (e.runId) s.lastRunId = e.runId; this.persist(); return entry; }

  /** Start it now. trigger: schedule | schedule-now | automation | automation-test. */
  async start(id, o) { return this.in(this.find(id), () => this.startHere(id, o)); }
  async startHere(id, { trigger = 'schedule', item = null, test = false } = {}) {
    const s = this.find(id); const a = shape(s);
    if (this.starting.has(id)) throw new HttpError(409, 'This automation is starting already.');
    this.starting.add(id);
    try {
      const { pipeline, keepGates, problems } = compile(a); if (problems.length) throw bad(problems.join('\n'));
      const goal = (a.queue?.length ? a.queue[0] : a.goal) || (item || a.steps[0].type === 'agent' ? `${a.name}${a.description ? `: ${a.description}` : ''}` : '');
      if (!goal) throw new HttpError(409, 'The list is empty. Add what the next runs are about.');
      const full = item?.type === 'gmail' ? { ...item, ...(await gmail.message(item.id)) } : item;
      const about = item ? { type: item.type, title: titleOf(full) } : undefined;
      const run = this.runner.start({ pipelineOverride: pipeline, goal, title: test ? `Test: ${a.name}` : a.name, trigger, scheduleId: id, workspace: workspaces.of(s), autoApprove: true, prepare: prepareItem(full),
        extra: { automationId: id, item: about, keepGates: test ? [] : keepGates, ...(test ? { test: true } : {}) } });
      if (!test) { if (s.queue?.length) s.queue.shift(); s.today = { day: day(), count: this.today(s) + 1 }; }
      return this.note(s, { trigger, runId: run.id, ...(about ? { item: about } : {}), ...(test ? { test: true } : {}) });
    } finally { this.starting.delete(id); }
  }

  /** Its time came. It does not start beside a run that still works or waits, or above the daily limit: that is written down. */
  async onTime(id) {
    const s = this.find(id);
    const why = this.active(id) ? 'The run before was not finished yet.' : this.today(s) >= s.maxPerDay ? `The limit of ${s.maxPerDay} runs a day was reached.` : '';
    if (why) return this.note(s, { trigger: 'schedule', skipped: true, error: `Skipped: ${why}` });
    try { return await this.start(id); } catch (e) { return this.note(s, { trigger: 'schedule', error: e.message }); }
  }
  /** A new email, row or file. It waits in line, kept on disk, so nothing starts twice and nothing is lost. */
  onItem(id, it) {
    const s = this.items.find((x) => x.id === id); if (!s?.enabled) return;
    const keep = it.type === 'gmail' ? { type: 'gmail', id: it.id, from: str(it.from, 300), subject: str(it.subject, 300) } : it.type === 'sheet' ? { type: 'sheet', row: it.row, fields: Object.fromEntries(Object.entries(it.fields).slice(0, 60).map(([k, v]) => [str(k, 200), str(v, 5000)])) } : { type: 'folder', name: it.name, path: it.path, size: it.size };
    if ((s.pending || []).length >= PENDING) { this.note(s, { trigger: 'automation', skipped: true, item: { type: it.type, title: titleOf(it) }, error: `Skipped: ${PENDING} others were waiting already.` }); return; }
    s.pending = [...(s.pending || []), keep]; this.persist();
    setImmediate(() => this.drain(id));
  }
  async drain(id) {
    const s = this.items.find((x) => x.id === id);
    if (!s?.steps || !s.enabled || !s.pending?.length || this.active(id) || this.today(s) >= s.maxPerDay || (s.pending[0].type === 'gmail' && this.in(s, () => googleProblem('gmail')))) return;
    const [item, ...rest] = s.pending; s.pending = rest; this.persist(); // taken out first: it never starts twice
    try { await this.start(id, { trigger: 'automation', item }); } catch (e) { this.note(s, { trigger: 'automation', item: { type: item.type, title: titleOf(item) }, error: e.message }); setImmediate(() => this.drain(id)); }
  }
  tick() { for (const s of this.items) if (s.steps) this.drain(s.id); }

  // ---------- watching ----------
  /** Look for new emails, rows or files, while it is on. Times are kept by the scheduler. fresh: only what comes from now on. */
  arm(s, o) { return this.in(s, () => this.armHere(s, o)); }
  armHere(s, { fresh = false } = {}) {
    const old = this.watchers.get(s.id); old?.stop(); this.watchers.delete(s.id); this.errors.delete(s.id);
    if (!s.steps || !s.enabled || s.trigger.type === 'time') return;
    const on = (it) => { this.errors.delete(s.id); return this.onItem(s.id, it); }; const opts = { onError: (e) => this.errors.set(s.id, e.message) };
    try {
      const w = s.trigger.type === 'folder' ? watchFolder({ id: s.id, ...s.trigger }, on, opts) : watch({ id: s.id, ...s.trigger }, on, opts);
      this.watchers.set(s.id, w);
      if (fresh) { fs.rmSync(w.file, { force: true }); w.check().catch(opts.onError); }
    } catch (e) { this.errors.set(s.id, e.message); }
  }
  /** One look now (tests, and the timer does the same). */
  async check(id) { const w = this.watchers.get(id); if (!w) return 0; try { const n = await this.in(this.find(id), () => w.check()); this.errors.delete(id); return n; } catch (e) { this.errors.set(id, e.message); return 0; } }

  // ---------- the routes ----------
  create(input) { const s = { id: `sch-${rid(6)}`, ...clean(input), workspace: workspaces.current(), enabled: false, createdAt: new Date().toISOString(), history: [] }; mirror(s); this.items.push(s); this.persist(); return this.view(s); }
  update(id, input) {
    const s = this.find(id); const before = JSON.stringify(shape(s).trigger); const { id: _, enabled, ...rest } = input || {};
    Object.assign(s, clean({ ...shape(s), ...rest })); delete s.error; mirror(s);
    if (JSON.stringify(s.trigger) !== before) { s.pending = []; this.rearm(s, true); } else if (!this.watchers.has(id)) this.rearm(s);
    this.persist(); return this.view(s);
  }
  rearm(s, fresh) { this.scheduler.arm(s, { fresh }); }
  toggle(id, enabled) {
    const s = this.find(id); const on = typeof enabled === 'boolean' ? enabled : !s.enabled;
    if (on === !!s.enabled) return this.view(s);
    if (on) { const p = this.problem(s); if (p) throw Object.assign(new HttpError(409, p.text), { extra: { code: p.code, fix: p.fix } }); }
    s.enabled = on; s.pending = s.pending ? [] : undefined; delete s.missed; this.rearm(s, true); this.persist(); return this.view(s);
  }
  remove(id) { this.find(id); const w = this.watchers.get(id); this.scheduler.remove(id); w?.stop(); if (w) fs.rmSync(w.file, { force: true }); this.watchers.delete(id); this.errors.delete(id); return { ok: true }; }

  async run(id) { return this.in(this.find(id), () => this.runHere(id)); }
  async runHere(id) {
    const s = this.find(id); const a = shape(s);
    if (a.trigger.type !== 'time') throw new HttpError(409, 'This automation starts with a new item. Use the test to try it with a past one.');
    if (this.active(id)) throw new HttpError(409, 'The run before is not finished yet.');
    if (!a.legacy && this.today(s) >= s.maxPerDay) throw new HttpError(409, `The limit of ${s.maxPerDay} runs a day is reached.`);
    await refuseMissing(compile(a).pipeline.stages);
    return { runId: (a.legacy ? this.scheduler.fire(id, 'schedule-now').lastEntry : await this.start(id, { trigger: 'schedule-now' })).runId || null, automation: this.view(s) };
  }
  /** One past email, row or file, in test mode: nothing is sent, published or bought (permissions.js). */
  async test(id) { return this.in(this.find(id), () => this.testHere(id)); }
  async testHere(id) {
    const s = this.find(id); const a = shape(s); const p = this.problem(s);
    if (p && p.code !== 'watch') throw Object.assign(new HttpError(409, p.text), { extra: { code: p.code, fix: p.fix } });
    if (this.runsOf(id).some((r) => r.test && ['running', 'needs_you'].includes(r.status))) throw new HttpError(409, 'A test is running already.');
    await refuseMissing(compile(a).pipeline.stages);
    const item = await this.pastItem(a.trigger); const e = await this.start(id, { trigger: 'automation-test', item, test: true });
    return { runId: e.runId, item: e.item || null, note: 'Nothing is sent, published or bought in a test. Drafts and files can be made.' };
  }
  async pastItem(t) {
    if (t.type === 'time') return null;
    if (t.type === 'gmail') { const [m] = await gmail.search({ label: t.label, max: 1 }); if (!m) throw new HttpError(409, `There is no email with the label "${t.label}" yet. Add the label to one and try again.`); return { type: 'gmail', ...m }; }
    if (t.type === 'sheet') {
      const rows = await sheets.allRows(t.sheet, t.tab); const i = rows.findLastIndex((r, k) => k > 0 && r.some((c) => String(c).trim())); if (i < 1) throw new HttpError(409, `There is no row in "${t.tab}" yet.`);
      return { type: 'sheet', row: i + 1, fields: Object.fromEntries(rows[i].map((c, k) => [String(rows[0][k] || `Column ${k + 1}`), c])) };
    }
    const f = filesIn(t.folder, t.kind).at(-1); if (!f) throw new HttpError(409, 'There is no such file in the folder yet.'); return { type: 'folder', ...f };
  }

  // ---------- what the pages see ----------
  entry(e) {
    const run = e.runId && this.runner.runs.get(e.runId); const waits = run && run.stages.some((x) => ['waiting_approval', 'needs_input'].includes(x.status));
    const status = e.missed ? 'missed' : e.skipped ? 'skipped' : !e.runId ? 'failed' : !run ? 'gone' : run.status === 'needs_you' || waits ? 'waiting' : { done: 'done', failed: 'failed', cancelled: 'stopped' }[run.status] || 'running';
    const text = { missed: e.error, skipped: e.error, gone: 'The project was deleted', waiting: 'Waiting for you', done: 'Done', stopped: 'Stopped', running: 'Running', failed: e.error || run?.stages.find((x) => x.status === 'failed')?.error || 'It did not finish' }[status];
    return { id: run ? run.id : null, at: e.at, finishedAt: run?.finishedAt || null, status, text, test: !!e.test, trigger: e.trigger || null, item: e.item || null, ...(e.missed ? { missed: e.missed } : {}) };
  }
  view(raw) {
    const s = shape(raw); const problem = this.problem(raw); const hist = (raw.history || []); const real = hist.find((e) => !e.test && !e.skipped && !e.missed); const last = real ? this.entry(real) : null;
    const run = last?.id && this.runner.runs.get(last.id); const next = s.enabled && s.trigger.type === 'time' ? nextTimes(s.trigger.cron) : [];
    const live = this.runsOf(s.id).filter((r) => !r.test); const waiting = live.some((r) => r.status === 'needs_you');
    const state = waiting ? 'waiting' : live.some((r) => r.status === 'running') ? 'running' : !s.enabled ? 'off' : problem ? 'problem' : 'on';
    return { id: s.id, workspace: workspaces.of(s), name: s.name, description: s.description || '', enabled: !!s.enabled, legacy: !!s.legacy, trigger: s.trigger, triggerText: triggerText(s.trigger), steps: s.steps, goal: s.goal || '', queue: s.queue || [], maxPerDay: s.maxPerDay ?? null,
      apps: [...new Set([...(['gmail', 'sheet'].includes(s.trigger.type) ? ['google'] : []), ...s.steps.flatMap((x) => (x.apps || []).map((a) => a.id))])],
      state, problem, lastRun: last, project: run ? { id: run.id, title: run.title || s.name } : null,
      nextRun: next.length ? { at: next[0].toISOString(), text: null } : { at: null, text: !s.enabled ? 'Off' : triggerText(s.trigger) }, nextRuns: next.map((d) => d.toISOString()),
      missed: raw.missed || null, pending: (raw.pending || []).map((x) => ({ type: x.type, title: titleOf(x) })), todayCount: this.today(raw), createdAt: s.createdAt || null };
  }
  list() { return this.items.filter((s) => workspaces.of(s) === workspaces.current()).map((s) => this.view(s)); }
  /** To another workspace. It is switched off first when its Google account changes with it, so nothing starts by surprise. */
  move(id, to) {
    const s = this.find(id); const w = workspaces.get(to); if (workspaces.of(s) === w.id) return this.view(s);
    if (this.active(id)) throw new HttpError(409, 'A run of this automation is not finished yet. Try again when it is.');
    const uses = this.view(s).apps.some((a) => ['google', 'zernio'].includes(a)); if (uses) { s.enabled = false; s.pending = []; }
    s.workspace = w.id; this.rearm(s, true); this.persist(); return this.view(s);
  }
  get(id) { return this.view(this.find(id)); }
  runs(id) {
    const s = this.find(id); const seen = new Set((s.history || []).map((e) => e.runId).filter(Boolean));
    const older = this.runsOf(id).filter((r) => !seen.has(r.id)).map((r) => ({ at: r.createdAt, runId: r.id, trigger: r.trigger, test: r.test, item: r.item }));
    return [...(s.history || []), ...older].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 100).map((e) => {
      const run = e.runId && this.runner.runs.get(e.runId); const done = run?.stages.filter((x) => x.status === 'done' && !x.skipped).at(-1); const def = done && run.pipeline.stages.find((x) => x.id === done.id);
      const file = def?.outputs.map((o) => `${done.folder}/${o.file}`).find((f) => fs.existsSync(`${this.runner.runDir(run.id)}/${f}`));
      return { ...this.entry(e), result: done ? { text: done.summary || '', stage: done.id, file: file || null } : null };
    });
  }

  // ---------- starting points and choices ----------
  options() {
    const g = (id) => googleProblem(id);
    const one = (type, name, text, problem = null) => ({ type, name, text, available: !problem, problem });
    const agentsNow = listAgents().filter((a) => !a.error).map((a) => ({ name: a.name, description: a.description || '', apps: a.apps }));
    return { presets: PRESETS, kinds: Object.keys(KINDS), maxPerDay: { default: 10, max: MAX_PER_DAY }, agents: agentsNow, workflows: listPipelines().filter((p) => !p.error).map((p) => ({ id: p.id, name: p.name, problem: p.problems?.[0] || null })),
      googleServices: google.SERVICES.map((x) => ({ id: x.id, name: x.name, problem: x.api ? g(x.id) : null })),
      triggers: [one('time', 'A time', 'At a time you choose, in the time of this computer.'), one('gmail', 'A new email', 'When an email gets a label you choose. Checked every 2 minutes.', g('gmail')),
        one('sheet', 'A new row in a sheet', 'When a row is added to a Google Sheet. Checked every 2 minutes.', g('sheets')), one('folder', 'A new file', 'When a file is put in a folder on this computer.')],
      notes: ['The Studio must be open and the computer awake. A time that was missed is shown and not made up for.'],
      notAvailable: [{ type: 'creator', name: 'A new video from a creator', why: 'There is no free and reliable way to check this yet.' }] };
  }
  ideas() {
    const have = new Set(listAgents().map((a) => a.name)); const flows = new Set(listPipelines().filter((p) => !p.error && !p.problems?.length).map((p) => p.id));
    const step = (agent, name, instructions) => ({ type: 'agent', agent, name, instructions, apps: [], maxMinutes: 10 }); const ok = { type: 'approval', name: 'Wait for your approval' };
    return [
      { id: 'email-to-script', name: 'Turn a brief from email into a script', needs: ['gmail'], description: 'Reads each email with the label "Briefs", writes hooks and a script, and waits for you.', trigger: { type: 'gmail', label: 'Briefs' },
        steps: [step('hook-writer-agent', 'Write three hooks', 'Read the brief from the email and write three hooks for it.'), ok, step('script-writer-agent', 'Write the script', 'Write the script for the brief with the best hook.')] },
      { id: 'sheet-to-script', name: 'Write a script for each new idea', needs: ['sheets'], description: 'Each new row in your ideas sheet becomes a script.', trigger: { type: 'sheet', sheet: '', tab: 'Ideas' }, steps: [step('research-agent', 'Check the facts', 'Research the idea in the row.'), step('script-writer-agent', 'Write the script', 'Write a script from the research.')] },
      { id: 'footage-to-reel', name: 'Edit new footage by itself', needs: [], description: 'A new video in a folder goes through the talking head workflow.', trigger: { type: 'folder', folder: '', kind: 'video' }, steps: [{ type: 'workflow', pipelineId: 'talking-head-reel' }] },
      { id: 'weekly-ideas', name: 'Monday morning ideas', needs: [], description: 'Five ideas for the week, every Monday.', trigger: { type: 'time', cron: '30 8 * * 1' }, goal: 'Five ideas for short videos this week', steps: [step('research-agent', 'Find ideas', 'Find five fresh topics that fit the channel, each with one source.')] },
    ].filter((i) => i.steps.every((x) => x.type === 'approval' || (x.type === 'agent' ? have.has(x.agent) : flows.has(x.pipelineId)))).map(({ needs, ...i }) => {
      const a = needs.map((id) => ({ id: 'google', service: id, name: google.service(id).name, problem: googleProblem(id) }));
      return { id: i.id, name: i.name, description: i.description, triggerText: i.trigger.folder === '' ? 'A new video file in a folder you choose' : i.trigger.sheet === '' ? 'A new row in a sheet you choose' : triggerText(i.trigger), apps: a, ready: a.every((x) => !x.problem),
        automation: { name: i.name, description: i.description, trigger: i.trigger, goal: i.goal || '', steps: i.steps } };
    });
  }
}
