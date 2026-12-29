// The cost record of a run: one line per piece of work, in projects/<run>/ledger.jsonl. Every provider's usage is
// written in the same shape. Nothing is ever rewritten, so work that was stopped, failed or redone stays counted.
//   { at, stage, item?, kind: session | tool | reused, provider, connection?, asked?, used?, backupUsed?, backupWhy?, paid?, model, status, ms, usage, costUsd, billing?, estimated?, credits?, savedUsd? }
// costUsd is null when a provider reports tokens but no price. It is never guessed as 0.
// costUsd is the value at API prices. billing says who pays: 'plan' (nothing per use) or 'api' (costUsd was really charged).
import fs from 'node:fs';
import path from 'node:path';
import { MODELS } from './models.js';
import { P, readJson } from './util.js';

const fileOf = (runDir) => path.join(runDir, 'ledger.jsonl');

export function add(runDir, entry) {
  fs.mkdirSync(runDir, { recursive: true });
  fs.appendFileSync(fileOf(runDir), `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`);
}

export function entries(runDir) {
  let text = ''; try { text = fs.readFileSync(fileOf(runDir), 'utf8'); } catch { return []; }
  return text.split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}

/** List-price estimate for a session that ended before it could report its cost. null when the model is unknown. */
export function estimate(model, u) {
  const m = MODELS.find((x) => x.id === model) || MODELS.find((x) => x.family.toLowerCase() === model && !x.older);
  if (!m || !u) return null;
  const read = m.cacheRead ?? m.input * 0.1;
  return ((u.input || 0) * m.input + (u.cacheWrite || 0) * m.input * 1.25 + (u.cacheRead || 0) * read + (u.output || 0) * m.output) / 1e6;
}

/** Was this charged per use? Lines from before `billing` existed ran on the plan, except OpenRouter. */
export const charged = (e) => (e.billing ? e.billing === 'api' : e.provider === 'openrouter');

const blank = () => ({ sessions: 0, costUsd: 0, paidUsd: 0, paidUnknown: 0, valueUnknown: 0, plans: [], unpriced: 0, estimated: 0, ms: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, credits: 0, reused: 0, savedUsd: 0 });
function sum(t, e) {
  if (e.kind === 'reused') { t.reused += 1; t.savedUsd += e.savedUsd || 0; return; }
  if (e.kind === 'session') t.sessions += 1;
  if (e.costUsd == null) t.unpriced += 1; else t.costUsd += e.costUsd;
  const used = e.usage?.input || e.usage?.output;
  if (used && e.costUsd == null) t.valueUnknown += 1;
  if (used && !charged(e) && !t.plans.includes(e.provider || 'claude')) t.plans.push(e.provider || 'claude');
  if (charged(e)) { if (e.costUsd != null) t.paidUsd += e.costUsd; else if (used) t.paidUnknown += 1; }
  if (e.estimated) t.estimated += 1;
  t.ms += e.ms || 0; t.credits += e.credits || 0;
  for (const k of ['input', 'output', 'cacheRead', 'cacheWrite']) t[k] += e.usage?.[k] || 0;
}

/** Entries plus totals for the run, and by step, provider and model. */
export function report(runDir) {
  const list = entries(runDir);
  const out = { total: blank(), stages: {}, providers: {}, models: {}, entries: list };
  for (const e of list) {
    sum(out.total, e); sum(out.stages[e.stage] ||= blank(), e);
    if (e.provider) sum(out.providers[e.provider] ||= blank(), e);
    if (e.kind === 'session') sum(out.models[e.model || 'default'] ||= blank(), e);
  }
  return out;
}

/** Generation credits a step has spent so far, from the spend.json it keeps in its folder (ElevenLabs and so on). */
export function creditsIn(dir) {
  try { return Number(JSON.parse(fs.readFileSync(path.join(dir, 'spend.json'), 'utf8')).credits) || 0; } catch { return 0; }
}

const seen = new Map(); // file -> { mark, month, usd, unknown }
/** What was charged per use this month, in every run and comparison: { usd, unknown }. `unknown` counts paid sessions that
 *  reported no price (the OpenAI API reports only tokens), so the real sum can be higher. `only(projectId)`: just some projects. */
export function paidThisMonth(now = new Date(), only = null) {
  const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString(); const out = { usd: 0, unknown: 0 };
  const dirs = (d) => { try { return fs.readdirSync(d); } catch { return []; } };
  const count = (file, read) => {
    let mark; try { const st = fs.statSync(file); if (st.mtime.toISOString() < from) return; mark = `${from} ${st.mtimeMs} ${st.size}`; } catch { return; }
    let x = seen.get(file);
    if (x?.mark !== mark) { x = { mark, usd: 0, unknown: 0 }; for (const c of read()) { if (c.costUsd != null) x.usd += c.costUsd; else if (c.used) x.unknown += 1; } seen.set(file, x); }
    out.usd += x.usd; out.unknown += x.unknown;
  };
  for (const d of dirs(P.projects)) if (!only || only(d)) count(fileOf(path.join(P.projects, d)), () => entries(path.join(P.projects, d)).filter((e) => e.kind === 'session' && e.at >= from && charged(e)).map((e) => ({ costUsd: e.costUsd, used: e.usage?.input || e.usage?.output })));
  if (!only) for (const d of dirs(path.join(P.studio, 'compare'))) {
    const dir = path.join(P.studio, 'compare', d);
    count(path.join(dir, 'hidden', 'mapping.json'), () => ((readJson(path.join(dir, 'compare.json'))?.createdAt || '') >= from ? Object.values(readJson(path.join(dir, 'hidden', 'mapping.json')) || {}).filter((m) => m.paid).map((m) => ({ costUsd: m.costUsd, used: m.usage?.input || m.usage?.output })) : []));
  }
  return out;
}
