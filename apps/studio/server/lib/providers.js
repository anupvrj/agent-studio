// AI providers: the program an agent session runs in. Claude (Claude Code) is the default and fully supported. Codex and
// Gemini run through their own CLIs, OpenRouter through one web request. Every provider with tools reaches the Studio's
// apps through the same tool gateway (MCP at /mcp). Who signs in and who pays is a connection (connections.js): Claude
// Code runs for both claude-plan and claude-key, Codex for both codex-plan and openai-key.
//
// As an adapter for agent sessions (used by sessions.js) a provider has:
//   launch({ agent, model, effort, label, resumeId, fork, allowed, denied, addDirs, budgetUsd, mcpConfig })
//     -> { cmd, args, env, prefix }   the command for one headless session; the prompt goes to its standard input
//   read(event, state)                one line of its JSON output -> log entries, and usage, cost and errors in one shape
//   textOnly                          no tools: it gets the step's files as text (needs `io`), see openrouter.js
//   canResume / canFork               whether it can carry on, or branch from, an earlier session
//
// status, signIn, signOut and test at the end keep the older /api/providers routes working on top of the connections.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { P, HttpError } from './util.js';
import * as connections from './connections.js';
import * as sandbox from './sandbox.js';
import * as openrouterApi from './openrouter.js';
import { readClaude, readCodex, readGemini, readOpenRouter } from './events.js';

/** Agents on other providers do not load Claude's agent file or skills by themselves: they get the text and the paths. */
function instructionsFor(agent) {
  const text = fs.readFileSync(path.join(P.agentsDir, `${agent.name}.md`), 'utf8').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').trim();
  const skills = (agent.skills || []).map((n) => [n, path.join(P.enabledSkillsDir, n, 'SKILL.md')]).filter(([, f]) => fs.existsSync(f));
  return skills.length ? `${text}\n\n# Skills\n\nA skill is a guide in a file. Where your instructions tell you to use one of these, read its file first:\n\n${skills.map(([n, f]) => `- ${n}: ${f}`).join('\n')}` : text;
}

// ---------- Claude (Claude Code CLI) ----------
const claude = {
  id: 'claude', name: 'Claude', vendor: 'Anthropic', beta: false, cli: connections.CLAUDE,
  models: [{ id: 'inherit', label: 'Agent default' }, { id: 'sonnet', label: 'Sonnet' }, { id: 'opus', label: 'Opus' }, { id: 'haiku', label: 'Haiku' }],
  signInMethods: ['claude.ai'],
  canResume: true, canFork: true, read: readClaude,
  launch({ agent, model, effort, label, resumeId, fork, allowed, denied, addDirs, budgetUsd, mcpConfig, claudeApps, fence = {} }) {
    // The session's own limits (sandbox.js). Settings given here win over the settings files.
    const args = ['-p', '--settings', JSON.stringify(sandbox.claudeSettings(agent, fence)), '--agent', agent.name, '--output-format', 'stream-json', '--verbose',
      '--permission-mode', agent.permissionMode === 'default' ? 'acceptEdits' : agent.permissionMode];
    if (addDirs?.length) args.push('--add-dir', ...addDirs);
    if (label) args.push('--name', label);
    if (resumeId) args.push('--resume', resumeId);
    if (resumeId && fork) args.push('--fork-session');
    if (model) args.push('--model', model);
    if (effort) args.push('--effort', effort);
    if (budgetUsd) args.push('--max-budget-usd', String(budgetUsd));
    if (denied?.length) args.push('--disallowedTools', denied.join(','));
    // Agents that need no connector (ElevenLabs and so on) start with this project's skills only, not the ~300 user
    // plugin skills and connector tools that would sit in their context on every turn.
    // They get no connector of the Claude account either, only the Studio's own tools: those ask before they send or spend.
    // `claudeApps`: it has an app that is signed in through Claude Code (Figma). Both options would hide that server.
    if (!agent.extraTools.length && !claudeApps) args.push('--setting-sources', 'project,local', '--strict-mcp-config');
    if (allowed?.length) args.push('--allowedTools', allowed.join(','));
    // Apps the agent may use come through the Studio's tool gateway (one MCP server, credentials stay in the vault).
    if (mcpConfig) args.push('--mcp-config', mcpConfig.file);
    return { cmd: this.cli, args, env: {} };
  },
};

// ---------- Gemini (gemini CLI: Google sign-in or a Gemini API key) ----------
const gemini = {
  id: 'gemini', name: 'Gemini', vendor: 'Google', beta: true, cli: connections.GEMINI,
  models: [{ id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' }, { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' }],
  signInMethods: ['google', 'apiKey'],
  canResume: false, canFork: false, read: readGemini,
  launch({ agent, model, mcpConfig }) {
    const env = {};
    if (mcpConfig) {
      // gemini reads MCP servers from a settings file; the Studio writes one with only the gateway in it.
      const f = path.join(path.dirname(mcpConfig.file), `${path.basename(mcpConfig.file, '.json')}.gemini.json`);
      fs.writeFileSync(f, JSON.stringify({ mcpServers: { studio: { httpUrl: mcpConfig.url, headers: { Authorization: `Bearer ${mcpConfig.token}` }, trust: false } } }, null, 2), { mode: 0o600 });
      env.GEMINI_CLI_SYSTEM_SETTINGS_PATH = f;
    }
    const args = ['-p', 'Follow the agent instructions and the task given on standard input.', '--output-format', 'stream-json',
      '--approval-mode', agent.permissionMode === 'bypassPermissions' ? 'yolo' : 'auto_edit'];
    if (model && model !== 'inherit') args.push('-m', model);
    return { cmd: this.cli, args, env, prefix: instructionsFor(agent) };
  },
};

// ---------- OpenAI (codex CLI: ChatGPT sign-in or an OpenAI API key) ----------
// Codex starts for one step and ends with it. It leaves out the user's personal Codex settings (plugins, computer use, helper
// programs), starts no helpers of its own and no background server: less memory, and nothing stays open.
const openai = {
  id: 'openai', name: 'Codex', vendor: 'OpenAI', beta: true, cli: connections.CODEX,
  models: [{ id: 'gpt-6.3-astra', label: 'GPT-6.3 Astra' }, { id: 'gpt-6.2-sol', label: 'GPT-6.2 Sol' }, { id: 'gpt-6.1-terra', label: 'GPT-6.1 Terra' }, { id: 'gpt-6-luna', label: 'GPT-6 Luna' }],
  signInMethods: ['chatgpt', 'apiKey'],
  canResume: true, canFork: true, read: readCodex,
  launch({ agent, model, effort, resumeId, fork, mcpConfig, denied = [], fence = {} }) {
    const env = {};
    // Every option goes before `resume` or `fork`: those keep the earlier session's folder and sandbox.
    const args = ['exec', '--json', ...connections.QUIET, '-C', P.root, ...sandbox.codexArgs(agent, fence)];
    if (model && model !== 'inherit') args.push('-m', model);
    if (effort) args.push('--effort', effort);
    args.push('--web-search', (agent.tools || []).includes('WebSearch') && !denied.includes('WebSearch') ? 'live' : 'disabled');
    if (mcpConfig) {
      env.STUDIO_GATEWAY_TOKEN = mcpConfig.token;
      args.push('-c', `mcp_servers.studio.url=${JSON.stringify(mcpConfig.url)}`, '-c', 'mcp_servers.studio.bearer_token_env_var="STUDIO_GATEWAY_TOKEN"');
    }
    if (resumeId) args.push(fork ? 'fork' : 'resume', resumeId); else args.push('--no-subagents'); // a resumed session keeps its choice
    args.push('-'); // the prompt comes on stdin
    return { cmd: this.cli, args, env, prefix: instructionsFor(agent) };
  },
};

// ---------- OpenRouter (an API key; one web request per step, no program to install) ----------
const openrouter = {
  id: 'openrouter', name: 'OpenRouter', vendor: 'OpenRouter', beta: true, stepsOnly: true, textOnly: true,
  models: openrouterApi.MODELS, signInMethods: ['apiKey'],
  canResume: false, canFork: false, read: readOpenRouter,
  launch({ agent, model, effort, prompt, io, maxTokens }) {
    return { cmd: process.execPath, args: [fileURLToPath(new URL('./openrouter-step.js', import.meta.url))], env: {},
      stdin: JSON.stringify({ model: model || openrouterApi.MODELS[0].id, effort: effort === 'max' || effort === 'xhigh' ? 'high' : effort || undefined, maxTokens: maxTokens || openrouterApi.MAX_TOKENS,
        messages: openrouterApi.messages({ agent, prompt, io }), dir: io.dir, outputs: io.outputs.map(({ file }) => ({ file })) }) };
  },
};

export const PROVIDERS = { claude, gemini, openai, openrouter };
export const get = (id) => {
  const p = PROVIDERS[id || 'claude'];
  if (!p) throw new HttpError(400, `Unknown AI provider: ${id}`);
  return p;
};
export function catalog() {
  return Object.values(PROVIDERS).map((p) => ({ id: p.id, name: p.name, vendor: p.vendor, beta: p.beta, models: p.models, signInMethods: p.signInMethods, stepsOnly: p.stepsOnly, cli: p.cli ? path.basename(p.cli) : null }));
}

// ---------- the older way in: one status per provider ----------
/** OpenAI has two connections. The older page shows them as one: the ChatGPT plan first, else the key. */
export async function status(id = 'claude', o = {}) {
  get(id);
  const st = await connections.status(connections.forProvider(id), o);
  if (id !== 'openai' || st.signedIn) return st;
  const key = await connections.status('openai-key', o);
  return key.signedIn ? { ...key, expired: undefined } : st;
}
export const signIn = async (id, body = {}) => {
  get(id);
  const r = await connections.signIn(id === 'openai' && body.apiKey ? 'openai-key' : connections.forProvider(id), body);
  return r.jobId ? { ...r, id: r.jobId } : r;
};
export async function signOut(id) {
  get(id);
  if (id === 'openai') await connections.signOut('openai-key');
  return connections.signOut(connections.forProvider(id));
}
export async function test(id) {
  get(id);
  const plan = connections.forProvider(id);
  const st = id === 'openai' ? await connections.status(plan) : null;
  return connections.test(st && !st.signedIn && !st.expired && (await connections.status('openai-key')).signedIn ? 'openai-key' : plan);
}
export const bust = (id) => { if (!id) return connections.bust(); connections.bust(connections.forProvider(id)); if (id === 'openai') connections.bust('openai-key'); };
/** Is it signed in? `connection` narrows it down when the provider has more than one. This is the runner's gate. */
export const known = (id = 'claude', connection) => connections.known(connection || connections.forProvider(id));
/** Who pays for this provider's work: 'api' (charged per use) or 'plan'. undefined = not checked yet. */
export function billing(id = 'claude') {
  const c = connections.forProvider(id);
  return connections.paid(c) ? 'api' : connections.lastStatus(c)?.signedIn ? 'plan' : undefined;
}
/** The name of the Claude plan ("Max"), when known. */
export const planName = () => connections.lastStatus('claude-plan')?.plan || '';
for (const [id, p] of Object.entries(PROVIDERS)) Object.assign(p, { status: (o) => status(id, o), signIn: (b) => signIn(id, b), signOut: () => signOut(id), test: () => test(id) });
