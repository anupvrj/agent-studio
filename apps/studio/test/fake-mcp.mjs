#!/usr/bin/env node
// Fake `claude mcp …` for the app connection tests. State: $FAKE_MCP/servers.json { name: { url, on } }.
// $FAKE_MCP/account = lines for `mcp list`; $FAKE_MCP/mode = what `mcp login` does: allow (default), refuse, broken, none.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const dir = process.env.FAKE_MCP; const file = path.join(dir, 'servers.json'); const a = process.argv.slice(2);
const read = (f, d = '') => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return d; } };
const servers = JSON.parse(read('servers.json', '{}')); const save = () => fs.writeFileSync(file, JSON.stringify(servers));
fs.appendFileSync(path.join(dir, 'calls.txt'), `${a.join(' ')}\n`);
const missing = (n) => { console.error(`No MCP server named "${n}". Configured servers: ${Object.keys(servers).join(', ')}`); process.exit(1); };
const [, cmd] = a; const name = a[2];
if (a[0] === 'auth') console.log('{"loggedIn":true,"authMethod":"claude.ai","subscriptionType":"max"}');
else if (a[0] !== 'mcp') console.log('0.0.0 (Fake Claude)');
else if (cmd === 'add') { const [n, url] = a.slice(-2); if (servers[n]) { console.error(`MCP server ${n} already exists in user config`); process.exit(1); } servers[n] = { url, on: false }; save(); console.log(`Added HTTP MCP server ${n}`); }
else if (cmd === 'list') { for (const [n, s] of Object.entries(servers)) console.log(`${n}: ${s.url} (HTTP) - ${s.on ? '✔ Connected' : '! Needs authentication'}`); process.stdout.write(read('account')); }
else if (!servers[name]) missing(name);
else if (cmd === 'get') console.log(`${name}:\n  Scope: User config\n  Status: ${servers[name].on ? '✔ Connected' : '! Needs authentication'}\n  Type: http\n  URL: ${servers[name].url}`);
else if (cmd === 'remove') { delete servers[name]; save(); }
else if (cmd === 'logout') { servers[name].on = false; save(); }
else if (cmd === 'login') {
  const mode = read('mode', 'allow').trim();
  if (mode === 'none') missing(name);
  if (mode === 'broken') { console.error('TypeError: fetch failed at Object.<anonymous> (/x/cli.js:1:1)'); process.exit(1); }
  spawnSync(process.env.BROWSER, [`${new URL(servers[name].url).origin}/oauth?state=x`]);
  for (let i = 0; i < 100 && !fs.existsSync(path.join(dir, 'pressed')); i++) await new Promise((r) => setTimeout(r, 50));
  if (mode === 'refuse') { console.log("Couldn't complete authentication"); process.exit(1); }
  servers[name].on = true; save(); console.log(`Authenticated with ${name}`);
}
