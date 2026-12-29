// Claude models an agent can run on: what each costs, how much it can read, and which one fits which agent.
// Prices are Anthropic's API list prices per million tokens. On a Claude subscription, Claude Code bills
// usage against the plan, but these prices are still what the Studio shows as run cost.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { P, readJson, writeJson, HttpError } from './util.js';
import { claudeEnv } from './claude-home.js';
import { getAgent, saveAgent, listAgents } from './agents.js';

export const CATALOG_DATE = '2026-11-03';

export const MODELS = [
  { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', family: 'Opus', context: 1_000_000, maxOutput: 128_000, input: 4, output: 20, cacheRead: 0.2,
    tag: 'Best value for hard work', blurb: 'Top quality for writing, design and complex HyperFrames code. Cheaper than Opus 5 and 4.8.' },
  { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', family: 'Sonnet', context: 1_000_000, maxOutput: 128_000, input: 2, output: 10, cacheRead: 0.1,
    tag: 'Everyday workhorse', blurb: 'Fast and capable for research, analysis, tool use and most pipeline steps.' },
  { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', family: 'Haiku', context: 1_000_000, maxOutput: 128_000, input: 0.1, output: 0.5,
    tag: 'Cheapest', blurb: 'Very cheap and quick for simple, well-defined steps like running ffmpeg, mixing and rendering.' },
  { id: 'claude-opus-5', name: 'Claude Opus 5', family: 'Opus', context: 1_000_000, maxOutput: 128_000, input: 5, output: 25, older: true },
  { id: 'claude-opus-4-8', name: 'Claude Opus 4.8', family: 'Opus', context: 1_000_000, maxOutput: 128_000, input: 5, output: 25, older: true },
  { id: 'claude-opus-4-7', name: 'Claude Opus 4.7', family: 'Opus', context: 1_000_000, maxOutput: 128_000, input: 5, output: 25, older: true },
  { id: 'claude-sonnet-5', name: 'Claude Sonnet 5', family: 'Sonnet', context: 1_000_000, maxOutput: 128_000, input: 2, output: 10, older: true },
  { id: 'claude-sonnet-4-6', name: 'Claude Sonnet 4.6', family: 'Sonnet', context: 1_000_000, maxOutput: 128_000, input: 3, output: 15, older: true },
  { id: 'claude-haiku-4-5', name: 'Claude Haiku 4.5', family: 'Haiku', context: 200_000, maxOutput: 64_000, input: 1, output: 5, older: true },
];

/** Short names Claude Code also understands. They follow the newest model of a family, so the price can change. */
export const ALIASES = [
  { id: 'inherit', name: 'Same as the main session', blurb: 'Uses whatever model Claude Code runs with.' },
  { id: 'opus', name: 'Latest Opus', follows: 'Opus' },
  { id: 'sonnet', name: 'Latest Sonnet', follows: 'Sonnet' },
  { id: 'haiku', name: 'Latest Haiku', follows: 'Haiku' },
];

/** Which model fits which agent, and why. Pinned to full IDs so the price shown is the price paid. */
export const RECOMMENDED = {
  'script-writer-agent': ['claude-opus-5-5', 'The script decides if the video works. Worth the best writer.'],
  'screen-writer-agent': ['claude-opus-5-5', 'Scene design and layout need strong visual judgment.'],
  'video-editor-agent': ['claude-opus-5-5', 'Writes long HyperFrames code that must render first time.'],
  'pipeline-conductor': ['claude-opus-5-5', 'Plans the whole run and recovers from failures.'],
  'hook-analyst-agent': ['claude-sonnet-5-5', 'Careful analysis, but mostly reading data. You chose the cheaper model.'],
  'style-analyst-agent': ['claude-sonnet-5-5', 'Measures frames and writes a guide. You chose the cheaper model.'],
  'research-agent': ['claude-sonnet-5-5', 'Many web searches and reads; Sonnet is fast and accurate here.'],
  'reference-breakdown-agent': ['claude-sonnet-5-5', 'Runs tools and describes frames; needs good vision, not top writing.'],
  'asset-hunter-agent': ['claude-sonnet-5-5', 'Searches, judges licences and fits; many tool calls.'],
  'video-validator-agent': ['claude-sonnet-5-5', 'Must catch real problems in frames and numbers.'],
  'voice-over-agent': ['claude-sonnet-5-5', 'Handles credits and re-takes; mistakes cost money.'],
  'bgm-sfx-agent': ['claude-sonnet-5-5', 'Picks music and sound cues with taste.'],
  'cut-editor-agent': ['claude-sonnet-5-5', 'Chooses the user\'s best lines and the cut rhythm.'],
  'publisher-agent': ['claude-sonnet-5-5', 'Writes the caption people read.'],
  'style-learner-agent': ['claude-sonnet-5-5', 'Same job shape as the style analyst.'],
  'voice-mixer-agent': ['claude-haiku-5-5', 'Fixed ffmpeg recipe; cheapest model is enough.'],
  'video-renderer-agent': ['claude-haiku-5-5', 'Runs the render commands and checks files.'],
  'footage-intake-agent': ['claude-haiku-5-5', 'Copies, probes and measures footage.'],
  'transcribe-agent': ['claude-haiku-5-5', 'Runs the transcriber and cleans the text.'],
};

const STATE = path.join(P.studio, 'models.json');
const state = () => readJson(STATE) || { checks: {} };

export function listModels() {
  const checks = state().checks;
  const inUse = {};
  for (const a of listAgents()) (inUse[a.model || 'inherit'] ||= []).push(a.name);
  const latest = (fam) => MODELS.find((m) => m.family === fam && !m.older);
  return {
    catalogDate: CATALOG_DATE,
    models: MODELS.map((m) => ({ ...m, check: checks[m.id], agents: inUse[m.id] || [] })),
    aliases: ALIASES.map((a) => ({ ...a, resolves: a.follows ? latest(a.follows)?.id : undefined, agents: inUse[a.id] || [] })),
    recommended: Object.fromEntries(Object.entries(RECOMMENDED).map(([k, [model, why]]) => [k, { model, why }])),
  };
}

export function priceFor(id) {
  const m = MODELS.find((x) => x.id === id) || MODELS.find((x) => x.family.toLowerCase() === id && !x.older);
  return m ? { input: m.input, output: m.output } : null;
}

/** One tiny call with no tools and a one-line system prompt, so the check costs well under a cent. */
export function checkModel(id) {
  if (!MODELS.some((m) => m.id === id) && !ALIASES.some((a) => a.id === id && a.id !== 'inherit')) throw new HttpError(400, 'Unknown model');
  return new Promise((resolve) => {
    const args = ['-p', '--output-format', 'json', '--model', id, '--no-session-persistence', '--strict-mcp-config', '--disable-slash-commands', '--tools', '', '--system-prompt', 'Reply with OK.'];
    const child = spawn(process.env.CLAUDE_BIN || 'claude', args, { cwd: P.studio, env: claudeEnv(), stdio: ['pipe', 'pipe', 'pipe'] });
    let out = ''; let err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.stdin.end('ping');
    const timer = setTimeout(() => child.kill(), 90_000);
    child.on('close', () => {
      clearTimeout(timer);
      let r;
      try {
        const j = JSON.parse(out);
        r = { ok: !j.is_error, servedBy: Object.keys(j.modelUsage || {})[0], costUsd: j.total_cost_usd, error: j.is_error ? String(j.result).slice(0, 300) : undefined };
      } catch { r = { ok: false, error: (err || out || 'No answer').slice(0, 300) }; }
      r.at = new Date().toISOString();
      const s = state(); s.checks[id] = r; writeJson(STATE, s);
      resolve(r);
    });
  });
}

/** Set one agent's model, or apply the recommendations to every agent listed. */
export function setAgentModel(name, model) {
  if (!MODELS.some((m) => m.id === model) && !ALIASES.some((x) => x.id === model)) throw new HttpError(400, 'Unknown model');
  const a = getAgent(name, { throwIfMissing: true });
  return saveAgent({ ...a, model }, { previousName: name });
}

export function applyRecommended(names) {
  const changed = [];
  for (const [name, [model]] of Object.entries(RECOMMENDED)) {
    if (names && !names.includes(name)) continue;
    const a = getAgent(name);
    if (!a || a.model === model) continue;
    saveAgent({ ...a, model }, { previousName: name });
    changed.push({ name, from: a.model, to: model });
  }
  return { changed };
}

fs.mkdirSync(P.studio, { recursive: true });
