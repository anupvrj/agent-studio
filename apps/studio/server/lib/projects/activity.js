// The Activity page: one row for each piece of agent work, from the ledger of each project. Projects from before the
// ledger, and steps it does not know, come from run.json. Each project's rows are made once and kept until it changes.
import fs from 'node:fs';
import path from 'node:path';
import { HttpError } from '../util.js';
import { entries } from '../ledger.js';
import { nameOf, isAsking } from '../stages.js';
import { stepOf, stepName, defOf } from './map.js';
import { agentTitle, modelName } from './progress.js';
import { agentName } from './store.js';
import * as workspaces from '../workspaces.js';

const RESULT = { ok: 'done', done: 'done', failed: 'failed', stopped: 'stopped', 'time limit': 'failed', 'handed to an agent': 'handed on', cancelled: 'stopped', needs_input: 'asked you' };
const money = (n) => Math.round(n * 1e4) / 1e4;
/** plan: nothing per use. paid: this was really charged. unknown: old runs that did not write it down keep their plan meaning. */
function cost(e, tool) {
  const credits = e.credits || 0; const usd = e.costUsd == null ? null : money(e.costUsd);
  if (tool) return { kind: 'free', usd: 0, credits, text: credits ? `${credits.toLocaleString('en-US')} credits` : 'Free, on this computer' };
  const paid = e.paid ?? (e.billing ? e.billing === 'api' : e.provider === 'openrouter');
  if (!paid) return { kind: 'plan', usd, credits, text: 'In your plan' };
  return { kind: 'paid', usd, credits, text: usd == null ? 'Paid, price unknown' : `$${usd.toFixed(usd < 0.1 ? 3 : 2)}` };
}

export class Activity {
  constructor({ runner, store }) { this.runner = runner; this.store = store; this.cache = new Map(); }
  of(run) {
    const dir = this.runner.runDir(run.id); let st = null; try { st = fs.statSync(path.join(dir, 'ledger.jsonl')); } catch { /* before the ledger */ }
    const mark = `${run.updatedAt}|${run.status}|${st ? `${st.mtimeMs}-${st.size}` : ''}`; const hit = this.cache.get(run.id); if (hit?.mark === mark) return hit.rows;
    const rows = []; const list = st ? entries(dir) : []; const stage = (id) => run.stages.find((s) => s.id === id);
    const row = (s, e, id, more) => { const step = stepOf(run, s.id); const tool = e.kind === 'tool'; return { id: `${run.id}:${id}`, projectId: run.id, stageId: s.id, item: e.item ?? null, name: nameOf(s), step, stepName: stepName(step), agent: tool ? null : agentTitle(agentName(run, s) || defOf(run, s)?.fallbackAgent), kind: tool ? 'tool' : 'agent',
      model: tool ? null : e.used || e.model || null, modelName: tool ? null : modelName(String(e.used || e.model || '').split('/').at(-1)), asked: e.asked || null, provider: tool ? null : e.provider || 'claude', connection: e.connection || null, backupUsed: !!e.backupUsed, backupWhy: e.backupWhy || null, cost: cost(e, tool), href: `/projects/${encodeURIComponent(run.id)}/${step}`, ...more }; };
    list.forEach((e, i) => {
      if (!['session', 'tool'].includes(e.kind)) return; const s = stage(e.stage) || { id: e.stage };
      const end = Date.parse(e.at); rows.push(row(s, e, i, { at: e.ms && end ? new Date(end - e.ms).toISOString() : e.at, endedAt: e.at, ms: e.ms ?? null, result: RESULT[e.status] || e.status || 'done', error: null }));
    });
    const known = new Set(list.map((e) => e.stage));
    for (const s of run.stages) {
      if (s.skipped || s.reused) continue; const def = defOf(run, s); const tool = !!def?.tool && !s.toolFallback;
      const e = { kind: tool ? 'tool' : 'session', provider: s.provider, model: s.models?.[0] || (s.model === 'tool' ? null : s.model), costUsd: s.costUsd || (s.startedAt ? null : 0), billing: s.billing, asked: s.asked, used: s.used, connection: s.connection, paid: s.paid, backupUsed: s.backupUsed ?? s.useFallbackModel, backupWhy: s.backupWhy };
      if (s.status === 'running') rows.push(row(s, e, `${s.id}:now`, { at: s.startedAt || null, endedAt: null, ms: null, result: 'running', error: null }));
      else if (!known.has(s.id) && s.startedAt && s.finishedAt) rows.push(row(s, e, `${s.id}:run`, { at: s.startedAt, endedAt: s.finishedAt, ms: Math.max(0, Date.parse(s.finishedAt) - Date.parse(s.startedAt)), result: isAsking(s) ? 'asked you' : RESULT[s.status] || (['pending', 'waiting_approval', 'blocked'].includes(s.status) ? 'stopped' : s.status), error: s.status === 'failed' && !isAsking(s) ? s.error || null : null }));
    }
    this.cache.set(run.id, { mark, rows }); return rows;
  }
  all() {
    for (const id of this.cache.keys()) if (!this.runner.runs.has(id)) this.cache.delete(id);
    const w = workspaces.current(); const out = []; for (const run of this.runner.runs.values()) if (workspaces.of(run) === w) out.push(...this.of(run));
    return out.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  }
  find({ q = '', project, agent, connection, model, provider, result, cost: kind, step, backup, from, to } = {}) {
    const titles = new Map(this.store.all().filter((p) => p.runId).map((p) => [p.runId, p.title])); const text = String(q).trim().toLowerCase();
    const day = (v, end) => { if (!v) return null; const t = new Date(/^\d{4}-\d\d-\d\d$/.test(v) ? `${v}T${end ? '23:59:59.999' : '00:00:00'}` : v); if (Number.isNaN(+t)) throw new HttpError(400, 'That date is not valid.'); return t.toISOString(); }; const a = day(from); const b = day(to, true);
    return this.all().filter((r) => (!project || r.projectId === project) && (!agent || r.agent?.id === agent) && (!connection || r.connection === connection) && (!provider || r.provider === provider) && (!model || r.modelName === model || r.model === model) && (!result || r.result === result) && (!kind || r.cost.kind === kind) && (!step || r.step === step) && (!backup || r.backupUsed)
      && (!a || r.at >= a) && (!b || r.at <= b) && (!text || `${titles.get(r.projectId) || ''} ${r.name} ${r.agent?.name || ''} ${r.modelName || ''}`.toLowerCase().includes(text))).map((r) => ({ ...r, project: titles.get(r.projectId) || r.projectId }));
  }
  list(q = {}) {
    const l = this.find(q); const size = Math.min(200, Math.max(1, Number(q.limit) || 50)); const pages = Math.max(1, Math.ceil(l.length / size)); const page = Math.min(pages, Math.max(1, Number(q.page) || 1));
    const t = { rows: l.length, ms: 0, paidUsd: 0, paidUnknown: 0, planUsd: 0, credits: 0, failed: 0, backups: 0, running: 0 };
    for (const r of l) { t.ms += r.ms || 0; t.credits += r.cost.credits; if (r.cost.kind === 'paid') { if (r.cost.usd == null) t.paidUnknown += 1; else t.paidUsd += r.cost.usd; } if (r.cost.kind === 'plan') t.planUsd += r.cost.usd || 0; if (r.result === 'failed') t.failed += 1; if (r.result === 'running') t.running += 1; if (r.backupUsed) t.backups += 1; }
    t.paidUsd = money(t.paidUsd); t.planUsd = money(t.planUsd);
    const every = this.all(); const set = (f) => [...new Map(every.map(f).filter(Boolean).map((x) => [x.id ?? x, x])).values()].sort((x, y) => String(x.name ?? x).localeCompare(String(y.name ?? y)));
    return { rows: l.slice((page - 1) * size, page * size), total: l.length, page, pages, limit: size, totals: t, options: { agents: set((r) => r.agent), models: set((r) => r.modelName), connections: set((r) => r.connection), providers: set((r) => r.provider), results: set((r) => r.result) } };
  }
  csv(q) {
    // A cell that starts with = + - @ is a formula for a spreadsheet. A leading quote mark keeps it text.
    const cell = (v) => { let s = v == null ? '' : String(v); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const head = ['Started', 'Ended', 'Project', 'Step', 'Work', 'Scene', 'Agent', 'Model', 'Asked for', 'Connection', 'Minutes', 'Cost', 'Value in USD', 'Credits', 'Result', 'Backup used', 'Why the backup'];
    return `﻿${[head, ...this.find(q).map((r) => [r.at, r.endedAt, r.project, r.stepName, r.name, r.item, r.agent?.name || (r.kind === 'tool' ? 'Script' : ''), r.modelName, r.asked, r.connection || r.provider, r.ms == null ? null : Math.round(r.ms / 6000) / 10, r.cost.text, r.cost.usd, r.cost.credits, r.result, r.backupUsed ? 'yes' : 'no', r.backupWhy])].map((l) => l.map(cell).join(',')).join('\r\n')}\r\n`;
  }
}
