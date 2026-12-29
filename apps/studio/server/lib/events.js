// Reads the JSON lines each provider's CLI prints, into two things: readable log entries (returned), and the state of
// the session: { sessionId, text, error, usage, costUsd, models }. Usage has one shape for every provider:
// { turns, ms, input, output, cacheRead, cacheWrite }, where input is only the tokens that were not read from the cache.
import path from 'node:path';
import { P } from './util.js';

const short = (s, n = 220) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
};

function summarizeToolInput(name, input = {}) {
  const pick = input.command || input.file_path || input.path || input.pattern || input.url || input.query
    || input.skill || input.description || input.prompt || '';
  let s = short(pick, 180);
  if (input.file_path && P.root && String(input.file_path).startsWith(P.root)) s = short(path.relative(P.root, input.file_path), 180);
  return s;
}

function resultText(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map((c) => c.text || (c.type === 'image' ? '[image]' : '')).join(' ');
  return '';
}

/** Turn one stream-json line from Claude Code into zero or more readable log entries. */
export function claudeLines(ev) {
  const out = [];
  const sub = ev.parent_tool_use_id ? 'subagent' : undefined;
  if (ev.type === 'system' && ev.subtype === 'init') {
    out.push({ kind: 'system', text: `Claude Code session started · model ${ev.model || '?'} · tools: ${(ev.tools || []).join(', ') || 'none'}`
      + (ev.skills?.length ? ` · ${ev.skills.length} skills` : '') });
  } else if (ev.type === 'system' && ev.subtype === 'permission_denied') {
    out.push({ kind: 'error', text: `Permission denied: ${short(ev.message || ev.tool_name, 300)}` });
  } else if (ev.type === 'assistant') {
    for (const c of ev.message?.content || []) {
      if (c.type === 'text' && c.text?.trim()) out.push({ kind: 'text', text: c.text.trim(), sub });
      else if (c.type === 'tool_use') out.push({ kind: 'tool', tool: c.name, text: `${c.name}  ${summarizeToolInput(c.name, c.input)}`, sub });
    }
  } else if (ev.type === 'user') {
    const content = ev.message?.content;
    if (Array.isArray(content)) {
      for (const c of content) {
        if (c.type === 'tool_result') {
          const t = short(resultText(c.content), 300);
          if (c.is_error) out.push({ kind: 'error', text: `Tool error: ${t}`, sub });
          else if (t) out.push({ kind: 'toolresult', text: t, sub });
        }
      }
    }
  } else if (ev.type === 'result' || ('total_cost_usd' in ev && 'duration_ms' in ev)) {
    const secs = ev.duration_ms ? (ev.duration_ms / 1000).toFixed(1) : '?';
    const cost = typeof ev.total_cost_usd === 'number' ? `$${ev.total_cost_usd.toFixed(4)}` : '';
    out.push({ kind: ev.is_error ? 'error' : 'result', text: `${ev.is_error ? 'Stage ended with an error' : 'Stage finished'} · ${secs}s · ${ev.num_turns ?? '?'} turns ${cost ? `· ${cost}` : ''}${ev.is_error && ev.result ? ` · ${short(ev.result, 300)}` : ''}` });
  }
  return out;
}

/** Usage numbers from a Claude Code result event. */
const claudeUsage = (r) => {
  const u = r.usage || {};
  return { turns: r.num_turns, ms: r.duration_ms, input: u.input_tokens || 0, output: u.output_tokens || 0, cacheRead: u.cache_read_input_tokens || 0, cacheWrite: u.cache_creation_input_tokens || 0 };
};

export function readClaude(ev, st) {
  if (ev.type === 'system' && ev.subtype === 'init') { st.sessionId = ev.session_id; if (ev.model) st.models = [ev.model]; }
  // Until the result arrives, add up what each message used: a session that is stopped never sends a result.
  if (ev.type === 'assistant' && ev.message?.usage && !st.ended) {
    st.messages ||= new Map(); st.messages.set(ev.message.id || st.messages.size, ev.message.usage);
    const u = { turns: st.messages.size, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
    for (const m of st.messages.values()) { u.input += m.input_tokens || 0; u.output += m.output_tokens || 0; u.cacheRead += m.cache_read_input_tokens || 0; u.cacheWrite += m.cache_creation_input_tokens || 0; }
    st.usage = u;
  }
  if (ev.type === 'result' || ('total_cost_usd' in ev && 'duration_ms' in ev)) {
    st.ended = true; st.usage = claudeUsage(ev); st.text = ev.result || '';
    if (typeof ev.total_cost_usd === 'number') st.costUsd = ev.total_cost_usd;
    if (ev.modelUsage) st.models = Object.keys(ev.modelUsage);
    if (ev.is_error) st.error = String(ev.result || ev.subtype || 'The session ended with an error.');
  }
  return claudeLines(ev);
}

const message = (e) => (typeof e === 'string' ? e : e?.message || (e ? JSON.stringify(e) : ''));

/** codex exec --json: thread.started, turn.started, item.started/completed, turn.completed (usage), turn.failed, error. */
export function readCodex(ev, st) {
  if (ev.type === 'thread.started') { st.sessionId = ev.thread_id; return [{ kind: 'system', text: 'Codex session started' }]; }
  if (ev.type === 'turn.completed') {
    const u = ev.usage || {}; const cached = u.cached_input_tokens || 0; const was = st.usage || {};
    st.usage = { turns: (was.turns || 0) + 1, input: (was.input || 0) + Math.max(0, (u.input_tokens || 0) - cached), output: (was.output || 0) + (u.output_tokens || 0), cacheRead: (was.cacheRead || 0) + cached, cacheWrite: 0 };
    st.error = null; // an error earlier in the turn that Codex recovered from
    return [{ kind: 'result', text: `Codex finished · ${st.usage.input + cached} tokens in, ${st.usage.output} out` }];
  }
  if (ev.type === 'turn.failed' || ev.type === 'error') {
    st.error = message(ev.error) || message(ev.message) || 'The session ended with an error.';
    return [{ kind: 'error', text: `Codex: ${short(st.error, 300)}` }];
  }
  const it = ev.item;
  if (!it || !/^item\./.test(ev.type || '')) return [];
  if (ev.type === 'item.started') return it.type === 'command_execution' ? [{ kind: 'tool', tool: 'Bash', text: `Bash  ${short(it.command, 180)}` }] : [];
  if (ev.type !== 'item.completed') return [];
  if (it.type === 'agent_message') { st.text = it.text || ''; return st.text.trim() ? [{ kind: 'text', text: st.text.trim() }] : []; }
  if (it.type === 'command_execution') { const bad = it.status === 'failed' || (it.exit_code != null && it.exit_code !== 0); const out = short(it.aggregated_output, 300); return bad ? [{ kind: 'error', text: `Tool error: ${out || short(it.command, 180)}` }] : out ? [{ kind: 'toolresult', text: out }] : []; }
  if (it.type === 'file_change') return [{ kind: 'tool', tool: 'Edit', text: `Edit  ${short((it.changes || []).map((c) => c.path).join(', '), 180)}` }];
  if (it.type === 'mcp_tool_call') return [{ kind: 'tool', tool: it.tool, text: `${it.server || 'app'}  ${it.tool || ''}` }];
  if (it.type === 'web_search') return [{ kind: 'tool', tool: 'WebSearch', text: `WebSearch  ${short(it.query, 180)}` }];
  if (it.type === 'error') return [{ kind: 'error', text: `Codex: ${short(message(it.message || it), 300)}` }];
  return [];
}

/** gemini --output-format stream-json. */
export function readGemini(ev, st) {
  if (ev.type === 'init') { st.sessionId = ev.session_id; if (ev.model) st.models = [ev.model]; return [{ kind: 'system', text: `Gemini session started${ev.model ? ` · model ${ev.model}` : ''}` }]; }
  if (ev.type === 'message' && ev.role !== 'user') { st.text = ev.delta ? st.text + (ev.content || '') : ev.content || ''; return ev.delta || !ev.content ? [] : [{ kind: 'text', text: ev.content }]; }
  if (ev.type === 'tool_use') return [{ kind: 'tool', tool: ev.tool_name, text: `${ev.tool_name}  ${short(JSON.stringify(ev.parameters || {}), 180)}` }];
  if (ev.type === 'tool_result' && ev.status === 'error') return [{ kind: 'error', text: `Tool error: ${short(message(ev.error || ev.output), 300)}` }];
  if (ev.type === 'error') { if (ev.severity !== 'warning') st.error = message(ev.message || ev.error); return [{ kind: 'error', text: `Gemini: ${short(message(ev.message || ev.error), 300)}` }]; }
  if (ev.type === 'result') {
    const u = ev.stats || {}; const cached = u.cached || 0;
    st.usage = { turns: 1, input: Math.max(0, (u.input_tokens || 0) - cached), output: u.output_tokens || 0, cacheRead: cached, cacheWrite: 0 };
    st.error = ev.status && ev.status !== 'success' ? message(ev.error) || 'The session ended with an error.' : null;
    return [{ kind: st.error ? 'error' : 'result', text: st.error ? `Gemini: ${short(st.error, 300)}` : `Gemini finished${st.text ? ` · ${short(st.text, 300)}` : ''}` }];
  }
  return [];
}

/** openrouter-step.js: start, usage (also when the answer was no good), done or error. */
export function readOpenRouter(ev, st) {
  if (ev.type === 'start') { st.sessionId = ev.id; st.models = [ev.model]; return [{ kind: 'system', text: `Asking ${ev.model} through OpenRouter` }]; }
  if (ev.type === 'usage') {
    st.usage = { turns: 1, ms: ev.ms, input: ev.input, output: ev.output, cacheRead: ev.cacheRead, cacheWrite: 0 };
    st.costUsd = ev.costUsd; if (ev.model) st.models = [ev.model];
    return [{ kind: 'result', text: `Answer received · ${ev.input + ev.cacheRead} tokens in, ${ev.output} out${ev.costUsd == null ? '' : ` · $${ev.costUsd.toFixed(4)}`}` }];
  }
  if (ev.type === 'done') { st.text = `Wrote ${ev.files.join(', ')}`; return [{ kind: 'text', text: st.text }]; }
  if (ev.type === 'error') { st.error = message(ev.message); return [{ kind: 'error', text: short(st.error, 300) }]; }
  return [];
}
