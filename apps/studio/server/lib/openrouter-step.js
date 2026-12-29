// One OpenRouter request, started by the Studio for one step. Reads { model, effort, maxTokens, messages, dir, outputs }
// on standard input, writes the answered files into the step's folder, and prints what happened as JSON lines.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import * as vault from './vault.js';
import { BASE, filesIn } from './openrouter.js';

let key = '';
const say = (o) => { const t = JSON.stringify(o); process.stdout.write(`${key ? t.split(key).join('[key]') : t}\n`); };
const WHY = { 401: 'OpenRouter refused the key.', 402: 'Your OpenRouter credit is used up.', 403: 'OpenRouter blocked this request.', 429: 'OpenRouter is limiting requests right now.' };

async function main() {
  let text = ''; for await (const c of process.stdin) text += c;
  const o = JSON.parse(text);
  key = vault.secret('openrouter') || '';
  if (!key) throw new Error('No OpenRouter key is saved.');
  say({ type: 'start', id: `or-${randomUUID()}`, model: o.model });
  const t0 = Date.now();
  const r = await fetch(`${BASE}/chat/completions`, {
    method: 'POST', redirect: 'error', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: o.model, messages: o.messages, stream: true, max_tokens: o.maxTokens, ...(o.effort ? { reasoning: { effort: o.effort } } : {}) }),
  });
  if (!r.ok) {
    const e = (await r.json().catch(() => ({}))).error;
    throw new Error(`${WHY[r.status] || `OpenRouter answered ${r.status}.`}${e?.message ? ` ${String(e.message).slice(0, 300)}` : ''}`);
  }
  // Streamed, so a long answer never hits a waiting limit. The last piece carries the usage and the price.
  let buf = ''; let answer = ''; let end = ''; let usage = null; let model = o.model; let failed = '';
  const piece = (l) => {
    if (!l.startsWith('data:')) return; // keep-alive notes start with ":"
    const d = l.slice(5).trim(); if (!d || d === '[DONE]') return;
    const ev = JSON.parse(d);
    if (ev.error) failed = `OpenRouter stopped: ${String(ev.error.message || ev.error.code).slice(0, 300)}`;
    if (ev.model) model = ev.model;
    if (ev.usage) usage = ev.usage;
    const c = ev.choices?.[0]; answer += c?.delta?.content || ''; end = c?.finish_reason || end;
  };
  const dec = new TextDecoder();
  // A dropped answer is not asked for again (it may already be paid for): the step goes to Claude instead.
  try {
    for await (const chunk of r.body) { buf += dec.decode(chunk, { stream: true }); let i; while ((i = buf.indexOf('\n')) >= 0) { piece(buf.slice(0, i).trim()); buf = buf.slice(i + 1); } }
    piece(buf.trim());
  } catch { end = ''; }
  // What was used is reported first: a bad answer still costs money. If the stream broke before the price came, the
  // tokens are a rough count and the price stays unknown.
  usage ||= { prompt_tokens: Math.round(JSON.stringify(o.messages).length / 4), completion_tokens: Math.round(answer.length / 4) };
  const cached = usage.prompt_tokens_details?.cached_tokens || 0;
  say({ type: 'usage', model, ms: Date.now() - t0, costUsd: typeof usage.cost === 'number' ? usage.cost : null, input: Math.max(0, (usage.prompt_tokens || 0) - cached), cacheRead: cached, output: usage.completion_tokens || 0, reasoning: usage.completion_tokens_details?.reasoning_tokens || 0 });
  if (failed) throw new Error(failed);
  if (end === 'length') throw new Error('The answer was cut off at the length limit.');
  if (!end) throw new Error('The answer stopped halfway.');
  const files = filesIn(answer, o.outputs);
  fs.mkdirSync(o.dir, { recursive: true });
  for (const [name, content] of Object.entries(files)) { const f = path.join(o.dir, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, content); }
  say({ type: 'done', files: Object.keys(files) });
}

main().catch((e) => { say({ type: 'error', message: `${e.message}${e.cause?.code ? ` (${e.cause.code})` : ''}` }); process.exitCode = 1; });
