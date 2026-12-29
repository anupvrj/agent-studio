import os from 'node:os';
// Runs pipelines. Each stage is one headless agent session (Claude Code, or Codex/Gemini through their own CLI; see
// sessions.js), a script, or one session per item (steps.js). Finished work is kept in versions (history.js).
// Sessions are // started in the suite folder so the project's .claude/agents and .claude/skills load.
// Every stage writes into its own folder in projects/<run>/, and hands files on to the next.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { P, HttpError, readJson, writeJson, rid, sha, slugify, crashLine } from './util.js';
import { getPipeline, topoOrder, normalizePipeline } from './pipelines.js';
import { getAgent } from './agents.js';
import { renderRules } from './rules.js';
import { launchTool, launchFanOut, addUsage, inputPaths } from './steps.js';
import * as providers from './providers.js';
import { costText } from '../../lib/cost.js';
import { startSession, takePlace, hasRoom, onFree } from './sessions.js';
import { decide, ANSWERS, sessionHome, costLine } from './turns.js';
import { choicesFor } from './choice.js';
import * as connections from './connections.js';
import { modelFor, stageInputs, withNotes } from './inputs.js';
import * as history from './history.js';
import * as versions from './versions.js';
import * as ledger from './ledger.js';
import * as approvals from './approvals.js';
import { limitsFor, creditApps, creditAmount, usesCredits } from './limits.js';
import * as away from './away.js';
import { gateInfo, saysOk, isAsking, waitsForA, isRender, isCheck, findVideo, isNetworkError, RETRY_DELAYS, setAsideHandoff, nameOf, asText, readHandoff, questionsOf } from './stages.js';
import * as layout from './layout-check.js';
import * as given from './given.js';
import * as asks from './questions.js';
import * as workspaces from './workspaces.js';
import * as lessons from './lessons.js';
import * as settings from './settings.js';

// HyperFrames needs Node 22.19+. Put the newest installed Node first on PATH for stage sessions.
function pickNodePath() {
  const base = path.join(os.homedir(), '.nvm', 'versions', 'node');
  const ver = (v) => v.replace(/^v/, '').split('.').map(Number);
  const ok = (v) => { const [a, b] = ver(v); return a > 22 || (a === 22 && b >= 19); };
  let dirs = [];
  try { dirs = fs.readdirSync(base).filter(ok).sort((x, y) => { const a = ver(x), b = ver(y); return b[0] - a[0] || b[1] - a[1] || b[2] - a[2]; }); } catch { /* no nvm */ }
  const extra = dirs.length ? [path.join(base, dirs[0], 'bin')] : [];
  if (!extra.length && !ok(process.version) && fs.existsSync('/opt/homebrew/bin/node')) extra.push('/opt/homebrew/bin');
  return [...extra, process.env.PATH].join(path.delimiter);
}
// Tools the Studio installs for agents (for example Demucs) live in .studio/tools/<name>/bin.
const toolBins = () => { try { return fs.readdirSync(path.join(P.studio, 'tools')).map((t) => path.join(P.studio, 'tools', t, 'bin')).filter((d) => fs.existsSync(d)); } catch { return []; } };
/** How many times a failed check (validate) sends fixes back to the owner agents before the run stops for the user. */
const STAGE_MAX_MINUTES = { validate: 3 }; // The user: the check is high level and never runs longer than 3 minutes
const AUTO_FIX_ROUNDS = 1; // The user's quota: one automatic fix round, then the user decides
// The Python with the talking-head packages comes first (install.js), so `python3` in a step finds them.
const FOOTAGE = path.join(P.studio, 'tools', 'python', 'bin');
const stepPath = () => { const l = toolBins(); return [...(l.includes(FOOTAGE) ? [FOOTAGE] : []), pickNodePath(), ...l.filter((d) => d !== FOOTAGE)].join(path.delimiter); };
export let NODE_PATH = stepPath();
/** After something was installed. */
export const newPath = () => { NODE_PATH = stepPath(); };

const MAX_MEMORY_LOG = 4000;

const short = (s, n = 220) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
};

const pad = (n) => String(n).padStart(2, '0');

export const PROJECT_FOLDERS = [
  { name: 'raw-footage', what: "the user's own material: recorded video, screen recordings, screenshots. May be empty." },
  { name: 'reference', what: 'Videos to learn from and their breakdown: source/, frames/, audio/, breakdown.md, hooks.md, style-guide.md.' },
  { name: 'components', what: 'Reusable HyperFrames components built for this video (titles, cards, lower thirds, clippings).' },
  { name: 'sounds-music', what: 'Music beds, sound effects and the voice-over files.' },
  { name: 'assets', what: 'Downloaded stock images, footage, news sources, logos and icons, with assets/LICENSES.md.' },
];

/** A project keeps the models its steps have: a model chosen in the workflow, or on one project's page, never moves to another project. */
function keepModels(fresh, now) {
  const own = new Map(now.stages.map((s) => [s.id, s]));
  return { ...fresh, stages: fresh.stages.map((s) => {
    const o = own.get(s.id); if (!o) return s;
    const { modelRef, backupRef, model, fallback, ...rest } = s;
    return { ...rest, ...Object.fromEntries(['modelRef', 'backupRef', 'model', 'fallback'].filter((k) => o[k] !== undefined).map((k) => [k, o[k]])) };
  }) };
}
const ps = (pid, what) => execFileSync('ps', ['-p', String(pid), '-o', `${what}=`], { encoding: 'utf8' }).trim();
const folderOf = (pid) => fs.realpathSync(fs.existsSync(`/proc/${pid}/cwd`) ? `/proc/${pid}/cwd`
  : execFileSync('lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').find((l) => l.startsWith('n')).slice(1));
/**
 * End an agent process left over from before a restart, so a resumed stage never runs twice. The number comes from a file,
 * and that file may be a copy of another Studio's project: only a process that works in this very folder, and that no
 * running Studio looks after, is ended. When any of that can not be read, it is left alone.
 */
export function killStale(pid) {
  if (!Number.isInteger(pid) || pid < 2) return false;
  try {
    const cmd = ps(pid, 'command');
    if (!((/claude|fake-agent/.test(cmd) && /--agent/.test(cmd)) || /codex.* exec --json/.test(cmd))) return false;
    if (folderOf(pid) !== fs.realpathSync(P.root)) return false;
    const parent = Number(ps(pid, 'ppid'));
    if (parent > 1 && /\bserver\.js\b/.test(ps(parent, 'command'))) return false;
    process.kill(pid, 'SIGTERM'); return true;
  } catch { return false; /* already gone, or not ours to judge */ }
}

/** The program did not fail by itself: something else on the computer ended it. */
const stoppedBy = (code) => [130, 137, 143].includes(code);
const LEAFY = new Set(['thumbnails']);
const iso = (ms = Date.now()) => new Date(ms).toISOString();
/** The step picks up its own session. Without one it starts again; a step with one session per item knows by itself which are left. */
const pickUp = (s) => { s.resumeSession = s.sessionId || null; if (!s.resumeSession && s.forced && s.kind !== 'fanout') s.force = true; };
export class Runner extends EventEmitter {
  constructor() {
    super();
    this.runs = new Map();
    this.procs = new Map();
    this.logs = new Map();
    this.timers = new Map(); // waiting network retries, by run/stage
    this.load();
    this.lastLook = Date.now(); setInterval(() => { this.lookAgain().catch((e) => console.error('look again', e.message)); }, away.CHECK_MS).unref?.();
    // A session ended somewhere: steps that waited for room on this computer can start.
    onFree(() => { for (const run of this.runs.values()) if (run.status === 'running' && run.stages.some((s) => s.waitsForRoom)) this.tick(run); });
  }

  runDir(id) { return path.join(P.projects, id); }

  load() {
    let dirs = [];
    try { dirs = fs.readdirSync(P.projects); } catch { return; }
    for (const d of dirs) {
      const r = readJson(path.join(P.projects, d, 'run.json'));
      if (!r?.id || !r.stages) continue;
      for (const s of r.stages) for (const x of [s, ...(Array.isArray(s.items) ? s.items : [])]) if (x?.summary && typeof x.summary !== 'string') x.summary = asText(x.summary); // written as a list by an agent
      if (['running', 'queued'].includes(r.status) || r.stages.some((s) => s.status === 'running')) {
        // The Studio stopped mid-run. Pick the run up again: each stage that was running continues its own
        // Claude Code session (--resume) where it left off, and the rest of the pipeline carries on.
        for (const s of r.stages) {
          if (s.status !== 'running') continue;
          killStale(s.pid);
          for (const it of Object.values(s.itemRun || {})) { killStale(it.pid); delete it.pid; }
          delete s.pid; const lately = (s.restarts || []).filter((t) => Date.now() - Date.parse(t) < 1800000); const paid = usesCredits(r, s);
          // Cut off in the middle of something that costs credits, or again and again: it waits for a press on Continue.
          if (paid || lately.length >= 3) { s.status = 'cancelled'; s.stoppedWhileRunning = true; s.away = { kind: 'restart', since: iso(), paid: paid || undefined, gaveUp: true }; delete s.restarts; continue; }
          s.status = 'pending'; pickUp(s); s.restarts = [...lately, iso()];
        }
        r.status = 'running'; r.resumedAt = new Date().toISOString();
        writeJson(path.join(P.projects, d, 'run.json'), r);
        this.toResume = [...(this.toResume || []), r.id];
      }
      this.runs.set(r.id, r);
    }
    // Wait a moment so the API and chats are listening before stages start again.
    setTimeout(() => {
      for (const id of this.toResume || []) {
        const run = this.runs.get(id);
        if (!run) continue;
        this.log(run, { kind: 'info', text: 'The Studio restarted. Carrying on from where this run stopped.' });
        this.tick(run);
      }
      this.toResume = [];
    }, 1500).unref?.();
  }

  /** Continue a stopped or interrupted run: stopped stages pick up their own session again. */
  resume(id) {
    const run = this.get(id);
    if (run.stages.some((s) => s.status === 'running')) throw new HttpError(409, 'This run is still working.');
    let any = false;
    for (const s of run.stages) {
      if (s.waiting) { this.unwait(s); any = true; continue; }
      if (['cancelled', 'blocked'].includes(s.status) || (s.status === 'failed' && (s.signedOut || /Studio stopped/.test(s.error || '')))) {
        if (s.stoppedWhileRunning || /Studio stopped/.test(s.error || '')) pickUp(s);
        delete s.stoppedWhileRunning; delete s.error; delete s.offline; delete s.away; delete s.awayRounds;
        s.status = 'pending'; any = true;
      }
    }
    if (!any && !['interrupted', 'cancelled'].includes(run.status)) throw new HttpError(400, 'Nothing to continue.');
    this.restoreRender(run);
    run.status = 'running'; delete run.finishedAt;
    this.log(run, { kind: 'info', text: 'Continuing the run.' });
    this.save(run);
    this.tick(run);
    return run;
  }

  /** Typical minutes per step id, from finished steps of earlier runs (median), for the chat's time estimates. */
  stageTimes() {
    const by = {};
    for (const run of this.runs.values()) for (const s of run.stages) {
      if (s.status !== 'done' || s.skipped || !s.startedAt || !s.finishedAt) continue;
      const m = (Date.parse(s.finishedAt) - Date.parse(s.startedAt)) / 60000;
      if (m > 0.05 && m < 120) (by[s.id] = by[s.id] || []).push(m);
    }
    const out = {};
    for (const [id, l] of Object.entries(by)) { l.sort((x, y) => x - y); out[id] = { min: Math.round(l[Math.floor(l.length / 2)] * 10) / 10, n: l.length }; }
    return out;
  }

  /** Agent usage in the last 5 hours (the window Claude plans limit), at API list prices, from finished steps. */
  windowUsage(hours = 5) {
    const since = Date.now() - hours * 3600e3; let usd = 0, steps = 0;
    for (const run of this.runs.values()) for (const s of run.stages) {
      if (s.finishedAt && Date.parse(s.finishedAt) >= since && s.costUsd && !(s.paid ?? s.provider === 'openrouter')) { usd += s.costUsd; steps += 1; }
    }
    return { hours, usd: Math.round(usd * 100) / 100, steps, warnAt: 35 };
  }

  list() {
    return [...this.runs.values()].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .map(({ pipeline, ...r }) => ({ ...r, pipelineName: pipeline?.name, stageCount: r.stages.length }));
  }

  /** Enough for lists and counts. The full list holds every step of every project. */
  short() {
    return [...this.runs.values()].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .map((r) => ({ id: r.id, title: r.title, pipelineId: r.pipelineId, pipelineName: r.pipeline?.name, status: r.status, trigger: r.trigger, workspace: workspaces.of(r), createdAt: r.createdAt, updatedAt: r.updatedAt, finishedAt: r.finishedAt, done: r.stages.filter((s) => s.status === 'done').map((s) => s.id) }));
  }

  get(id) {
    const r = this.runs.get(id);
    if (!r) throw new HttpError(404, `Run not found: ${id}`);
    return r;
  }

  getLog(id) {
    if (!this.logs.has(id)) {
      const f = path.join(this.runDir(id), 'logs', 'run.jsonl');
      const lines = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean) : [];
      this.logs.set(id, lines.slice(-MAX_MEMORY_LOG).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean));
    }
    return this.logs.get(id);
  }

  log(run, entry) {
    const e = { t: new Date().toISOString(), ...entry };
    const arr = this.getLog(run.id);
    e.seq = (arr.at(-1)?.seq ?? 0) + 1;
    arr.push(e);
    if (arr.length > MAX_MEMORY_LOG) arr.splice(0, arr.length - MAX_MEMORY_LOG);
    fs.mkdirSync(path.join(this.runDir(run.id), 'logs'), { recursive: true });
    fs.appendFileSync(path.join(this.runDir(run.id), 'logs', 'run.jsonl'), `${JSON.stringify(e)}\n`);
    this.emit('log', run.id, e);
  }

  save(run) {
    run.updatedAt = new Date().toISOString();
    writeJson(path.join(this.runDir(run.id), 'run.json'), run);
    this.emit('run', run);
  }

  /** Start a pipeline run. `pipelineOverride` lets "test this agent" run a one-stage pipeline. */
  start({ pipelineId, goal, trigger = 'manual', scheduleId, pipelineOverride, autoApprove = false, chatId, title , prepare, userScript, hasReference, style, skills, extra, workspace }) {
    const pipeline = pipelineOverride ? normalizePipeline(pipelineOverride) : getPipeline(pipelineId);
    const problems = pipelineOverride ? [] : pipeline.problems;
    if (problems?.length) throw new HttpError(400, `Fix the pipeline first:\n${problems.join('\n')}`);
    if (!String(goal || '').trim()) throw new HttpError(400, `Enter the ${pipeline.input?.label || 'goal'} for this run.`);
    const now = new Date();
    const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
    const id = `${stamp}-${slugify(pipeline.id).slice(0, 30)}-${rid(4)}`;
    const ordered = topoOrder(pipeline);
    const run = {
      id, pipelineId: pipeline.id, goal: String(goal).trim(), trigger, scheduleId: scheduleId || undefined,
      autoApprove: !!autoApprove || undefined, chatId: chatId || undefined, title: title || undefined,
      workspace: workspaces.has(workspace) ? workspace : workspaces.current(),
      status: 'running', createdAt: now.toISOString(), startedAt: now.toISOString(), costUsd: 0,
      pipeline,
      stages: ordered.map((s, i) => ({
        id: s.id, agent: s.agent, folder: `${pad(i + 1)}-${s.id}`, needs: s.needs, gate: s.gate,
        status: 'pending', costUsd: 0,
      })),
    };
    // Even in autonomous chat runs the user approves the two steps that matter: the script before the voice (it spends
    // ElevenLabs credits) and the look before the scenes are built. The audio gate approves itself there.
    if (trigger === 'chat-auto') run.keepGates = ['voice', 'storyboard', 'retime', 'install'];
    if (extra) Object.assign(run, extra); // automations: automationId, test, keepGates
    if (style) this.applyStyle(run, style);
    if (skills?.length) this.useSkills(run, skills);
    if (userScript) this.useUserScript(run, userScript, hasReference);
    if (hasReference === false) this.noReference(run);
    fs.mkdirSync(path.join(this.runDir(id), '00-brief'), { recursive: true });
    // Every run is a video project with the same shared folders, so agents always know where things live.
    for (const d of PROJECT_FOLDERS) fs.mkdirSync(path.join(this.runDir(id), d.name), { recursive: true });
    if (prepare) run.goal = prepare(this.runDir(id), run.goal) || run.goal;
    fs.writeFileSync(path.join(this.runDir(id), 'PROJECT.md'), `# ${title || pipeline.name}\n\n${PROJECT_FOLDERS.map((d) => `- **${d.name}/**: ${d.what}`).join('\n')}\n\nStage folders (01-..., 02-...) hold each step's notes and handoff.json.\n`);
    fs.writeFileSync(path.join(this.runDir(id), '00-brief', 'brief.md'),
      `# Run brief\n\n- Pipeline: ${pipeline.name} (${pipeline.id})\n- Started: ${now.toString()}\n- Trigger: ${trigger}\n\n## ${pipeline.input?.label || 'Goal'}\n\n${run.goal}\n`);
    this.runs.set(id, run);
    this.logs.set(id, []);
    this.log(run, { kind: 'info', text: `Run started (${trigger}) · pipeline "${pipeline.name}" · ${run.stages.length} stages` });
    this.save(run);
    this.tick(run);
    return run;
  }

  tick(run) {
    if (!['running'].includes(run.status)) return;
    const st = (id) => run.stages.find((s) => s.id === id);
    const running = run.stages.filter((s) => s.status === 'running').length;
    let slots = (run.pipeline.concurrency || 2) - running;
    let retrying = false;
    for (const s of run.stages) {
      if (s.status !== 'pending') continue;
      const deps = s.needs.map(st);
      // A failed check never costs the user the video: the render goes ahead, and the result says what the check found.
      const past = (d) => d.status === 'done' || (d.status === 'failed' && isRender(s) && isCheck(run, d));
      if (deps.some((d) => d && ['failed', 'cancelled', 'rejected', 'blocked'].includes(d.status) && !past(d))) {
        s.status = 'blocked'; s.error = 'An earlier stage did not finish.'; continue;
      }
      // A stage that asked the user something (needs_input) holds back only the stages after it.
      if (!deps.every((d) => !d || past(d))) continue;
      if (s.retryAt) {
        const wait = Date.parse(s.retryAt) - Date.now();
        if (wait > 0) { this.armRetry(run, s, wait); retrying = true; continue; }
        delete s.retryAt;
      }
      // Skipped on purpose (for example research when the user gave the script): it never runs, and counts as done once its inputs are.
      if (s.skipped) { s.status = 'done'; s.finishedAt = new Date().toISOString(); this.log(run, { stage: s.id, kind: 'info', text: s.summary || `Skipped "${s.id}".` }); continue; }
      // Nothing it uses has changed since an earlier version: that version stands, and nobody has to approve anything again.
      const wait = this.pickModel(run, s);
      if (history.reuse(this, run, s)) continue;
      // An approval holds for the versions the user saw. If that work changed since, the gate asks again.
      if (s.approvedAt && s.approvedFor && Object.entries(s.approvedFor).some(([k, v]) => st(k)?.vers?.current !== v)) {
        delete s.approvedAt; delete s.approvedFor;
        this.log(run, { stage: s.id, kind: 'gate', text: `What you approved for "${s.id}" has changed since, so I ask again.` });
      }
      if (s.gate === 'approval' && !s.approvedAt && run.autoApprove && !(run.keepGates || []).includes(s.id)) {
        s.approvedAt = new Date().toISOString();
        this.log(run, { stage: s.id, kind: 'gate', text: `Auto-approved "${s.id}" (autonomous run)` });
      }
      if (s.gate === 'approval' && !s.approvedAt) {
        if (s.status !== 'waiting_approval') {
          s.status = 'waiting_approval';
          s.gateInfo = gateInfo(run, s);
          this.log(run, { stage: s.id, kind: 'gate', text: `Waiting for you to approve ${s.gateInfo.what}. Then "${s.id}" runs.` });
        }
        continue;
      }
      if (wait) { this.waitFor(run, s, wait); continue; }
      if (approvals.beforeStep(this, run, s, creditApps(run, s), creditAmount(run, s))) continue; // it may use credits: ask first
      if (slots <= 0) continue;
      const room = this.roomFor(run, s);
      if (!room) { s.waitsForRoom = true; continue; }
      delete s.waitsForRoom;
      slots -= 1;
      const bad = deps.filter((d) => d?.status === 'failed');
      if (bad.length) this.log(run, { stage: s.id, kind: 'info', text: `The ${bad.map(nameOf).join(', ')} step did not pass, but I render anyway so you have a video to look at.` });
      this.launch(run, s);
    }
    const active = retrying || run.stages.some((s) => ['running'].includes(s.status));
    const waiting = run.stages.some(waitsForA);
    const pending = run.stages.some((s) => s.status === 'pending');
    if (!active && !pending) {
      if (waiting) run.status = 'needs_you';
      else {
        const bad = run.stages.some((s) => ['failed', 'blocked', 'rejected', 'cancelled'].includes(s.status));
        const held = bad && run.stages.some((s) => s.away) && !run.stages.some((s) => ['failed', 'rejected'].includes(s.status));
        run.status = held ? 'cancelled' : bad ? 'failed' : 'done';
        run.finishedAt = new Date().toISOString();
        this.log(run, { kind: held ? 'info' : bad ? 'error' : 'result', text: held ? this.holdText(run) : bad ? `Run stopped: a stage did not finish. Fix it, then press Retry.${run.video ? ' The rendered video is ready to watch and download.' : ''}` : `Run finished · ${costText(run, providers.planName())}` });
      }
    } else if (waiting && !active && !run.stages.some((s) => s.status === 'pending' && s.waitsForRoom)) {
      run.status = 'needs_you';
    }
    if (run.status !== 'running') history.markStale(this, run);
    this.save(run);
  }

  /** Wake the run up again when a waiting network retry is due. */
  armRetry(run, s, wait) {
    const key = `${run.id}/${s.id}`;
    if (this.timers.has(key)) return;
    this.timers.set(key, setTimeout(() => { this.timers.delete(key); this.tick(run); }, wait + 5));
  }

  disarmRetry(run, s) {
    const key = `${run.id}/${s.id}`;
    clearTimeout(this.timers.get(key)); this.timers.delete(key); delete s.retryAt;
  }

  /** A dropped connection is not the user's problem: try again by itself, a few times, waiting longer each time and carrying on
   *  in the same session. Returns false when the retries are used up. */
  retryLater(run, s, why) {
    const n = s.netRetries || 0;
    if (n >= RETRY_DELAYS.length) return false;
    s.netRetries = n + 1;
    s.status = 'pending'; s.retryAt = new Date(Date.now() + RETRY_DELAYS[n]).toISOString();
    s.resumeSession = s.sessionId || null; s.resumeWhy = 'network';
    delete s.error;
    this.log(run, { stage: s.id, kind: 'info', text: `The connection dropped (${short(why, 160)}). Trying "${s.id}" again in ${Math.round(RETRY_DELAYS[n] / 1000)} s (${n + 1} of ${RETRY_DELAYS.length}).` });
    return true;
  }

  /**
   * The internet, or the room in the plan, is away: the step is put on hold, not failed. It carries on by itself in its own
   * session when that is back (lookAgain), a few times; `paid` = it could use credits again, so only a press on Continue does.
   */
  hold(run, s, why, { kind = 'internet', until, off, paid = usesCredits(run, s) } = {}) {
    const n = s.awayRounds || 0; this.disarmRetry(run, s);
    s.status = 'cancelled'; s.stoppedWhileRunning = true; if (kind === 'internet') s.offline = iso();
    s.away = { kind, since: iso(), next: iso(until || Date.now() + away.ROUND_MS * (n + 1)), off: off || undefined, paid: paid || undefined, gaveUp: paid || n >= away.ROUNDS || undefined };
    delete s.netRetries; delete s.error;
    this.log(run, { stage: s.id, kind: 'info', text: `${kind === 'limit' ? 'The plan has no room left' : 'The connection dropped'} (${short(why, 160)}), so "${s.id}" is on hold. What is done is kept.` });
  }
  holdText(run) {
    const l = run.stages.filter((s) => s.away).map((s) => s.away); const a = l.find((x) => x.gaveUp) || l[0];
    return a.gaveUp ? 'On hold. Press Continue to go on.' : a.kind === 'limit' ? 'On hold until the plan has room again. It goes on by itself.' : 'On hold until the internet is back. It goes on by itself.';
  }

  /** A connection dropped just now. Without any internet there is no point in trying again: wait for it instead. */
  async noInternet(run, s, why) {
    if (await away.online()) return;
    if (s.status !== 'pending' || !s.retryAt) return; // stopped, or it started again
    this.hold(run, s, why, { off: true }); this.save(run); this.tick(run);
  }

  /** Every few seconds: did the computer sleep, and can a step on hold go on? */
  async lookAgain(now = Date.now()) {
    const gap = now - this.lastLook; this.lastLook = now;
    if (gap > away.CHECK_MS + away.ASLEEP_MS) this.woke(gap);
    const waits = (s) => s.status === 'cancelled' && s.away && !s.away.gaveUp;
    if (this.looking || ![...this.runs.values()].some((r) => r.stages.some(waits))) return;
    this.looking = true;
    try {
      const on = await away.online();
      for (const run of this.runs.values()) {
        const l = run.stages.filter(waits); if (!l.length) continue;
        if (!on) { for (const s of l) if (s.away.kind === 'internet' && !s.away.off) { s.away.off = true; this.save(run); } continue; }
        const ready = l.filter((s) => (s.away.kind === 'internet' && s.away.off) || Date.now() >= Date.parse(s.away.next)); if (ready.length) this.carryOn(run, ready);
      }
    } finally { this.looking = false; }
  }
  carryOn(run, l) {
    for (const s of l) {
      const { kind } = s.away; s.awayRounds = (s.awayRounds || 0) + 1; delete s.away; delete s.offline; delete s.stoppedWhileRunning;
      pickUp(s); s.resumeWhy = kind === 'limit' ? 'limit' : 'network'; s.status = 'pending';
      this.log(run, { stage: s.id, kind: 'info', text: `${kind === 'limit' ? 'Looking if the plan has room again' : 'The internet is back'}. "${s.id}" carries on by itself.` });
    }
    for (const s of run.stages) if (s.status === 'blocked') { s.status = 'pending'; delete s.error; }
    run.status = 'running'; delete run.finishedAt; this.save(run); this.tick(run);
  }
  /** The computer slept. Sessions that lost their connection end by themselves and are tried again; waits that are over start now. */
  woke(gap) {
    for (const run of this.runs.values()) {
      if (run.status !== 'running') continue;
      this.log(run, { kind: 'info', text: `The computer was asleep for about ${Math.max(1, Math.round(gap / 60000))} min. Carrying on.` });
      for (const s of run.stages) { const k = `${run.id}/${s.id}`; if (this.timers.has(k)) { clearTimeout(this.timers.get(k)); this.timers.delete(k); } }
      this.tick(run);
    }
  }

  /** Remember the video a render stage made, so every page can link to it whatever happens to the later steps. */
  noteVideo(run, s) {
    const v = findVideo(path.join(this.runDir(run.id), s.folder), s.attemptAt);
    if (v) run.video = { stage: s.id, file: v.file, size: v.size, at: s.finishedAt || new Date().toISOString() };
    return v;
  }

  /** Notes the user added that this stage's session has not been given yet. */
  newNotes(s) {
    const sent = new Set(s.sentNotes || []);
    return (s.notes || []).filter((n) => !sent.has(sha(n)));
  }

  buildPrompt(run, s) {
    const p = run.pipeline;
    const def = p.stages.find((x) => x.id === s.id);
    const dir = path.join(this.runDir(run.id), s.folder);
    const lines = [];
    lines.push(`You are running stage "${s.id}" of the pipeline "${p.name}" (run ${run.id}).`);
    lines.push('', `## ${p.input?.label || 'Goal'} for this run`, '', run.goal);
    const trigger = path.join(this.runDir(run.id), '00-brief', 'trigger.md'); // what started an automation: marked as outside text
    if (run.automationId && fs.existsSync(trigger)) lines.push('', '## What started this run', '', fs.readFileSync(trigger, 'utf8'));
    lines.push('', '## Your working folder', '', `Write your notes and handoff.json into: ${dir}`, 'Do not change files of other stages.');
    lines.push('', '## Shared project folders (use the `project-folders` skill)', '', ...PROJECT_FOLDERS.map((d) => `- ${path.join(this.runDir(run.id), d.name)}/ : ${d.what}`));
    const mine = settings.get(); const voice = mine.voice && `${mine.voice.name ? `${mine.voice.name}, ` : ''}id ${mine.voice.id}`;
    lines.push('', "## This Studio and the user's own choices", '', `- Studio folder: ${P.root} (write this path wherever a skill or rule says <studio>)`,
      `- ElevenLabs voice for voice-overs: ${voice || 'none chosen yet. If you have to make a voice-over, stop with needs_input and ask the user to choose a voice in Settings'}`,
      `- Music folder: ${mine.folders.music || `none chosen. ${path.join(P.root, 'library', 'sound', 'mine')} may hold some`}`, `- Brand folder: ${mine.folders.brand || 'none chosen'}`);
    const inputs = [];
    const refs = def.inputs?.length ? def.inputs : def.needs.flatMap((n) => (p.stages.find((x) => x.id === n)?.outputs || []).map((o) => `${n}.${o.name}`));
    for (const ref of refs) {
      const [from, outName] = ref.split('.');
      const src = p.stages.find((x) => x.id === from);
      const o = src?.outputs.find((x) => x.name === outName);
      const srcStage = run.stages.find((x) => x.id === from);
      if (o && srcStage) inputs.push(`- **${outName}** from "${from}": ${path.join(this.runDir(run.id), srcStage.folder, o.file)}${o.description ? ` (${o.description})` : ''}`);
    }
    for (const n of def.needs) {
      const ns = run.stages.find((x) => x.id === n);
      if (ns) inputs.push(`- Everything else "${n}" produced is in ${path.join(this.runDir(run.id), ns.folder)} (see its handoff.json)`);
    }
    if (inputs.length) lines.push('', '## Inputs from earlier stages (read these first)', '', ...inputs);
    if (def.outputs.length) {
      lines.push('', '## Outputs you must create', '');
      for (const o of def.outputs) lines.push(`- **${o.name}** → ${path.join(dir, o.file)}${o.description ? `: ${o.description}` : ''}`);
    }
    const rules = renderRules(p.rules || []);
    if (rules) lines.push('', '## Rules for this run', '', rules);
    const learned = workspaces.run(workspaces.of(run), () => lessons.forPrompt(def.outputs.map((o) => path.basename(o.file))));
    if (learned) lines.push('', learned);
    if (def.instructions) lines.push('', '## Instructions for this stage', '', def.instructions);
    if (isRender(s)) lines.push('', '## The video must exist', '', `Always finish with a playable MP4 at ${path.join(dir, '<slug>-final.mp4')}. If the checks failed or validation.json is missing, render anyway and name the problems in your summary. The user gets this file as a link.`);
    if (getAgent(s.agent)?.tools.includes('Bash')) lines.push('', '## Shell commands', '', 'Nobody can answer a permission prompt during a run, so a refused command only costs a turn. Run one plain command at a time, with full paths written out: no $VARIABLES, no {a,b} braces, no heredocs, no cd combined with output redirection, and nothing in /private/tmp. For anything longer, write a .py or .mjs file in your own folder and run that file.');
    if (s.notes?.length) lines.push('', '## Notes and answers from the user (follow these; they override earlier choices)', '', ...s.notes.map((n) => `- ${n}`));
    lines.push('', '## Keep usage low (the user pays for this in a shared hourly quota)', '',
      '- Open only the skills your agent file lists, each at most once, and only when the step needs it. Never load writing, SEO or marketing skills you were not given.',
      '- Read only the input files listed above. Do not open other stages\' files unless an input points you there.',
      '- No web searches unless your step is research, or a fact you need is missing from the research files.',
      '- If this step ran before and its files exist, fix or extend them instead of starting over.');
    if (def.outputs.some((o) => path.basename(o.file) === 'index.html')) lines.push('', '## The HyperFrames check', '', layout.HINT);
    const files = given.listed(this.runDir(run.id));
    if (files.length) lines.push('', '## Files the user attached in the chat (read-only; pictures open with your Read tool)', '', ...files.map((f) => `- ${f}`));
    if (run.autoApprove) lines.push('', '## Autonomous run', '', 'the user is not watching this run. Do not stop to ask questions: choose sensible defaults, write them in your handoff summary, and finish the job within the budget.');
    if (!run.autoApprove) lines.push('', asks.RULES);
    lines.push('', '## When you finish', '',
      `Write ${path.join(dir, 'handoff.json')} with: {"status": "ok", "needs_input" or "failed", "outputs": [file names], "summary": "3 short lines", "for_user": "...", "questions": []}.`,
      '"summary" is one text, not a list, and is for the agents after you. "for_user" is what the user reads: one or two short sentences in plain words about what you made or found. No file names, line or scene codes, scores, settings or step names in it. Write questions and their options the same way: short, plain, with what each choice changes for the video.',
      'Use "needs_input" only when the user must choose something before you can finish, with the choice in "questions" (see Questions for the user). The run waits for the answer and starts you again with it.',
      'Use "failed" and explain in summary if you could not do the job. Then reply with a one-paragraph summary.');
    return lines.join('\n');
  }

  /** Choose who does the step (turns.js). Returns what it has to wait for, or null. */
  pickModel(run, s) {
    if (s.resumeSession) {
      // Carries on in the session it has, unless that account is signed out now.
      const def = run.pipeline.stages.find((x) => x.id === s.id);
      const c = modelFor(run, s, def, getAgent(s.agent));
      if (this.gate?.(c.provider, c.connection) !== false) return null;
      delete s.resumeSession; delete s.resumeWhy; if (s.forced) s.force = true;
    }
    return decide(this, run, s);
  }

  /** Whole steps wait for room like items do. Scripts and forEach steps start at once: a fan-out waits per item. */
  roomFor(run, s) {
    const def = run.pipeline.stages.find((x) => x.id === s.id);
    if ((def?.tool && !s.toolFallback) || def?.forEach) return true;
    return hasRoom(modelFor(run, s, def, getAgent(s.agent)).connection);
  }

  /** Only this step waits; steps that do not need it carry on. The user connects the account or answers, and it goes on. */
  waitFor(run, s, w) {
    const { text, ...what } = w;
    s.status = 'needs_input'; s.waiting = { ...what, since: new Date().toISOString() };
    s.finishedAt = new Date().toISOString(); s.summary = w.reason;
    if (w.kind === 'connect') s.signedOut = w.provider; else delete s.signedOut;
    s.questions = [{ text, options: w.options }];
    this.log(run, { stage: s.id, kind: 'gate', text: `"${s.id}" waits for you: ${text}` });
  }

  /** Put a waiting step back in line. Its first choice gets another try, unless `keep`. */
  unwait(s, { keep } = {}) {
    if (!keep) for (const k of ['modelFailed', 'failedSignIn', 'backupFailed']) delete s[k];
    for (const k of ['waiting', 'signedOut', 'questions', 'summary', 'say', 'finishedAt', 'error']) delete s[k];
    s.status = 'pending';
  }

  /** The user's answer to a step that waits for a connection, for paid use or for the monthly limit. */
  answerWaiting(run, s, text) {
    const w = s.waiting; if (w.kind === 'approval') throw new HttpError(409, 'Press Yes or No on this request. It is at the top of this page, in this chat and on Home.');
    const t = String(text || '').trim().toLowerCase();
    const is = (a) => w.options.includes(a) && t === a.toLowerCase();
    const yes = /^(yes|ok|okay|go|go ahead|sure|continue)\b/.test(t);
    if (is(ANSWERS.wait) || /^(no|wait|not now)\b/.test(t)) {
      this.log(run, { stage: s.id, kind: 'info', text: `"${s.id}" keeps waiting for you.` });
      this.save(run); return run;
    }
    if (w.kind === 'paid' && (is(ANSWERS.paid) || yes)) { s.allowPaid = true; this.unwait(s, { keep: true }); }
    else if (w.kind === 'limit' && (is(ANSWERS.over) || yes)) { s.allowOverLimit = true; this.unwait(s, { keep: true }); }
    else if (w.kind === 'limit' && is(ANSWERS.backup)) { this.unwait(s); s.modelFailed = w.reason; }
    else if (['connect', 'cannot'].includes(w.kind) && (is(ANSWERS.go) || yes)) this.unwait(s);
    else throw new HttpError(400, `Pick one of: ${w.options.join(', ')}.`);
    run.status = 'running'; delete run.finishedAt;
    this.log(run, { stage: s.id, kind: 'gate', text: `You answered "${short(text, 80)}" for "${s.id}".` });
    this.save(run); this.tick(run);
    return run;
  }

  /** The user connected an account: steps that waited for it carry on by themselves. */
  connected(connection) {
    for (const run of this.runs.values()) {
      const mine = run.stages.filter((s) => s.waiting && s.waiting.kind !== 'limit' && [s.waiting.ref, s.waiting.asked, s.waiting.backup].some((x) => x?.split('/')[0] === connection));
      if (!mine.length || !['running', 'needs_you'].includes(run.status)) continue;
      for (const s of mine) this.unwait(s);
      run.status = 'running'; delete run.finishedAt;
      this.log(run, { kind: 'info', text: `Connected. Carrying on with ${mine.map((s) => s.id).join(', ')}.` });
      this.save(run); this.tick(run);
    }
  }

  /** What the run has cost so far, redone work included. */
  addUp(run) {
    run.costUsd = run.stages.reduce((a, x) => a + (x.costUsd || 0) + (x.costPrev || 0), 0);
    // What was really charged comes from the cost record, reruns included.
    const { total, stages } = ledger.report(this.runDir(run.id));
    for (const [x, t] of [[run, total], ...run.stages.map((s) => [s, stages[s.id]])]) { x.paidUsd = t?.paidUsd || 0; x.paidUnknown = t?.paidUnknown || 0; x.valueUnknown = t?.valueUnknown || 0; x.plans = t?.plans || []; }
  }

  /** On the step, and later on its cost lines: what was asked for, what is used, and why when they differ. */
  noteChoice(run, s, def, agent, choice) {
    s.asked = choicesFor(s, def, agent).first.ref; s.used = choice.ref; s.provider = choice.provider; s.connection = choice.connection;
    s.backupUsed = !!s.useFallbackModel; if (!s.backupUsed) delete s.backupWhy;
    s.paid = connections.paid(choice.connection);
    if (s.backupUsed) this.log(run, { stage: s.id, kind: 'info', text: `The first choice for "${s.id}" ${s.modelFailed ? 'did not work' : 'is not connected'}, so ${providers.get(choice.provider).name} does it as the backup. ${s.backupWhy}` });
  }

  /** Say plainly why an earlier session is not carried on. */
  oldSession(run, s, connection, provider, item) {
    const what = item == null ? `"${s.id}"` : `item ${item} of "${s.id}"`;
    this.log(run, { stage: s.id, kind: 'info', text: !connection && provider === 'openai'
      ? `The earlier Codex session of ${what} was made before the Studio had its own Codex sign-in, so it can't be opened again. A new session starts, with the files that are there.`
      : `The earlier session of ${what} belongs to another account, so a new session starts, with the files that are there.` });
  }

  launch(run, s) {
    this.beforeLaunch?.(run); // the chat hands over the files the user attached
    // Tool steps (a script, no agent session) and forEach steps (one session per item, in parallel).
    const def = run.pipeline.stages.find((x) => x.id === s.id);
    delete s.signedOut; delete s.waiting; delete s.waitsForRoom;
    const agent = getAgent(s.agent);
    const choice = modelFor(run, s, def, agent);
    // A session can only be opened again by the account that made it.
    if (s.resumeSession && sessionHome(s.sessionConnection, s.sessionProvider) !== choice.connection) {
      this.oldSession(run, s, s.sessionConnection, s.sessionProvider);
      delete s.resumeSession; delete s.resumeWhy; if (s.forced) s.force = true;
    }
    const runDir = this.runDir(run.id);
    const dir = path.join(runDir, s.folder);
    // A fresh attempt never sees the last attempt's handoff: its questions and status belong to that attempt.
    if (!s.resumeSession) {
      setAsideHandoff(dir); s.attemptAt = new Date().toISOString();
      const now = stageInputs(run, s, runDir); s.inputKey = now.key; s.inputParts = now.parts;
    }
    delete s.costMoved;
    s.forced = !!s.force; delete s.force; delete s.reused; delete s.stale; delete s.whyKey;
    if (!def?.tool || s.toolFallback) this.noteChoice(run, s, def, agent, choice);
    if (def?.tool && !s.toolFallback) { launchTool(this, run, s, def, { NODE_PATH }); return; }
    if (def?.forEach) { launchFanOut(this, run, s, def, { NODE_PATH }); return; }
    fs.mkdirSync(dir, { recursive: true });
    if (!agent) {
      s.status = 'failed'; s.error = `Agent "${s.agent}" not found in .claude/agents.`;
      this.log(run, { stage: s.id, kind: 'error', text: s.error });
      return;
    }
    const prov = providers.get(choice.provider);
    // Carry on in the step's own session, or branch from the session behind an earlier version. Only where the provider can.
    const resumeId = prov.canResume ? s.resumeSession || undefined : undefined; delete s.resumeSession;
    const sameHome = sessionHome(s.forkConnection, s.forkProvider) === choice.connection;
    const forkId = !resumeId && s.forkSession && prov.canFork && sameHome ? s.forkSession : undefined;
    if (s.forkSession && !sameHome) this.oldSession(run, s, s.forkConnection, s.forkProvider);
    const from = s.branchFrom; delete s.forkSession; delete s.forkProvider; delete s.forkConnection; delete s.branchFrom;
    const why = s.resumeWhy; delete s.resumeWhy; const fixNote = s.fixNote; delete s.fixNote;
    // Notes the user wrote while the stage was paused go with the resume message; the session has never seen them.
    const added = resumeId || forkId ? this.newNotes(s) : [];
    const noteText = added.length ? `\n\n## New notes from the user (follow these; they override earlier choices)\n\n${added.map((n) => `- ${n}`).join('\n')}` : '';
    const prompt = resumeId
      ? why === 'ask' ? `${fixNote}${noteText}` : why === 'retry' ? `This stage did not finish: ${fixNote} the user pressed Try again. Everything you made is still in your stage folder. Look at what is there, repair or redo only what is missing or wrong (never repeat a paid generation whose files are there), then write all outputs and handoff.json as before.${noteText}` : why === 'check' ? `The Studio read your last HyperFrames check. ${fixNote}\n\n${layout.HINT}${noteText}` : why === 'approval' ? `You asked for the user's permission and ended. The answer is below. Carry on where you stopped, finish what is left of this stage, then write handoff.json as before with the status of the whole stage.${noteText}` : `${why === 'network' ? 'Your connection dropped' : why === 'limit' ? 'Your plan had no room left for a while' : 'The Agent Studio was restarted or paused'} while you were working on this stage, so your last step may not have finished. Continue exactly where you left off: check what is already in your stage folder, redo only what is missing (never repeat a paid generation whose files are there), then write handoff.json as before.${noteText}`
      : forkId
        ? `the user looked at version ${from} of this stage's work and wants another direction from it. Your stage folder holds exactly that version again. Change what the notes ask, keep the rest, never repeat a paid generation whose files are there, then write all outputs and handoff.json as before.${noteText}`
        : this.buildPrompt(run, s) + (fixNote ? `\n\n## Fix this first\n\nThe files of your last attempt are in your folder. ${fixNote}` : '');
    if (resumeId && added.length && s.inputParts) { const x = withNotes(s.inputParts, s.notes); s.inputKey = x.key; s.inputParts = x.parts; }
    s.sentNotes = (s.notes || []).map((n) => sha(n)); if (prompt.includes(asks.RULES)) s.knowsRules = true;
    if (!resumeId) { delete s.sessionId; fs.writeFileSync(path.join(dir, 'prompt.md'), prompt); }
    s.costBefore = resumeId ? (s.costUsd || 0) : 0;
    const usageBefore = resumeId ? s.usage : undefined;
    if (resumeId) s.resumes = (s.resumes || 0) + 1;
    // The script step writes from the research files; its own web hunting was the biggest single use of quota.
    const researched = run.stages.some((x) => x.id === 'research' && x.status === 'done' && !x.skipped);
    s.kind = 'agent'; s.sessionProvider = prov.id; s.sessionConnection = choice.connection;
    if (choice.model || prov.id !== 'claude') s.model = choice.model || prov.id; else delete s.model;
    s.status = 'running'; s.startedAt = new Date().toISOString(); delete s.error; delete s.finishedAt;
    this.log(run, { stage: s.id, kind: 'info', text: resumeId ? `Continuing "${s.id}" in its earlier session` : forkId ? `Starting "${s.id}" as a branch of version ${from}, with agent ${agent.name}` : `Starting "${s.id}" with agent ${agent.name}${prov.id === 'claude' ? '' : ` on ${prov.name}`}` });
    const credits = ledger.creditsIn(dir);
    const free = takePlace(choice.connection);
    const session = startSession({
      provider: prov.id, connection: choice.connection, agent, model: choice.model, effort: choice.effort, prompt, label: `${run.id} · ${s.id}`,
      env: { PATH: NODE_PATH, AGENT_STUDIO_RUN: run.id, AGENT_STUDIO_STAGE: s.id },
      limits: limitsFor(run, s),
      rawFile: path.join(runDir, 'logs', `${s.folder}.jsonl`), resumeId: resumeId || forkId, fork: !!forkId,
      deny: [...(s.fast?.deny || []), ...(s.id === 'script' && researched ? ['WebSearch', 'WebFetch'] : [])],
      budgetUsd: run.pipeline.maxBudgetUsdPerStage, io: { dir, outputs: def?.outputs || [], inputs: inputPaths(this, run, s) },
      // Tools the Studio ships in .studio/tools/*/bin (e.g. a working yt-dlp) may be called by full path,
      // because the agent's shell can put Homebrew's copy first on PATH.
      allowExtra: (allowed) => toolBins().flatMap((bin) => fs.readdirSync(bin).filter((cmd) => allowed.some((t) => t === `Bash(${cmd} *)` || t === `Bash(${cmd}:*)`))
        .flatMap((cmd) => [`Bash(${path.join(bin, cmd)} *)`, `Bash(${path.relative(P.root, path.join(bin, cmd))} *)`])),
      onLog: (e) => this.log(run, { stage: s.id, ...e }),
      onSession: (sid) => { s.sessionId = sid; this.save(run); },
    });
    s.command = `${session.command} < ${path.relative(P.root, path.join(dir, 'prompt.md'))}`;
    this.procs.set(`${run.id}/${s.id}`, session.child);
    s.pid = session.child.pid; this.save(run);
    // A time cap (pipeline stage maxMinutes): a checking step that runs over stops and the run carries on.
    const capMin = def?.maxMinutes || STAGE_MAX_MINUTES[s.id];
    const capTimer = capMin ? away.awakeTimeout(() => {
      if (!this.procs.has(`${run.id}/${s.id}`)) return;
      s.timedOut = capMin;
      this.log(run, { stage: s.id, kind: 'info', text: `"${s.id}" reached its ${capMin}-minute limit, so it stops here and the run carries on.` });
      session.cancel('SIGTERM'); setTimeout(() => session.cancel('SIGKILL'), 5000).unref();
    }, capMin * 60000) : null;
    capTimer?.unref?.();
    session.done.then((r) => {
      free(); clearTimeout(capTimer);
      this.procs.delete(`${run.id}/${s.id}`);
      s.finishedAt = new Date().toISOString();
      delete s.pid;
      if (r.costUsd != null) s.costUsd = (s.costBefore || 0) + r.costUsd;
      if (r.models) s.models = r.models;
      s.usage = usageBefore ? addUsage(usageBefore, r.usage) : r.usage;
      ledger.add(runDir, { stage: s.id, kind: 'session', ...costLine(s, choice), model: r.models?.[0] || choice.model || undefined, sessionId: r.sessionId, resumed: !!resumeId || undefined, forkedFrom: forkId,
        status: s.status === 'cancelled' ? 'stopped' : s.timedOut ? 'time limit' : r.ok ? 'ok' : 'failed', ms: r.ms, usage: r.usage, costUsd: r.costUsd ?? null, billing: r.billing, estimated: r.estimated, credits: ledger.creditsIn(dir) - credits || undefined });
      this.addUp(run);
      this.sessionEnded(run, s, def, dir, r, prov, { resumeId, forkId, from });
    }).catch((e) => {
      // A mistake in our own code must not leave the step "running" for ever.
      s.status = 'failed'; s.error = `The Studio could not finish this step: ${e.message}`; s.finishedAt = new Date().toISOString();
      this.log(run, { stage: s.id, kind: 'error', text: s.error }); this.save(run); this.tick(run);
    });
  }

  /** A backup on another account, which has its own room. */
  otherBackup(s, def) { const { backup } = choicesFor(s, def, getAgent(s.agent)); return !!backup && !s.useFallbackModel && !s.modelFailed && backup.connection !== s.connection; }

  /** A session failed for good. Its backup does the step, or the step waits when only a new sign-in helps. False = it just failed. */
  handOver(run, s, def, r) {
    const { backup } = choicesFor(s, def, getAgent(s.agent));
    const now = connections.def(s.connection || 'claude-plan').name;
    const why = r.signInLost ? `The ${now} sign-in ended.` : `${now} could not do it (${short(r.error || r.stderr || 'no reason given', 160)}).`;
    if (s.useFallbackModel) { if (!r.signInLost) return false; s.backupFailed = why; } else {
      if (s.modelFailed || !(r.signInLost || backup)) return false;
      s.modelFailed = why; s.failedSignIn = !!r.signInLost || undefined;
    }
    this.log(run, { stage: s.id, kind: 'info', text: `"${s.id}": ${why}` });
    delete s.netRetries; s.costPrev = (s.costPrev || 0) + (s.costUsd || 0); s.costUsd = 0;
    s.force = true; s.status = 'pending';
    return true;
  }

  /** A step's session ended: decide what that means for the step, then let the run carry on. */
  sessionEnded(run, s, def, dir, r, prov, { resumeId, forkId, from }) {
    if (s.status === 'cancelled') { this.save(run); this.tick(run); return; }
    if (s.timedOut) {
      const capped = s.timedOut; delete s.timedOut;
      const h = readHandoff(dir);
      if (run.automationId && def?.apps && h?.status !== 'ok') { // "Stop if it takes longer than" stops an automation
        s.status = 'failed'; s.error = `Stopped: it took longer than ${capped} minutes.`; this.save(run); this.tick(run); return;
      }
      s.status = 'done'; s.capped = true;
      s.summary = h?.summary || `Stopped at the ${capped}-minute limit before finishing. Whatever it found so far is in report.md if it wrote one.`;
      s.warnings = [...(s.warnings || []), { text: `Stopped at the ${capped}-minute limit`, by: 'studio' }];
      this.log(run, { stage: s.id, kind: 'result', text: `"${s.id}" done (time limit): ${short(s.summary, 300)}` });
      history.saveFinished(this, run, s); delete s.capped;
      this.save(run); this.tick(run); return;
    }
    // The provider no longer has that session (deleted, or made on another computer): do the step from the start.
    if (r.lostSession) {
      this.log(run, { stage: s.id, kind: 'info', text: `The earlier session of "${s.id}" is gone, so it starts a new one${forkId ? ` from the files of version ${from}` : ''}.` });
      delete s.sessionId; s.force = true; s.status = 'pending'; this.save(run); this.tick(run); return;
    }
    if (r.network && usesCredits(run, s)) { this.hold(run, s, r.error || r.stderr); this.save(run); this.tick(run); return; } // never paid for twice by itself
    if (r.network && this.retryLater(run, s, r.error || r.stderr)) { this.noInternet(run, s, r.error || r.stderr); this.save(run); this.tick(run); return; }
    if (!r.ok && away.isLimit(r.said) && !this.otherBackup(s, def)) { this.hold(run, s, r.error || r.stderr, { kind: 'limit', until: away.limitEnds(r.said) }); this.save(run); this.tick(run); return; }
    if (!r.ok && this.handOver(run, s, def, r)) { delete s.sessionId; this.save(run); this.tick(run); return; }
    if (r.network) { this.hold(run, s, r.error || r.stderr); this.save(run); this.tick(run); return; }
    if (approvals.holds(this, run, s)) { this.save(run); this.tick(run); return; } // it asked for the user's OK (approvals.js)
    const crash = r.startError || r.stderr || ''; if (r.code !== 0 && crashLine(crash) !== crash) this.log(run, { stage: s.id, kind: 'error', text: crash.slice(0, 4000) }); // the chat gets one line, the log all of it
    const problems = [];
    if (r.code !== 0 && stoppedBy(r.code)) { problems.push('It was stopped before it was finished. Nothing that is done is lost. Press Try again.'); this.log(run, { stage: s.id, kind: 'info', text: `The program ended with code ${r.code}${r.signal ? ` (${r.signal})` : ''}.` }); }
    else if (r.code !== 0) problems.push(`${prov.id === 'claude' ? 'Claude Code' : prov.name} exited with code ${r.code}${r.signal ? ` (${r.signal})` : ''}.${(r.startError || r.stderr).trim() ? ` ${short(crashLine(r.startError || r.stderr), 400)}` : ''}`);
    if (r.error) problems.push(short(r.error, 300));
    const handoff = readHandoff(dir);
    // The stage needs the user to choose something. That is not a failure: it waits, and the other branches keep going.
    if (r.ok && (handoff?.status === 'needs_input' || (handoff?.status === 'failed' && handoff.questions?.length && !handoff.owners_to_retry && !fs.existsSync(path.join(dir, 'validation.json'))))) {
      const questions = questionsOf({ questions: handoff.questions, say: handoff.for_user, summary: handoff.summary }); const wrong = asks.problems(questions);
      // Too long or too technical: the agent words it again, once, in its own session. After that the card shows it short.
      if (wrong.length && !s.askedAgain && s.sessionId && prov.canResume) {
        s.askedAgain = true; s.fixNote = asks.again(wrong); setAsideHandoff(dir); s.resumeSession = s.sessionId; s.resumeWhy = 'ask'; s.status = 'pending'; delete s.error; delete s.questions;
        this.log(run, { stage: s.id, kind: 'info', text: `"${s.id}" asked in a way that is hard to answer, so it words the question again: ${short(wrong.join(' '), 300)}` });
        this.save(run); this.tick(run); return;
      }
      delete s.askedAgain; s.status = 'needs_input'; s.summary = handoff.summary; delete s.netRetries; s.questions = questions.map((q) => (s.knowsRules && q.options.length > 1 ? { ...q, recommended: true } : q)); // it was told to put its own choice first
      this.log(run, { stage: s.id, kind: 'gate', text: `"${s.id}" asks: ${short(s.questions.map((q) => q.text).join(' / '), 300)}` });
      this.save(run); this.tick(run); return;
    }
    const missing = (def?.outputs || []).filter((o) => !fs.existsSync(path.join(dir, o.file))).map((o) => o.file);
    // "skipped" means there was nothing to do. That is fine when the files the next steps read are there.
    if (handoff?.status && !saysOk(handoff.status) && !(handoff.status === 'skipped' && !missing.length)) problems.push(`Agent reported: ${short(handoff.summary || handoff.status, 300)}`);
    if (missing.length && !(r.code !== 0 && stoppedBy(r.code))) problems.push(`Missing outputs: ${missing.join(', ')}`);
    if (isRender(s) && !this.noteVideo(run, s)) problems.push('No video file was made.');
    s.say = asText(handoff?.for_user);
    s.summary = handoff?.summary || (r.text ? short(r.text, 600) : undefined);
    s.questions = handoff?.questions?.length ? handoff.questions : undefined;
    // A checking step (validator) that failed: small issues and the user's own edits become warnings; real problems go
    // back to the agents that own them, then the check runs again, up to AUTO_FIX_ROUNDS times, before the run stops for the user.
    const review = problems.length && r.ok && !missing.length ? this.reviewFindings(run, s, dir, handoff) : null;
    if (review?.onlyWarnings) {
      problems.length = 0;
      s.warnings = review.warnings;
      this.log(run, { stage: s.id, kind: 'info', text: `Only small issues or your own edits left, so they are warnings, not failures: ${short(review.warnings.map((w) => w.text).join(' · '), 400)}` });
    }
    if (problems.length) {
      s.status = 'failed'; s.error = problems.join(' ');
      this.log(run, { stage: s.id, kind: 'error', text: `"${s.id}" failed: ${s.error}` });
      if (review?.owners?.length) {
        run.autoFix = run.autoFix || {};
        const round = (run.autoFix[s.id] || 0) + 1;
        if (round <= AUTO_FIX_ROUNDS) {
          run.autoFix[s.id] = round;
          const [first, ...rest] = review.owners;
          for (const o of rest) { const st = run.stages.find((x) => x.id === o.id); if (st) st.notes = [...(st.notes || []), o.note]; }
          this.log(run, { stage: s.id, kind: 'info', text: `Fixing it automatically (round ${round} of ${AUTO_FIX_ROUNDS}): sending the fixes to ${review.owners.map((o) => o.id).join(', ')}, then checking again.${review.warnings.length ? ` ${review.warnings.length} small issue(s) kept as warnings.` : ''}` });
          this.save(run);
          setImmediate(() => { try { this.retry(run.id, first.id, first.note); } catch (e) { this.log(run, { kind: 'error', text: `Could not start the automatic fix: ${e.message}` }); } });
          return;
        }
        this.log(run, { stage: s.id, kind: 'info', text: `Tried ${AUTO_FIX_ROUNDS} automatic fixes and the check still fails, so the run waits for you. Press Retry, or tell me what to change.` });
      }
    } else {
      if (this.sendBack(run, s, dir)) { this.save(run); this.tick(run); return; }
      s.status = 'done'; for (const k of ['netRetries', 'checkRound', 'awayRounds', 'restarts', 'goneOn']) delete s[k];
      this.log(run, { stage: s.id, kind: 'result', text: `"${s.id}" done${s.summary ? `: ${short(s.summary, 240)}` : ''}` });
      history.saveFinished(this, run, s);
    }
    this.save(run);
    this.tick(run);
  }

  /** A video that was built but still has covered or cut-off text goes back to its agent, before the user sees it. After two rounds the user gets it with a warning. */
  sendBack(run, s, dir) {
    const c = layout.read(dir); const fix = layout.toFix(c); if (!fix) return false;
    const round = (s.checkRound || 0) + 1;
    if (round > layout.ROUNDS) { s.warnings = [...(s.warnings || []), { text: layout.said(c), by: 'studio' }]; this.log(run, { stage: s.id, kind: 'info', text: `Sent back ${layout.ROUNDS} times and the check still finds something, so you get it with a warning: ${layout.said(c)}` }); return false; }
    s.checkRound = round; s.fixNote = fix; setAsideHandoff(dir);
    s.resumeSession = s.sessionId || null; s.resumeWhy = 'check'; if (!s.resumeSession) s.force = true;
    s.status = 'pending'; delete s.error; delete s.questions;
    this.log(run, { stage: s.id, kind: 'info', text: `The Studio read the layout check and sent "${s.id}" back to fix it (${round} of ${layout.ROUNDS}): ${short(fix, 600)}` });
    return true;
  }

  // ---------- versions ----------
  /** The run's own status after a version changed while nothing was running. */
  settle(run) {
    if (run.status === 'running') return;
    const any = (l) => run.stages.some((s) => l.includes(s.status));
    if (run.stages.some(waitsForA)) run.status = 'needs_you';
    else if (any(['failed', 'blocked', 'rejected'])) run.status = 'failed';
    else if (any(['cancelled', 'pending'])) run.status = 'cancelled';
    else { run.status = 'done'; run.finishedAt ||= new Date().toISOString(); }
  }

  /** For the run page: notice edits the user made in the files (for example in HyperFrames), so the steps after them show as out of date. */
  check(id) {
    const run = this.get(id);
    if (run.status === 'running' || run.stages.some((s) => s.status === 'running') || !run.stages.some((s) => s.vers)) return run;
    const marks = () => JSON.stringify(run.stages.map((s) => s.stale || null));
    const before = marks(); history.markStale(this, run);
    if (marks() !== before) this.save(run);
    return run;
  }

  versions(id, stageId, item) { return history.overview(this, this.get(id), stageId, item); }
  restore(id, stageId, v, item) { return history.restore(this, this.get(id), stageId, v, item); }
  undo(id, stageId, item) { return history.step(this, this.get(id), stageId, 'undo', item); }
  redo(id, stageId, item) { return history.step(this, this.get(id), stageId, 'redo', item); }
  versionFile(id, stageId, v, rel, item) {
    const run = this.get(id);
    if (!run.stages.some((x) => x.id === stageId)) throw new HttpError(404, 'Stage not found');
    return versions.storedFile(this.runDir(id), versions.read(this.runDir(id), stageId, v, item), rel);
  }
  costs(id) { const run = this.get(id); return { runId: id, runCostUsd: run.costUsd, ...ledger.report(this.runDir(id)) }; }

  /** Update what is out of date: the marked steps and the ones after them. Steps whose inputs did not change keep their work. */
  update(id) {
    const run = this.get(id);
    history.saveAllEdits(this, run); history.markStale(this, run);
    const redo = new Set(run.stages.filter((s) => s.stale).map((s) => s.id));
    if (!redo.size) throw new HttpError(400, 'Everything is up to date.');
    for (const x of [...redo]) for (const d of history.dependents(run, x)) redo.add(d.id);
    if (run.stages.some((s) => redo.has(s.id) && s.status === 'running')) throw new HttpError(409, 'One of those steps is still running. Wait for it to finish, or stop it first.');
    for (const s of run.stages) if (redo.has(s.id)) this.reset(run, s);
    run.status = 'running'; delete run.finishedAt;
    this.log(run, { kind: 'info', text: `Updating what is out of date: ${[...redo].join(', ')}. Steps whose inputs did not change keep their work.` });
    this.save(run); this.tick(run);
    return run;
  }

  /** "Try another direction from version v": its files come back, and a copy of the session that made it carries on with the user's note. */
  branch(id, stageId, v, note, item) {
    const run = this.get(id);
    const text = String(note || '').trim();
    if (!text) throw new HttpError(400, 'Say what the other direction is.');
    const s = run.stages.find((x) => x.id === stageId);
    if (!s) throw new HttpError(404, `No step called "${stageId}" in this run.`);
    const def = run.pipeline.stages.find((x) => x.id === stageId);
    if (def?.tool && !s.toolFallback) throw new HttpError(400, 'This step is a script, so there is no session to branch from. Restore the version instead.');
    if (def?.forEach && item == null) throw new HttpError(400, `Pick one item of this step: ${(s.itemOrder || []).join(', ')}.`);
    const m = versions.read(this.runDir(id), stageId, v, item);
    if (s.vers.current !== m.v || item != null || s.status !== 'done') history.restore(this, run, stageId, m.v, item);
    this.retry(id, stageId, text, { item, fork: { v: m.v, sessionId: m.sessionId, provider: m.provider, connection: m.connection } });
    return run;
  }

  /** The user pasted a finished script: skip the research and hook steps, have the script step only time it as a
   *  Time | Voiceover | On-screen table, and always stop for the user's approval before the voice (even in autonomous runs). */
  /** A typed /skill-name in the chat: the steps that have not run yet load that skill. Learned styles go to the design and build steps. */
  useSkills(run, names) {
    const tag = 'the user asked to use the skill';
    run.skills = [...new Set([...(run.skills || []), ...names])];
    for (const name of names) {
      const mined = /^style-mined-(.+)$/.exec(name);
      if (mined) {
        for (const s of run.stages) {
          if (['done', 'running', 'skipped'].includes(s.status) || s.skipped) continue;
          if (!['script', 'look', 'storyboard', 'retime', 'custom', 'sound', 'edit', 'validate'].includes(s.id)) continue;
          s.notes = (s.notes || []).filter((n) => !n.startsWith(`${tag} \`${name}\``));
          s.notes.push(`${tag} \`${name}\` (a reel style mined from a viral reel) for this video. Load the \`${name}\` skill first and follow it. ${s.id === 'look' || s.id === 'storyboard'
            ? `START the storyboard from its scene sequence (the "Scene sequence" in the skill; full spec in .claude/skills/${name}/template.json): same roles, order and rhythm, the template ids it names, re-timed to this video's voice. Fill props with this video's content; "custom" scenes only where it says so. Use its palette and fonts in look.json.`
            : 'Match its pacing, captions and sound cues where they apply to your step.'} It is a spec only: never copy the source creator's words, footage or logos.`);
        }
        continue;
      }
      const isStyle = fs.existsSync(path.join(P.library, 'learned', name));
      for (const s of run.stages) {
        if (['done', 'running', 'skipped'].includes(s.status) || s.skipped) continue;
        if (isStyle && !['look', 'style', 'storyboard', 'overlays', 'assets', 'retime', 'edit', 'validate'].includes(s.id)) continue;
        s.notes = (s.notes || []).filter((n) => !n.startsWith(`${tag} \`${name}\``));
        s.notes.push(isStyle
          ? `${tag} \`${name}\` (a learned editing style) for this video. Load the \`${name}\` skill first and follow it, and use its components from library/components (index.json entries with style "${name}"): copy them into the project and restyle only text and colours. Where it differs from earlier look notes or look.md, this style wins. Name the components you used in your summary.`
          : `${tag} \`${name}\` for this video. Load the \`${name}\` skill and follow it wherever it applies to your step; ignore it if it does not.`);
      }
    }
    this.save(run);
    return run;
  }

  /** The user picked a learned style for this video: every design and build step that has not run yet loads it first. */
  applyStyle(run, style) {
    const tag = 'the user picked the learned style';
    run.style = style || undefined;
    for (const s of run.stages) {
      if (!['look', 'style', 'storyboard', 'overlays', 'assets', 'retime', 'edit', 'validate'].includes(s.id) || ['done', 'running'].includes(s.status)) continue;
      s.notes = (s.notes || []).filter((n) => !n.startsWith(tag));
      if (style) s.notes.push(`${tag} \`${style}\` for this video. Load the \`${style}\` skill first and follow it, and use its components from library/components (index.json entries with style "${style}"): copy them into the project and restyle only text and colours. Where it differs from earlier look notes or look.md, the learned style wins. Name the components you used in your summary.`);
    }
    this.save(run);
    return run;
  }

  /** No video to learn from was given: nothing to take apart. The steps after it get the same small files the agent would write. */
  noReference(run) {
    const s = run.stages.find((x) => x.id === 'breakdown'); const def = run.pipeline.stages.find((x) => x.id === 'breakdown');
    if (!s || s.skipped || def.tool) return;
    s.skipped = true; s.summary = 'No reference video was given, so there was nothing to take apart.';
    const dir = path.join(this.runDir(run.id), s.folder); const shared = path.join(this.runDir(run.id), 'reference'); fs.mkdirSync(shared, { recursive: true }); fs.mkdirSync(dir, { recursive: true });
    for (const to of [dir, shared]) { fs.writeFileSync(path.join(to, 'breakdown.md'), `# Reference breakdown\n\n${s.summary}\n`); writeJson(path.join(to, 'shots.json'), { shots: [] }); }
    writeJson(path.join(dir, 'handoff.json'), { status: 'ok', outputs: ['breakdown.md', 'shots.json'], summary: s.summary, questions: [] });
  }

  useUserScript(run, text, hasReference) {
    run.userScript = true;
    run.keepGates = [...new Set([...(run.keepGates || []), 'voice'])];
    const skip = new Set(['research', 'hooks', ...(hasReference ? [] : ['breakdown', 'style'])]);
    for (const s of run.stages) {
      if (skip.has(s.id)) { s.skipped = true; s.summary = `Skipped "${s.id}": the user gave the finished script.`; }
      // The user wrote the script, so formatting it needs no ok first: the user approves the timed table at the voice gate.
      if (s.id === 'script') { s.fast = { model: 'sonnet', effort: 'low', deny: ['WebSearch', 'WebFetch', 'Skill', 'Agent'] }; if (s.gate === 'approval') s.approvedAt = new Date().toISOString(); }
      if (s.id === 'storyboard') s.fast = { model: 'sonnet' };
      if (s.id === 'script') s.notes = [...(s.notes || []), `FAST JOB, target about one minute. Ignore your usual skills and playbook steps: no skills, no web, no reading other stages. Read only 00-brief/brief.md. The user wrote the script; it is in the brief. Do NOT research, write hooks or write versions. Keep the user's words exactly (only fix an obvious typo, such as a missing first letter, and say so). Write script.md as a table: Time | Voiceover | On-screen text and visuals, one row per line, timed at 178 words a minute (the user's posted 1.15x pace), with the total length at the top. Write beats.json from the rows. If it ends with "Comment <KEYWORD>", also write dm-reply.md (the ManyChat DM: thanks, link placeholder or the link the user named, a follow nudge). Then finish with status ok.`];
    }
  }

  /** Runs from before every video was rendered here: bring their skipped render back when they carry on. */
  restoreRender(run) {
    if (run.renderBy !== 'me') return [];
    delete run.renderBy;
    const back = run.stages.filter((s) => isRender(s) && s.skipped);
    for (const s of back) { delete s.skipped; delete s.summary; delete s.say; delete s.finishedAt; s.status = 'pending'; }
    for (const s of run.stages) if (s.notes) s.notes = s.notes.filter((n) => !/^the user renders the final video themself in HyperFrames/.test(n));
    if (back.length) this.log(run, { kind: 'info', text: 'This run had its render switched off. It is back on, so you get a video link.' });
    return back.map((s) => s.id);
  }

  /** Read a checking step's findings. Returns warnings (low severity, or caused by the user's own edits) and, for real
   *  failures, the owner stages in pipeline order with the fix each should make. Null if it is not a checking step. */
  reviewFindings(run, s, dir, handoff) {
    const v = readJson(path.join(dir, 'validation.json'));
    const ownersRaw = v?.owners_to_retry || handoff?.owners_to_retry;
    if (!v && !ownersRaw) return null;
    const order = run.stages.map((x) => x.id);
    const before = new Set(order.slice(0, order.indexOf(s.id)));
    const checks = Array.isArray(v?.checks) ? v.checks.filter((c) => c && c.pass === false) : [];
    const isWarning = (c) => /^(low|minor|info|warning)$/i.test(c.severity || '') || c.by === 'A' || c.by_a === true || c.a_edit === true;
    const warnings = [...checks.filter(isWarning), ...(Array.isArray(v?.warnings) ? [] : [])].map((c) => ({ id: c.id, owner: c.owner, by: c.by, text: `${c.id}${c.by === 'A' ? ' (your edit)' : ''}: ${short(c.found || c.where || '', 160)}` }));
    const blocking = checks.filter((c) => !isWarning(c));
    if (checks.length && !blocking.length) return { onlyWarnings: true, warnings, owners: [] };
    const notes = new Map();
    const addNote = (id, text) => { if (before.has(id)) notes.set(id, [...(notes.get(id) || []), text]); };
    for (const c of blocking) {
      for (const o of [c.owner, c.also_owner].flat().filter(Boolean)) addNote(o, `The check "${c.id}" failed: ${short(c.found || '', 500)} Fix: ${short(c.fix || '', 700)}`);
    }
    for (const o of ownersRaw || []) if (before.has(o) && !notes.has(o)) addNote(o, `The checks failed. ${short(handoff?.next_hint || handoff?.summary || '', 900)}`);
    const owners = order.filter((id) => notes.has(id)).map((id) => ({ id, note: `Automatic fix requested by the ${s.id} step. ${notes.get(id).join(' ')} Fix only these points, keep everything else (including the user's own changes) as it is, then hand off as normal.` }));
    return { onlyWarnings: false, warnings, owners };
  }

  approve(id, stageId, note) {
    const run = this.get(id);
    const s = run.stages.find((x) => x.id === stageId);
    if (!s || s.status !== 'waiting_approval') throw new HttpError(400, 'That stage is not waiting for approval.');
    s.approvedAt = new Date().toISOString(); s.status = 'pending';
    // Remember exactly what the user approved, so it cannot change unnoticed before this step uses it.
    const covers = (s.gateInfo || gateInfo(run, s)).from || [];
    for (const c of covers) { const x = run.stages.find((y) => y.id === c); if (x) history.saveEdits(this, run, x); }
    s.approvedFor = Object.fromEntries(covers.map((c) => [c, run.stages.find((y) => y.id === c)?.vers?.current]).filter(([, v]) => v));
    if (note) s.notes = [...(s.notes || []), note];
    this.log(run, { stage: s.id, kind: 'gate', text: `Approved ${(s.gateInfo || gateInfo(run, s)).what}${note ? `: ${note}` : ''}` });
    run.status = 'running';
    this.save(run);
    this.tick(run);
    return run;
  }

  /** The user does not approve: the step that made the work runs again with the user's note, and the gate asks again. The run goes on. */
  requestChanges(id, stageId, note, target) {
    const run = this.get(id);
    const s = run.stages.find((x) => x.id === stageId);
    if (!s || s.status !== 'waiting_approval') throw new HttpError(400, 'That stage is not waiting for approval.');
    this.retry(id, this.changeTarget(run, s, target), note || 'Please improve this.');
    return run;
  }

  /** The step "Ask for changes" at this gate goes to: the one the user picked, else the one whose work the gate shows. */
  changeTarget(run, s, target) {
    const { targets } = gateInfo(run, s);
    if (target && !targets.some((t) => t.id === target)) throw new HttpError(400, `Changes here can go to: ${targets.map((t) => t.id).join(', ')}.`);
    return target || targets[0]?.id || s.id;
  }

  /** The user's answer to a stage that asked something: the stage runs again with it. */
  answer(id, stageId, text) {
    const run = this.get(id);
    const s = run.stages.find((x) => x.id === stageId);
    if (!s || !(isAsking(s) || (s.status === 'failed' && s.questions?.length))) throw new HttpError(400, 'That step is not waiting for an answer.');
    if (!String(text || '').trim()) throw new HttpError(400, 'Write an answer first.');
    if (s.waiting) return this.answerWaiting(run, s, text);
    const asked = questionsOf(s).map((q) => q.text).join(' / ');
    // In a step with one session per item, only the items that asked get the answer and run again.
    const asking = (s.items || []).filter((i) => i.questions?.length).map((i) => i.key);
    return this.retry(id, stageId, `You asked the user: "${asked}". The user answered: "${String(text).trim()}". Treat that answer as the user's decision and go ahead.`, asking.length ? { items: asking } : {});
  }

  stop(id) {
    const run = this.get(id);
    for (const s of run.stages) {
      const child = this.procs.get(`${id}/${s.id}`);
      if (child) { s.status = 'cancelled'; s.stoppedWhileRunning = true; child.kill('SIGTERM'); setTimeout(() => child.kill('SIGKILL'), 5000).unref(); }
      else if (['pending', 'waiting_approval'].includes(s.status)) { s.status = 'cancelled'; this.disarmRetry(run, s); }
      if (s.away) { delete s.away; delete s.offline; } // stopped by the user: it does not go on by itself any more
    }
    run.status = 'cancelled'; run.finishedAt = new Date().toISOString();
    this.log(run, { kind: 'info', text: 'Paused by you.' });
    this.save(run);
    return run;
  }

  /** Interrupt: stop the running stages that a redo of stageId restarts (that stage and the ones after it), and wait for them to end. */
  async interrupt(id, stageId) {
    const run = this.get(id);
    const hit = new Set([stageId]);
    for (let grew = true; grew;) { grew = false; for (const s of run.stages) if (!hit.has(s.id) && s.needs.some((n) => hit.has(n))) { hit.add(s.id); grew = true; } }
    const kids = run.stages.filter((s) => hit.has(s.id) && this.procs.get(`${id}/${s.id}`));
    for (const s of kids) {
      const child = this.procs.get(`${id}/${s.id}`);
      s.status = 'cancelled'; s.stoppedWhileRunning = true; child.kill('SIGTERM'); setTimeout(() => child.kill('SIGKILL'), 5000).unref();
      this.log(run, { stage: s.id, kind: 'info', text: `Interrupted "${s.id}" to apply your change.` });
    }
    for (let i = 0; i < 40 && kids.some((s) => this.procs.get(`${id}/${s.id}`)); i++) await new Promise((r) => setTimeout(r, 250));
    for (const s of kids) s.status = 'cancelled';
    this.save(run);
  }

  /** Put a step back in line. What it cost so far stays counted. */
  reset(run, s, { keepApproval } = {}) {
    for (const k of ['needsInput', 'questions', 'netRetries', 'offline', 'away', 'awayRounds', 'restarts', 'askedAgain', 'fixNote', 'checkRound', 'gateInfo', 'items', 'error', 'summary', 'say', 'warnings', 'resumeSession', 'resumeWhy', 'stoppedWhileRunning', 'stale', 'reused', 'capped', 'whyKey', 'waiting', 'signedOut', 'allowPaid', 'allowOverLimit', 'waitsForRoom', 'keepItems', 'spendOk']) delete s[k];
    if (s.force) for (const k of ['modelFailed', 'failedSignIn', 'backupFailed']) delete s[k]; // asked for again: the first choice gets another try
    this.disarmRetry(run, s);
    if (s.toolFallback) { delete s.toolFallback; const f = run.pipeline.stages.find((x) => x.id === s.id); if (f?.agent) s.agent = f.agent; }
    if (!keepApproval) { delete s.approvedAt; delete s.approvedFor; }
    s.status = 'pending'; s.costPrev = (s.costPrev || 0) + (s.costUsd || 0); s.costMoved = (s.costMoved || 0) + (s.costUsd || 0); s.costUsd = 0;
  }

  /** Run failed/cancelled stages (or one named stage) again, then everything after them whose inputs changed.
   *  `goOn`: a step that failed carries on in its own session, once; if it fails again, the next try starts it anew.
   *  `item`/`items`: only those items of a forEach step. `fork`: carry on from a copy of the session behind a version. */
  retry(id, stageId, note, { item, items, fork, goOn } = {}) {
    const run = this.get(id);
    const only = items || (item != null ? [String(item)] : null);
    if (only && stageId) {
      const t = run.stages.find((x) => x.id === stageId);
      const unknown = only.filter((k) => !(t?.itemOrder || []).includes(k));
      if (unknown.length) throw new HttpError(404, `"${unknown.join(', ')}" is not part of that step.`);
    }
    const redo = new Set();
    if (stageId && !run.stages.some((s) => s.id === stageId)) throw new HttpError(404, `No step called "${stageId}" in this run.`);
    if (stageId) redo.add(stageId);
    else run.stages.filter((s) => s.waiting || ['failed', 'cancelled', 'blocked', 'rejected'].includes(s.status)).forEach((s) => redo.add(s.id));
    let grew = true;
    while (grew) {
      grew = false;
      for (const s of run.stages) if (!redo.has(s.id) && s.needs.some((n) => redo.has(n))) { redo.add(s.id); grew = true; }
    }
    // A new cover keeps the same file name, so the post draft that points to it does not need redoing (and asking again).
    if (stageId && LEAFY.has(stageId)) for (const x of [...redo]) if (x !== stageId && run.stages.find((s) => s.id === x)?.status === 'done') redo.delete(x);
    if (!redo.size) throw new HttpError(400, 'Nothing to retry.');
    if (run.stages.some((s) => redo.has(s.id) && s.status === 'running')) throw new HttpError(409, 'That step is still running. Stop it first, or wait for it to finish.');
    history.saveAllEdits(this, run); // nothing on disk is lost, whatever the new attempt does
    this.restoreRender(run);
    // Pick up pipeline edits made since the run started (instructions, outputs), keeping the stage list.
    try {
      const fresh = keepModels(getPipeline(run.pipelineId), run.pipeline);
      if (fresh.stages.map((s) => s.id).join() === run.pipeline.stages.map((s) => s.id).join()) {
        run.pipeline = fresh;
        for (const st of run.stages) { const f = fresh.stages.find((x) => x.id === st.id); if (f) { st.needs = f.needs; st.gate = f.gate; } }
      } else if (!fresh.problems?.length && run.stages.every((s) => fresh.stages.some((f) => f.id === s.id))) {
        // Stages were added to the pipeline (for example a look preview): add them to this run and redo them too.
        const have = new Map(run.stages.map((s) => [s.id, s]));
        let n = run.stages.length;
        run.stages = topoOrder(fresh).map((f) => {
          const old = have.get(f.id);
          if (old) { old.needs = f.needs; old.gate = f.gate; old.agent = f.agent; return old; }
          n += 1; redo.add(f.id);
          this.log(run, { stage: f.id, kind: 'info', text: `New step "${f.id}" added from the updated pipeline.` });
          return { id: f.id, agent: f.agent, folder: `${pad(n)}-${f.id}`, needs: f.needs, gate: f.gate, status: 'pending', costUsd: 0 };
        });
        run.pipeline = fresh;
        for (let grew = true; grew;) { grew = false; for (const x of run.stages) if (!redo.has(x.id) && x.needs.some((d) => redo.has(d))) { redo.add(x.id); grew = true; } }
      }
    } catch { /* pipeline removed or a test run */ }
    const target = run.stages.find((x) => x.id === stageId);
    if (note && target) {
      const text = String(note).trim();
      if (only) { target.itemNotes ||= {}; for (const k of only) target.itemNotes[k] = [...(target.itemNotes[k] || []), text]; } else target.notes = [...(target.notes || []), text];
    }
    for (const s of run.stages) {
      if (!redo.has(s.id)) continue;
      if (s === target && s.skipped) { delete s.skipped; delete s.summary; delete s.say; } // asked for by name: it runs after all
      const fan = !!run.pipeline.stages.find((x) => x.id === s.id)?.forEach;
      // The step the user asked for runs, even if nothing changed. So does one that was cut off. The steps after it run only if
      // their inputs changed. A step with items that failed redoes only the items that did not finish.
      const cut = s.status === 'failed' || (s.status === 'cancelled' && s.stoppedWhileRunning);
      const on = goOn && s === target && !only && s.status === 'failed' && s.kind === 'agent' && s.sessionId && !s.modelFailed && !s.goneOn && !s.questions?.length ? { session: s.sessionId, error: short(s.error || 'it stopped.', 600) } : null;
      if (on) setAsideHandoff(path.join(this.runDir(run.id), s.folder));
      else if (s === target && only) { s.forceItems = [...new Set([...(s.forceItems || []), ...only])]; for (const k of only) delete s.itemRun?.[k]; }
      else if (s === target ? !(fan && s.status !== 'done') : cut && !fan) { s.force = true; delete s.itemRun; }
      // The step you are answering or correcting keeps its approval; later steps ask again if their inputs changed.
      this.reset(run, s, { keepApproval: s === target && s.approvedAt });
      if (on) { s.resumeSession = on.session; s.resumeWhy = 'retry'; s.fixNote = on.error; s.goneOn = true; } else delete s.goneOn;
      delete s.forkSession; delete s.forkProvider; delete s.forkConnection; delete s.branchFrom;
    }
    if (fork && target) {
      if (only) target.itemFork = Object.fromEntries(only.map((k) => [k, fork]));
      else { target.forkSession = fork.sessionId; target.forkProvider = fork.provider; target.forkConnection = fork.connection; target.branchFrom = fork.v; }
    }
    run.status = 'running'; delete run.finishedAt;
    this.log(run, { kind: 'info', text: `Retrying: ${[...redo].join(', ')}` });
    this.save(run);
    this.tick(run);
    return run;
  }

  stageFiles(id, stageId) {
    const run = this.get(id);
    const s = run.stages.find((x) => x.id === stageId);
    if (!s) throw new HttpError(404, 'Stage not found');
    const dir = path.join(this.runDir(id), s.folder);
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => { const full = path.join(e.parentPath || e.path, e.name); return { path: path.relative(dir, full), size: fs.statSync(full).size }; })
      .slice(0, 300);
  }
}
