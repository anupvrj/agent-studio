// Apps that agents on Claude reach through Claude Code (Figma, ElevenLabs): with a stand-in for the `claude` program.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-apps-')); const mcp = path.join(tmp, 'mcp'); fs.mkdirSync(mcp); fs.mkdirSync(path.join(tmp, '.studio'));
Object.assign(process.env, { SUITE_ROOT: tmp, FAKE_MCP: mcp, CLAUDE_BIN: path.resolve('test/fake-mcp.mjs'), STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_VAULT_DIR: path.join(tmp, 'vault'), PORT: '0' });
const apps = await import('../server/lib/apps.js'); const vault = await import('../server/lib/vault.js'); const account = await import('../server/lib/account.js'); const permissions = await import('../server/lib/permissions.js');
const put = (f, t) => fs.writeFileSync(path.join(mcp, f), t); const calls = () => { try { return fs.readFileSync(path.join(mcp, 'calls.txt'), 'utf8').trim().split('\n'); } catch { return []; } };
const reset = () => { for (const f of fs.readdirSync(mcp)) fs.rmSync(path.join(mcp, f)); for (const id of ['figma', 'elevenlabs']) { vault.del(`app.${id}`); vault.del(`key.${id}`); } account.forget(); };
const until = async (fn) => { for (let i = 0; i < 1200; i++) { if (fn()) return; await new Promise((r) => setTimeout(r, 50)); } assert.fail('waited too long'); };
const servers = () => JSON.parse(fs.readFileSync(path.join(mcp, 'servers.json'), 'utf8'));
const plain = (e) => { assert.doesNotMatch(e.message, /MCP|plugin:|agent-studio|cli\.js|TypeError|Configured servers/); return true; };

test('Connect needs no plugin: it adds the Studio’s own entry, opens the app’s page, and then shows Connected', async () => {
  for (const [id, host] of [['figma', 'https://mcp.figma.com'], ['elevenlabs', 'https://api.elevenlabs.io']]) {
    reset(); put('servers.json', '{"mine":{"url":"https://example.com/mcp","on":true}}');
    const r = await apps.connect(id); assert.ok(r.authorizeUrl.startsWith(host)); assert.equal(apps.status(id).connected, false);
    put('pressed', ''); await until(() => apps.status(id).connected);
    const s = apps.status(id); assert.equal(s.route, 'own'); assert.equal(s.method, 'claude'); assert.deepEqual(servers().mine, { url: 'https://example.com/mcp', on: true });
    assert.deepEqual(await apps.connect(id), { connected: true }, 'pressing it again needs no second sign-in');
    apps.disconnect(id); await until(() => !servers()[`agent-studio-${id}`]); assert.ok(servers().mine, 'other servers stay'); assert.equal(apps.status(id).connected, false);
  }
});

test('when it can not start, the words are plain and say what to press', async () => {
  for (const [mode, say] of [['none', /did not open\. Press Connect again/], ['broken', /Check your internet connection/]]) {
    reset(); put('mode', mode); await assert.rejects(apps.connect('figma'), (e) => { assert.match(e.message, say); assert.match(e.message, /access token/); return plain(e); });
  }
  reset(); put('servers.json', '{"agent-studio-figma":{"url":"https://other.example/mcp","on":true}}');
  await assert.rejects(apps.connect('figma'), (e) => { assert.match(e.message, /remove that entry/); return plain(e); }); assert.equal(servers()['agent-studio-figma'].url, 'https://other.example/mcp');
  reset(); put('mode', 'refuse'); await apps.connect('figma'); put('pressed', ''); await until(() => apps.status('figma').lastError); assert.match(apps.status('figma').lastError, /did not finish/); assert.equal(apps.status('figma').connected, false);
});

test('the connection of the Claude account: only on request for Figma, never changed or signed out', async () => {
  reset(); await assert.rejects(apps.connect('figma', { way: 'account' }), (e) => { assert.match(e.message, /has no Figma connection/); return plain(e); });
  put('account', 'claude.ai Figma: https://mcp.figma.com/mcp - ✔ Connected\n'); account.forget();
  assert.deepEqual(await apps.accountWay('figma'), { known: true, found: true, connected: true }); assert.equal(apps.status('figma').connected, false, 'finding it does not use it');
  await apps.connect('figma', { way: 'account' }); assert.equal(apps.status('figma').route, 'account');
  assert.ok(apps.directTools(['figma']).includes('mcp__claude_ai_Figma__get_design_context'));
  apps.disconnect('figma'); assert.ok(!calls().some((c) => /logout|remove|login|add/.test(c)), 'nothing in Claude Code was changed'); assert.equal(apps.status('figma').connected, false);
  put('account', 'claude.ai Figma: https://mcp.figma.com/mcp - ! Needs authentication\n'); await assert.rejects(apps.connect('figma', { way: 'account' }), /needs a new sign-in/);
});

test('an agent gets the tools it may use, under the name that is connected, and only when it has the app', async () => {
  reset(); assert.deepEqual(apps.directTools(['figma']), []);
  vault.set('app.figma', { cliConnected: true, cliRoute: 'own' }); const t = apps.directTools(['figma']);
  assert.ok(t.includes('mcp__agent-studio-figma__use_figma')); assert.ok(!t.some((x) => x.endsWith('generate_image')), 'nothing that spends Figma credits'); assert.deepEqual(apps.directTools(['canva']), []);
  assert.equal(permissions.direct('mcp__agent-studio-figma__post_comment').cls, 'send'); assert.ok(permissions.directDenied(t, {}).includes('mcp__agent-studio-figma__post_comment'), 'a comment can not ask first here, so it is off');
  assert.ok(permissions.directDenied(t, { can: [{ id: 'figma', only: 'read' }] }).includes('mcp__agent-studio-figma__use_figma'));
  vault.set('app.elevenlabs', { cliConnected: true }); assert.ok(apps.directTools(['elevenlabs']).includes('mcp__claude_ai_elevenlabs__creative_list_voices'), 'connections from before keep working');
  vault.set('key.elevenlabs', { apiKey: 'fake-key-123' }); assert.deepEqual(apps.directTools(['elevenlabs']), [], 'with a key they come through the Studio');
});

test('no app card depends on a plugin or a server name the Studio does not own', () => {
  for (const a of apps.CATALOG) { assert.ok(!a.mcpName); if (a.via === 'claude') assert.match(a.ownName, /^agent-studio-/); }
});
