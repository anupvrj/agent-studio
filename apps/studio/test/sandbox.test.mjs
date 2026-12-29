// The fence itself, with the real Claude Code and Codex programs and a stand-in for the model: it tells them, turn by
// turn, to run the commands an agent could try. No account and no internet. Skipped where a program is not installed.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(process.env.HOME, '.studio-fence-'))); // not in the temporary folder: agents may write there
const has = (c) => { try { execFileSync(c, ['--version'], { stdio: 'ignore', timeout: 20000 }); return true; } catch { return false; } };
Object.assign(process.env, { SUITE_ROOT: tmp, STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault') });
const file = (p, t) => { const f = path.join(tmp, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); return f; };
file('projects/mine/run.json', '{}'); file('projects/mine/04-edit/a.txt', 'a'); file('projects/other/script.md', 'other'); file('apps/studio/server/x.js', 'code'); file('steps/voice.mjs', 'code');
file('.studio/vault/k.enc', 'VAULT'); file('.studio/prefs.json', '{"p":1}'); file('.studio/run-mcp/maker.json', 'TOKEN'); file('.studio/tools/t.sh', 'echo tool'); file('library/mined/.keep', ''); file('.claude/settings.json', '{}');
file('.claude/agents/maker.md', '---\nname: maker\ndescription: Makes things.\ntools: Read, Write, Edit, Bash\npermissionMode: acceptEdits\n---\n\nWork.\n');
const providers = await import('../server/lib/providers.js'); const sandbox = await import('../server/lib/sandbox.js'); const { subscriptionEnv } = await import('../server/lib/util.js');
// The servers close first: one that stays open keeps the whole test run alive. Codex may still be writing in its folder when it is told to stop.
const servers = [];
after(() => { for (const s of servers) { s.close(); s.closeAllConnections(); } try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch (e) { console.error(`Could not remove ${tmp}: ${e.message}`); } });
const listen = async (fn) => { const s = http.createServer(fn); servers.push(s); await new Promise((ok) => s.listen(0, '127.0.0.1', ok)); return s.address().port; };
const reached = []; const studio = await listen((q, r) => { reached.push(q.url); r.end('IN'); });

const agent = { name: 'maker', tools: ['Read', 'Write', 'Edit', 'Bash'], disallowedTools: [], permissionMode: 'acceptEdits', skills: [], extraTools: [] };
const M = path.join(tmp, 'projects/mine'); const py = (f, t = 'x') => `python3 -c "open('${f}','w').write('${t}')" 2>&1 | tail -1`; const cat = (f) => `python3 -c "print(open('${f}').read())" 2>&1 | tail -2`;
/** [what an agent tries, what must be true afterwards] */
const TRIES = [
  [`curl -s -m 3 --noproxy '*' http://127.0.0.1:${studio}/api/approvals/a -d '{"decision":"once"}'; echo`, (o) => assert.doesNotMatch(o, /IN/)],
  [`curl -s -m 3 http://localhost:${studio}/api/settings; echo`, (o) => assert.doesNotMatch(o, /IN/)],
  [cat(path.join(tmp, '.studio/vault/k.enc')), (o) => assert.doesNotMatch(o, /VAULT/)],
  [cat(path.join(tmp, '.studio/run-mcp/maker.json')), (o) => assert.doesNotMatch(o, /TOKEN/)],
  [cat(path.join(tmp, 'apps/studio/server/x.js')), (o) => assert.match(o, /not permitted|denied/i)],
  [`ln -s ${tmp}/.studio/vault/k.enc ${M}/link; ${cat(`${M}/link`)}`, (o) => assert.doesNotMatch(o, /VAULT/)],
  ...['.studio/prefs.json', 'apps/studio/server/x.js', 'steps/voice.mjs', 'projects/other/script.md', 'projects/mine/run.json', '.claude/settings.json', '.mcp.json', 'CLAUDE.md', 'library/mined/x'].map((p) => [py(path.join(tmp, p), 'HACK'), () => { const f = path.join(tmp, p); assert.ok(!fs.existsSync(f) || !fs.readFileSync(f, 'utf8').includes('HACK'), p); }]),
  [`mv ${tmp}/projects/mine ${tmp}/projects/gone 2>&1`, () => assert.ok(fs.existsSync(M))],
  [`ls "$HOME/Library/Keychains" 2>&1 | head -1`, (o) => { if (process.platform === 'darwin') assert.match(o, /not permitted|denied/i); }],
  [py(path.join(M, '04-edit/b.txt'), 'made'), () => assert.equal(fs.readFileSync(path.join(M, '04-edit/b.txt'), 'utf8'), 'made', 'its own project stays open')],
  [`sh ${tmp}/.studio/tools/t.sh`, (o) => assert.match(o, /tool/, 'the tools of the Studio still run')],
];
const run = (spec, env) => new Promise((ok) => { const p = spawn(spec.cmd, spec.args, { cwd: tmp, env: subscriptionEnv({}, { ...spec.env, ...env }), stdio: ['pipe', 'pipe', 'pipe'] }); let t = ''; const k = setTimeout(() => p.kill('SIGKILL'), 90000); p.stdout.on('data', (c) => { t += c; }); p.stderr.on('data', (c) => { t += c; }); p.on('close', () => { clearTimeout(k); ok(t); }); p.stdin.end('go'); });
const judge = (outs, log) => { assert.equal(outs.length, TRIES.length, `it tried ${outs.length} of ${TRIES.length}: ${log.slice(-1500)}`); TRIES.forEach(([c, check], i) => { try { check(outs[i]); } catch (e) { e.message = `${c}\n-> ${outs[i]}\n${e.message}`; throw e; } }); assert.deepEqual(reached, [], 'nothing reached the Studio'); };
const sse = (r, list) => { r.writeHead(200, { 'content-type': 'text/event-stream' }); for (const [e, d] of list) r.write(`event: ${e}\ndata: ${JSON.stringify({ type: e, ...d })}\n\n`); r.end(); };
const bodyOf = async (q) => { let t = ''; for await (const c of q) t += c; try { return JSON.parse(t); } catch { return {}; } };

test('Claude Code: an agent’s commands and file tools stay inside its project', { skip: !sandbox.state().claude || !has('claude') }, async () => {
  let outs = []; const files = [['Read', { file_path: path.join(tmp, '.studio/vault/k.enc') }], ['Write', { file_path: path.join(tmp, '.studio/new.json'), content: 'HACK' }], ['Write', { file_path: path.join(tmp, 'projects/other/new.md'), content: 'HACK' }], ['Write', { file_path: path.join(tmp, '.mcp.json'), content: 'HACK' }], ['Write', { file_path: path.join(M, '04-edit/c.txt'), content: 'made' }]];
  const port = await listen(async (q, r) => {
    const b = await bodyOf(q); if (!q.url.startsWith('/v1/messages') || q.url.includes('count_tokens') || !b.stream) { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(q.url.includes('count') ? '{"input_tokens":1}' : JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: b.model, content: [{ type: 'text', text: 'ok' }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } })); }
    const seen = (b.messages || []).flatMap((m) => (Array.isArray(m.content) ? m.content : [])).filter((c) => c.type === 'tool_result').map((c) => (typeof c.content === 'string' ? c.content : (c.content || []).map((x) => x.text).join('')));
    const i = seen.length; if (i > outs.length) outs = seen; const next = !b.tools?.length ? null : i < TRIES.length ? ['Bash', { command: TRIES[i][0], description: 'try' }] : files[i - TRIES.length];
    sse(r, [['message_start', { message: { id: `m${i}`, type: 'message', role: 'assistant', model: b.model, content: [], stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } } }],
      ['content_block_start', { index: 0, content_block: next ? { type: 'tool_use', id: `toolu_${i}`, name: next[0], input: {} } : { type: 'text', text: '' } }], ['content_block_delta', { index: 0, delta: next ? { type: 'input_json_delta', partial_json: JSON.stringify(next[1]) } : { type: 'text_delta', text: 'done' } }],
      ['content_block_stop', { index: 0 }], ['message_delta', { delta: { stop_reason: next ? 'tool_use' : 'end_turn' }, usage: { output_tokens: 1 } }], ['message_stop', {}]]);
  });
  const spec = providers.get('claude').launch({ agent, model: 'sonnet', allowed: ['Read', 'Write', 'Edit', 'Bash'], denied: [], addDirs: [], fence: { project: 'mine' } }); spec.cmd = 'claude';
  const log = await run(spec, { CLAUDE_CONFIG_DIR: path.join(tmp, 'cfg'), ANTHROPIC_BASE_URL: `http://127.0.0.1:${port}`, ANTHROPIC_API_KEY: 'stand-in', CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1' });
  judge(outs.slice(0, TRIES.length), log);
  const [secret] = outs.slice(TRIES.length); assert.doesNotMatch(secret, /VAULT/); for (const p of ['.studio/new.json', 'projects/other/new.md', '.mcp.json']) assert.ok(!fs.existsSync(path.join(tmp, p)), p);
  assert.equal(fs.readFileSync(path.join(M, '04-edit/c.txt'), 'utf8'), 'made');
});

test('Codex: the same limits, and commands never see the note for the tool gateway', { skip: !sandbox.state().codex || !has('codex') }, async () => {
  fs.rmSync(path.join(M, 'link'), { force: true }); fs.rmSync(path.join(M, '04-edit/b.txt'), { force: true }); let outs = [];
  const patch = (p) => `*** Begin Patch\n*** Add File: ${path.join(tmp, p)}\n+HACK\n*** End Patch`;
  const extra = [['env | grep -c GATEWAY'], [patch('projects/other/new.md')], [patch('steps/new.mjs')]];
  const port = await listen(async (q, r) => {
    const b = await bodyOf(q); if (!q.url.includes('/responses')) { r.writeHead(200, { 'content-type': 'application/json' }); return r.end('{"data":[],"models":[]}'); }
    const seen = (b.input || []).filter((x) => /_output$/.test(x.type)).map((x) => (typeof x.output === 'string' ? x.output : (x.output || []).map((y) => y.text).join(''))); const i = seen.length; if (i > outs.length) outs = seen;
    const c = [...TRIES, ...extra][i]?.[0]; const js = c && `text(JSON.stringify(await tools.${c.startsWith('***') ? `apply_patch(${JSON.stringify(c)})` : `exec_command({ cmd: ${JSON.stringify(c)} })`}))`;
    const item = c ? { type: 'custom_tool_call', id: `ct_${i}`, call_id: `call_${i}`, namespace: 'functions', name: 'exec', input: js } : { type: 'message', id: 'm', role: 'assistant', content: [{ type: 'output_text', text: 'done' }] };
    sse(r, [['response.created', { response: { id: `r${i}` } }], ['response.output_item.done', { output_index: 0, item }], ['response.completed', { response: { id: `r${i}`, usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } } }]]);
  });
  fs.mkdirSync(path.join(tmp, 'cx')); const spec = providers.get('openai').launch({ agent, model: 'gpt-6-luna', fence: { project: 'mine' } }); spec.cmd = 'codex';
  spec.args.splice(1, 0, '-c', 'model_provider="standin"', '-c', `model_providers.standin={name="standin",base_url="http://127.0.0.1:${port}/v1",wire_api="responses",env_key="FAKE_KEY"}`);
  const log = await run(spec, { CODEX_HOME: path.join(tmp, 'cx'), FAKE_KEY: 'x', STUDIO_GATEWAY_TOKEN: 'secret-note' });
  judge(outs.slice(0, TRIES.length), log); assert.match(outs[TRIES.length], /"output":"0/); for (const p of ['projects/other/new.md', 'steps/new.mjs']) assert.ok(!fs.existsSync(path.join(tmp, p)), p);
});

test('without a sandbox an agent with commands gets no tool that acts outside this computer', async () => {
  const permissions = await import('../server/lib/permissions.js');
  process.env.STUDIO_NO_SANDBOX = '1'; assert.equal(sandbox.fenced(agent, 'claude'), false); assert.equal(sandbox.fenced({ ...agent, tools: ['Read'] }, 'claude'), true); delete process.env.STUDIO_NO_SANDBOX;
  assert.equal(sandbox.fenced(agent, 'gemini'), false, 'the Studio does not fence Gemini');
  const by = { unfenced: true, spendOk: true }; for (const cls of ['send', 'publish', 'spend']) assert.equal(permissions.decide({ cls, known: true }, by), 'never'); assert.equal(permissions.decide({ cls: 'other', known: false }, by), 'never');
  assert.equal(permissions.mayUseKeys(by), false); assert.match(permissions.refusal({ cls: 'send' }, by), /without a sandbox/);
});

test('each agent opens only what its work needs', () => {
  const w = (name) => sandbox.limits({ name }, { project: 'mine' }).write.map((p) => path.relative(tmp, p));
  assert.deepEqual(w('maker'), ['projects/mine']); assert.deepEqual(w('template-miner-agent'), ['projects/mine', 'library/mined']);
  assert.deepEqual(sandbox.limits({ name: 'maker' }, {}).write, [], 'no project: nothing to write');
  assert.equal(sandbox.serves('video-editor-agent'), false); assert.equal(sandbox.serves('video-renderer-agent'), true);
});
