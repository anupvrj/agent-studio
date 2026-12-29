#!/usr/bin/env node
// Fake Claude Code for run tests: plays one stage of a run without calling Anthropic.
// $FAKE_DIR/plan.json says what each stage does on each attempt, for example
//   { "cover": [{ "ask": ["Which title: 1) A, 2) B?"] }, "ok"], "edit": ["network", "ok"] }   (the last entry repeats)
// { "text": "..." } writes that text into the outputs; { "asset": "..." } also writes assets/a.txt; "lost" = the session to resume is gone.
// As CODEX_BIN it plays `codex exec --json` instead (same plan), and prints Codex's events.
// Every call is recorded in $FAKE_DIR/calls.jsonl as { stage, args, prompt, env (only the AI variables) }.
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const own = process.env.ANTHROPIC_API_KEY; // the Claude API key connection: the plan's sign-in does not matter to it
// $FAKE_DIR/claude-out = signed out of the plan; claude-expired = says it is signed in, but every request is refused.
// Like the real one, it keeps one sign-in per CLAUDE_CONFIG_DIR: a folder of its own starts signed out (signed-in = a file there).
const ownDir = process.env.CLAUDE_CONFIG_DIR && !own ? path.join(process.env.CLAUDE_CONFIG_DIR, 'signed-in') : null;
const planOut = () => (ownDir ? !fs.existsSync(ownDir) : fs.existsSync(path.join(process.env.FAKE_DIR, 'claude-out')));
if (argv[0] === 'auth' && argv[1] === 'login' && ownDir) fs.writeFileSync(ownDir, '');
if (argv[0] === 'auth' && argv[1] === 'status' && planOut()) { console.log('{"loggedIn":false,"authMethod":"none"}'); process.exit(0); }
if (argv[0] === 'auth' && argv[1] === 'logout') { if (ownDir) fs.rmSync(ownDir, { force: true }); else fs.writeFileSync(path.join(process.env.FAKE_DIR, 'claude-out'), ''); process.exit(0); }
if (argv[0] === 'auth') { console.log('{"loggedIn":true,"authMethod":"claude.ai","subscriptionType":"max"}'); process.exit(0); }
if (argv[0] === '--version') { console.log('0.0.0 (Fake Claude)'); process.exit(0); }

const codex = argv[0] === 'exec';
// $FAKE_DIR/codex-out = signed out; $FAKE_DIR/codex-expired = says it is signed in, but every request is refused.
const flag = (f) => path.join(process.env.FAKE_DIR, f);
if (argv[0] === 'login' && argv[1] === 'status') { const out = fs.existsSync(flag('codex-out')); console.error(out ? 'Not logged in' : 'Logged in using ChatGPT'); process.exit(out ? 1 : 0); }
// Like the real one, it keeps its sign-in in $CODEX_HOME, else ~/.codex.
const auth = path.join(process.env.CODEX_HOME || path.join(process.env.HOME, '.codex'), 'auth.json');
if (argv[0] === 'login') { fs.writeFileSync(auth, '{"tokens":"fake-chatgpt-token"}'); console.error('Open https://auth.openai.com/oauth/authorize?x=1 to sign in'); await new Promise((r) => setTimeout(r, 100)); fs.rmSync(flag('codex-out'), { force: true }); fs.rmSync(flag('codex-expired'), { force: true }); process.exit(0); }
if (argv[0] === 'logout') { fs.rmSync(auth, { force: true }); fs.writeFileSync(flag('codex-out'), ''); process.exit(0); }
if (codex && !process.env.OPENAI_API_KEY && fs.existsSync(flag('codex-expired'))) { console.log(JSON.stringify({ type: 'turn.failed', error: { message: 'Your access token could not be refreshed. Please log out and sign in again.' } })); process.exit(1); }
if (codex && !process.env.AGENT_STUDIO_STAGE) { console.log(JSON.stringify({ type: 'turn.completed', usage: {} })); process.exit(0); }

// The short questions of the Studio itself (ask.js). $FAKE_DIR/reader.json holds the answers for a chat message, by its words:
// { "make it short": { "actions": [...], "ask": "" } }. A message that is not there gets no usable answer.
if (!process.env.AGENT_STUDIO_STAGE) {
  let text = ''; for await (const c of process.stdin) text += c;
  const said = /<message>([\s\S]*)<\/message>/.exec(text)?.[1]; if (said === undefined || (!own && fs.existsSync(flag('claude-expired')))) { console.error('No answer for this in the tests.'); process.exit(1); }
  let all = {}; try { all = JSON.parse(fs.readFileSync(flag('reader.json'), 'utf8')); } catch { /* none */ }
  fs.appendFileSync(flag('asked.jsonl'), `${JSON.stringify({ said, args: argv })}\n`);
  console.log(JSON.stringify({ type: 'result', is_error: false, result: all[said] === undefined ? 'I can not say.' : JSON.stringify(all[said]), total_cost_usd: 0.001 })); process.exit(0);
}

const FAKE = process.env.FAKE_DIR; const ROOT = process.env.SUITE_ROOT;
const stageId = process.env.AGENT_STUDIO_STAGE; const runDir = path.join(ROOT, 'projects', process.env.AGENT_STUDIO_RUN);
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
let prompt = ''; for await (const c of process.stdin) prompt += c;

const callsFile = path.join(FAKE, 'calls.jsonl');
const before = fs.existsSync(callsFile) ? fs.readFileSync(callsFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
const attempt = before.filter((c) => c.stage === stageId).length;
fs.appendFileSync(callsFile, `${JSON.stringify({ stage: stageId, run: process.env.AGENT_STUDIO_RUN, args: argv, prompt, env: Object.fromEntries(Object.entries(process.env).filter(([k]) => /ANTHROPIC|OPENAI|CODEX_HOME|CODEX_API|OPENROUTER|GEMINI|GOOGLE|CLAUDE_CONFIG_DIR/.test(k) && !k.endsWith('_BIN'))) })}\n`);

const steps = readJson(path.join(FAKE, 'plan.json'), {})[stageId] || ['ok'];
const does = steps[Math.min(attempt, steps.length - 1)];
const [id, item] = stageId.split('#');
const run = readJson(path.join(runDir, 'run.json'), {});
const def = run.pipeline.stages.find((s) => s.id === id);
let dir = path.join(runDir, run.stages.find((s) => s.id === id).folder);
if (item) dir = /(\/\S+\/items\/\d+)/.exec(prompt.split('Your item').pop())[1];
const sid = `session-${stageId}-${attempt + 1}`;
const emit = (o) => console.log(JSON.stringify(o));
const end = (o, code) => {
  if (codex) { emit(o.is_error ? { type: 'turn.failed', error: { message: o.result } } : { type: 'item.completed', item: { id: 'i1', type: 'agent_message', text: 'done' } }); if (!o.is_error) emit({ type: 'turn.completed', usage: { input_tokens: 1000, cached_input_tokens: 400, output_tokens: 50 } }); process.exitCode = code; return; }
  emit({ type: 'result', is_error: false, result: 'done', total_cost_usd: 0.01, duration_ms: 5, num_turns: 1, usage: { input_tokens: 10, output_tokens: 5 }, ...o }); process.exitCode = code;
};
const handoff = (o) => fs.writeFileSync(path.join(dir, 'handoff.json'), JSON.stringify({ status: 'ok', outputs: [], summary: `${stageId} done`, questions: [], ...o }));

if (does === 'lost') { console.error('No conversation found with session ID: x'); process.exit(1); }
emit(codex ? { type: 'thread.started', thread_id: sid } : { type: 'system', subtype: 'init', session_id: sid, model: 'fake', tools: [] });
if (!codex && !own && fs.existsSync(flag('claude-expired'))) { emit({ type: 'result', is_error: true, result: 'API Error: 401 OAuth token has expired. Please run /login', total_cost_usd: 0 }); process.exit(1); }
// { "call": { "name": "mock__post", "args": {} } } calls a tool through the MCP config it was given, and keeps the answer in called.txt.
if (does.call) {
  const conf = readJson(argv[argv.indexOf('--mcp-config') + 1]).mcpServers.studio;
  const r = await fetch(conf.url, { method: 'POST', headers: { ...conf.headers, 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: does.call.name, arguments: does.call.args || {} } }) });
  const j = await r.json(); fs.appendFileSync(path.join(dir, 'called.txt'), `${j.result?.isError ? 'error' : 'ok'}: ${j.result?.content?.[0]?.text || JSON.stringify(j)}\n`);
}
if (does.sleep) await new Promise((r) => setTimeout(r, does.sleep));
if (does === 'network') end({ is_error: true, result: 'API Error: Connection error. (ECONNRESET)' }, 1);
else if (does.limit) end({ is_error: true, result: does.limit }, 1); // { "limit": "You've hit your limit · resets 3pm" }
else if (does.ask) { handoff({ status: 'needs_input', summary: 'I need a choice.', questions: does.ask }); end({}, 0); }
else if (does === 'fail') { handoff({ status: 'failed', summary: 'It broke.' }); end({}, 0); }
else {
  if (!item) for (const o of def.outputs || []) { fs.mkdirSync(path.dirname(path.join(dir, o.file)), { recursive: true }); if (!fs.existsSync(path.join(dir, o.file))) fs.writeFileSync(path.join(dir, o.file), `# ${o.name}\n`); }
  if (item) fs.writeFileSync(path.join(dir, 'scene.html'), does.text || `${item} by attempt ${attempt + 1}`);
  else if (does.text) for (const o of def.outputs || []) fs.writeFileSync(path.join(dir, o.file), does.text);
  if (does.asset) { fs.mkdirSync(path.join(runDir, 'assets'), { recursive: true }); fs.writeFileSync(path.join(runDir, 'assets', 'a.txt'), does.asset); }
  if (does.video) fs.writeFileSync(path.join(dir, does.video), 'video bytes');
  handoff(does.handoff || {}); end({}, 0);
}
