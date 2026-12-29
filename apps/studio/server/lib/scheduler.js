// Scheduled runs: cron expressions in the Mac's local time, kept in .studio/schedules.json.
// The Studio must be running (and the Mac awake) for a schedule to fire. A time that passed meanwhile is written down as
// missed and never made up for. Entries with steps (automations/index.js) live in the same file and use the same clock.
import path from 'node:path';
import { Cron } from 'croner';
import { P, HttpError, readJson, writeJson, rid } from './util.js';
import { getPipeline } from './pipelines.js';
import { Automations } from './automations/index.js';
import * as workspaces from './workspaces.js';

const ALIVE = path.join(P.studio, 'schedules-alive.json'); // when the Studio was last awake
const LATE = 5 * 60000;

export class Scheduler {
  constructor(runner) {
    this.runner = runner;
    this.jobs = new Map();
    this.items = readJson(P.schedules, []) || [];
    this.automations = new Automations(this, runner);
    const was = Date.parse(readJson(ALIVE)?.at); // closed or switched off since then
    if (was) for (const s of this.items) this.noteMissed(s, was, Date.now());
    for (const s of this.items) this.arm(s);
    setInterval(() => this.beat(), 60000).unref?.();
  }

  beat() {
    if (this.items.some((s) => s.enabled)) writeJson(ALIVE, { at: new Date().toISOString() });
    this.automations.tick();
  }

  /** Write down the times between two moments that did not run. */
  noteMissed(s, from, to) {
    const cron = s.trigger ? s.trigger.cron : s.cron; if (!s.enabled || !cron) return 0;
    const times = []; try { const c = new Cron(cron, { paused: true }); let d = new Date(from); while (times.length < 500 && (d = c.nextRun(d)) && d.getTime() < to) times.push(d); c.stop(); } catch { return 0; }
    if (!times.length) return 0;
    const n = times.length; const at = times.at(-1).toISOString();
    s.missed = { count: n, last: at };
    s.history = [{ at, trigger: 'schedule', missed: n, error: `Missed${n > 1 ? ` ${n} times` : ''}: the computer was asleep or the Studio was closed.` }, ...(s.history || [])].slice(0, s.steps ? 50 : 20);
    this.persist(); return n;
  }

  /** The clock rang. After a sleep it rings late: then the time counts as missed. */
  rang(id, due, now = Date.now()) {
    const s = this.get(id);
    if (due && now - due > LATE) { this.noteMissed(s, due - 1000, now); return null; }
    delete s.missed;
    return s.steps ? this.automations.onTime(id) : this.fire(id);
  }

  persist() { writeJson(P.schedules, this.items); }

  arm(s, opts) {
    this.automations.arm(s, opts); // emails, rows and files
    this.jobs.get(s.id)?.stop();
    this.jobs.delete(s.id);
    if (!s.enabled || (s.trigger && s.trigger.type !== 'time')) return;
    try {
      let due = null;
      const job = new Cron(s.trigger?.cron || s.cron, { protect: true }, (j) => { const was = due; due = j.nextRun()?.getTime(); return this.rang(s.id, was); });
      due = job.nextRun()?.getTime();
      this.jobs.set(s.id, job);
    } catch (e) {
      s.error = `Bad schedule: ${e.message}`;
    }
  }

  view(s) {
    const job = this.jobs.get(s.id);
    let next = [];
    let description;
    try {
      const probe = new Cron(s.cron, { paused: true });
      next = s.enabled ? probe.nextRuns(3).map((d) => d.toISOString()) : [];
      description = probe.describe?.();
      probe.stop();
    } catch { /* invalid */ }
    return { ...s, nextRuns: next, description, armed: !!job };
  }

  /** The older page shows what it can show: one workflow at a time. The others are under Automations. */
  list() { return this.items.filter((s) => s.pipelineId && s.cron && workspaces.of(s) === workspaces.current()).map((s) => this.view(s)); }

  get(id) {
    const s = this.items.find((x) => x.id === id);
    if (!s) throw new HttpError(404, 'Schedule not found');
    return s;
  }

  validate(input) {
    try { new Cron(input.cron, { paused: true }).stop(); } catch (e) { throw new HttpError(400, `That schedule is not valid: ${e.message}`); }
    getPipeline(input.pipelineId);
    const queue = (Array.isArray(input.queue) ? input.queue : String(input.queue || '').split('\n')).map((x) => x.trim()).filter(Boolean);
    if (!String(input.goal || '').trim() && !queue.length) throw new HttpError(400, 'Give a goal, or a queue of goals to take one by one.');
    return {
      name: String(input.name || '').trim() || input.pipelineId,
      pipelineId: input.pipelineId, cron: String(input.cron).trim(),
      goal: String(input.goal || '').trim(), queue, enabled: input.enabled !== false,
    };
  }

  create(input) {
    const s = { id: `sch-${rid(6)}`, ...this.validate(input), workspace: workspaces.current(), createdAt: new Date().toISOString(), history: [] };
    this.items.push(s); this.arm(s); this.persist();
    return this.view(s);
  }

  update(id, input) {
    const s = this.get(id);
    if (s.steps && !s.pipelineId) throw new HttpError(409, 'Change this one on the Automations page.');
    Object.assign(s, this.validate({ ...s, ...input }));
    if (s.steps) { s.trigger = { type: 'time', cron: s.cron }; s.steps = [{ ...s.steps[0], pipelineId: s.pipelineId }]; }
    delete s.error;
    this.arm(s); this.persist();
    return this.view(s);
  }

  remove(id) {
    this.get(id);
    this.jobs.get(id)?.stop(); this.jobs.delete(id);
    this.items = this.items.filter((x) => x.id !== id);
    this.persist();
    return { ok: true };
  }

  /** Start the schedule's pipeline now. Takes the next queued goal first, else the fixed goal. */
  fire(id, trigger = 'schedule') {
    const s = this.get(id);
    if (s.steps) return this.automations.run(id).then(() => ({ ...this.view(s), lastEntry: s.history[0] }));
    const goal = s.queue?.length ? s.queue[0] : s.goal;
    const entry = { at: new Date().toISOString(), trigger };
    try {
      if (!goal) throw new Error('No goal left in the queue.');
      const run = this.runner.start({ pipelineId: s.pipelineId, goal, trigger, scheduleId: s.id, workspace: workspaces.of(s), autoApprove: true });
      if (s.queue?.length) s.queue.shift();
      entry.runId = run.id;
      s.lastRunId = run.id;
    } catch (e) {
      entry.error = e.message;
    }
    s.lastRunAt = entry.at;
    s.history = [entry, ...(s.history || [])].slice(0, 20);
    this.persist();
    return { ...this.view(s), lastEntry: entry };
  }
}
