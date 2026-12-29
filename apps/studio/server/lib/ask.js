// One short question to the AI that runs the chat (settings.chatRef): replies in chats, a drafted agent, the review of an
// import. It only reads. Runs on Claude Code or Codex, always with that one connection's account.
import { spawn } from 'node:child_process';
import { P, HttpError, subscriptionEnv } from './util.js';
import { parseRef } from './refs.js';
import { readCodex } from './events.js';
import * as connections from './connections.js';
import * as settings from './settings.js';
import * as sandbox from './sandbox.js';

const HELPER = { name: 'helper', tools: [], disallowedTools: [] }; // it only reads, and never the vault or the Studio's own data
export const chatConnection = () => parseRef(settings.get().chatRef).connection;

/** -> { text, costUsd }. Throws 401 when the chat's connection is not ready. `model` is the Claude model to use when the user chose none. */
export async function ask(prompt, { cwd = P.root, tools = ['Read', 'Glob', 'Grep'], model = 'sonnet', timeoutMs = 240000 } = {}) {
  const c = parseRef(settings.get().chatRef);
  await connections.requireReady(c.connection);
  const codex = c.provider === 'openai'; const name = connections.def(c.connection).name;
  // Helpers skip MCP servers and slash commands: they only need the prompt, and this keeps each call cheap.
  const args = codex
    ? ['exec', '--json', '--ephemeral', '--no-subagents', ...connections.QUIET, '-C', cwd, ...sandbox.codexArgs(HELPER, {}, { readOnly: true }), '-m', c.model || 'gpt-6.2-sol', '--web-search', 'disabled', '-']
    : ['-p', '--settings', JSON.stringify(sandbox.claudeSettings(HELPER, {})), '--output-format', 'json', '--model', c.model || model, '--no-session-persistence', '--strict-mcp-config', '--disable-slash-commands',
      '--permission-mode', 'default', '--setting-sources', 'project,local', '--tools', tools.join(','), ...(tools.length ? ['--allowedTools', tools.join(',')] : [])];
  const r = await new Promise((resolve, reject) => {
    const child = spawn(codex ? connections.CODEX : connections.CLAUDE, args, { cwd, env: subscriptionEnv({}, connections.envFor(c.connection)), stdio: ['pipe', 'pipe', 'pipe'] });
    let out = ''; let err = '';
    const timer = setTimeout(() => { child.kill('SIGTERM'); reject(new HttpError(504, `${name} took too long to answer.`)); }, timeoutMs);
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.stdin.on('error', () => { /* ended before it read the prompt; its exit says why */ });
    child.on('error', (e) => { clearTimeout(timer); reject(new HttpError(500, `Could not start ${name}: ${e.message}`)); });
    child.on('close', (code) => { clearTimeout(timer); resolve({ out, err, code }); });
    child.stdin.end(prompt);
  });
  let text = ''; let error = ''; let costUsd;
  if (codex) {
    const st = {};
    for (const l of r.out.split('\n')) { let ev; try { ev = JSON.parse(l); } catch { continue; } if (ev && typeof ev === 'object') readCodex(ev, st); }
    text = st.text || ''; costUsd = st.costUsd ?? undefined; error = st.error || (r.code ? `exit ${r.code}: ${r.err.slice(0, 500)}` : '');
  } else {
    try { const j = JSON.parse(r.out); text = j.result || ''; costUsd = j.total_cost_usd; if (j.is_error) error = j.result || 'Claude returned an error.'; } catch { error = `exit ${r.code}: ${(r.err || r.out).slice(0, 500)}`; }
  }
  if (!error) { connections.worked(c.connection); return { text, costUsd }; }
  if (connections.signInRefused(error, c.provider)) { connections.signInFailed(c.connection); throw new connections.SignedOutError(c.connection); }
  throw new HttpError(502, `${name} could not answer: ${error}`);
}
