// The fence around agents. An agent that may run commands runs them in the sandbox of its own program (Claude Code or
// Codex; the operating system enforces it, for every child program too). The same limits hold for its file tools.
//   write: only its project's folder and the temporary folder, plus a few library folders for the agents that fill them
//   not read: the Studio's data (vault, settings, sign-ins), the Studio's code, browser profiles, the Keychain
//   network: the internet yes, this computer's own ports no. The tool gateway is reached by the program, not by commands
// Where there is no sandbox, an agent with commands gets no tool that acts outside this computer (`fenced` in permissions.js).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { P } from './util.js';

const HOME = os.homedir();
const real = (p) => { try { return fs.realpathSync(p); } catch { return p; } };
const both = (p) => [...new Set([p, real(p)])];

// Ubuntu lets no program make a sandbox, unless a rule names it. Looked at again after a minute while it does not work.
let tried = null;
const starts = () => { if (!tried || (!tried.ok && tried.at + 60000 < Date.now())) { let ok = true; try { execFileSync('bwrap', ['--unshare-user', '--unshare-net', '--ro-bind', '/', '/', 'true'], { stdio: 'ignore', timeout: 5000 }); } catch { ok = false; } tried = { ok, at: Date.now() }; } return tried.ok; };
/** Which programs can hold their commands back here: { claude, codex, why }. */
export function state() {
  if (process.env.STUDIO_NO_SANDBOX) return { claude: false, codex: false, why: 'The sandbox was switched off when the Studio was started.' };
  const has = (f) => fs.existsSync(f);
  if (process.platform === 'darwin') return has('/usr/bin/sandbox-exec') ? { claude: true, codex: true } : { claude: false, codex: false, why: 'This Mac has no sandbox-exec.' };
  if (process.platform === 'linux') {
    const found = (n) => (process.env.PATH || '').split(':').some((d) => d && has(path.join(d, n)));
    const bwrap = found('bwrap'); const socat = found('socat');
    if (bwrap && !starts()) return { claude: false, codex: false, why: 'This system does not let the sandbox start. Run npm run setup in a terminal.' };
    return bwrap && socat ? { claude: true, codex: true } : { claude: false, codex: bwrap, why: 'Bubblewrap and socat are missing. Run npm run setup in a terminal.' };
  }
  return { claude: false, codex: false, why: 'There is no sandbox for agents on this system.' };
}

export const hasShell = (a) => a.tools.includes('Bash') && !a.disallowedTools.includes('Bash');
/** Is this agent held back while it works? True when it can run no commands, or runs them in a sandbox. */
export function fenced(agent, provider) {
  if (!hasShell(agent)) return true;
  const st = state();
  return provider === 'claude' ? st.claude : provider === 'openai' ? st.codex : provider === 'openrouter';
}

// Library folders some agents are there to fill. Everything else in the suite is read-only for agents.
const FILLS = {
  'template-miner-agent': ['library/mined'],
  'bgm-sfx-agent': ['library/sound/mine'],
  'style-installer-agent': ['library/components', 'library/skills/learned', '.claude/skills'],
};
// Rendering a video starts a small server on this computer and opens it in a hidden browser. macOS can not allow one port
// only, so these agents can reach the other local programs too. The Studio itself still lets in only the user's browser.
const SERVES = new Set(['video-renderer-agent', 'component-builder-agent']);
export const serves = (name) => SERVES.has(name);

// Programs keep these caches while they work.
const CACHES = ['.cache/hyperframes/locks', '.cache/hyperframes/history', '.cache/hyperframes/warm', '.cache/hyperframes/run-launch', '.cache/hyperframes/fonts'].map((d) => path.join(HOME, d));
const PRIVATE = [
  ...['Library/Keychains', 'Library/Cookies', 'Library/Safari', 'Library/Application Support/Google', 'Library/Application Support/Firefox', 'Library/Application Support/Microsoft Edge',
    'Library/Application Support/BraveSoftware', 'Library/Application Support/Arc', 'Library/Application Support/Claude', 'Library/Containers/com.apple.Safari',
    '.config/google-chrome', '.config/chromium', '.mozilla', '.ssh', '.aws', '.gnupg', '.config/gcloud', '.config/gh', '.config/rclone', '.codex', '.gemini'].map((d) => path.join(HOME, d)),
];
const PRIVATE_FILES = ['.netrc', '.npmrc', '.claude.json', '.claude/.credentials.json'].map((d) => path.join(HOME, d));
// These decide what an agent or the Studio does next, also when they do not exist yet.
const RULES = ['.mcp.json', '.env', '.env.local', 'CLAUDE.md', 'CLAUDE.local.md', 'AGENTS.md', 'package.json', '.gitignore', '.git', '.claude', '.codex', '.agents', '.studio', 'apps', 'node_modules'];
// Files of a project that the Studio itself keeps, and the ones the user attached (given.js).
const KEPT = ['run.json', 'logs', 'ledger.jsonl', 'from-you'];

/** The folders of one session, as full paths: { write, noWrite, noRead, readAgain, files }. */
export function limits(agent, { project, dir, noRead = [] } = {}) {
  const root = real(P.root); const studio = path.join(root, '.studio');
  const mine = project ? real(path.join(P.projects, path.basename(project))) : null;
  const fills = (FILLS[agent.name] || []).map((d) => path.join(root, d));
  const opens = (p) => fills.some((f) => f === p || f.startsWith(p + path.sep));
  const list = (d) => { try { return fs.readdirSync(d).map((n) => path.join(d, n)); } catch { return []; } };
  // Everything in the suite but this project and what this agent fills. Where a folder holds something it fills, its other parts are closed one by one.
  const close = (p) => (fills.includes(p) ? [] : opens(p) ? list(p).flatMap(close) : [p]);
  const noWrite = new Set([...list(root), ...RULES.map((n) => path.join(root, n))].filter((p) => p !== path.join(root, 'projects')).flatMap(close));
  for (const p of list(path.join(root, 'projects'))) if (real(p) !== mine) noWrite.add(p);
  if (mine) for (const n of KEPT) noWrite.add(path.join(mine, n));
  return {
    root, project: mine, write: [...(mine ? [mine] : dir ? [real(dir)] : []), ...fills], caches: CACHES, noWrite: [...noWrite],
    noRead: [studio, path.join(root, 'apps', 'studio'), ...PRIVATE, ...noRead.map(real)], noReadFiles: PRIVATE_FILES,
    readAgain: [path.join(studio, 'tools'), path.join(studio, 'previews')],
  };
}

const abs = (p) => `/${p}`; // "//path" is a full path in a permission rule
/** Claude Code: the settings for one session, given with --settings. They win over the settings files of the user and the project. */
export function claudeSettings(agent, fence = {}) {
  const l = limits(agent, fence); const shell = fence.shell ?? hasShell(agent);
  const deny = [...l.noRead.flatMap(both).map((p) => `Read(${abs(p)}/**)`), ...l.noReadFiles.map((p) => `Read(${abs(p)})`),
    ...l.noWrite.flatMap((p) => { let dir; try { dir = fs.statSync(p).isDirectory(); } catch { dir = null; } return dir === true ? [`Edit(${abs(p)}/**)`] : dir === false ? [`Edit(${abs(p)})`] : [`Edit(${abs(p)})`, `Edit(${abs(p)}/**)`]; })];
  const on = shell && state().claude;
  return {
    permissions: { deny: [...new Set(deny)] },
    ...(on ? { sandbox: {
      enabled: true, failIfUnavailable: true, allowUnsandboxedCommands: false, autoAllowBashIfSandboxed: false, // the list of allowed commands still counts
      filesystem: { allowWrite: [...l.write, ...l.caches], denyWrite: l.noWrite, denyRead: [...l.noRead, ...l.noReadFiles], allowRead: l.readAgain },
      network: { allowedDomains: ['*'], strictAllowlist: true, allowLocalBinding: serves(agent.name) },
    } } : {}),
  };
}

const toml = (v) => (typeof v === 'string' ? JSON.stringify(v) : typeof v === 'object' ? `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}=${toml(x)}`).join(',')}}` : String(v));
/** Codex: a permission profile for one session, as command options. It replaces -s, which can only say "the whole suite". */
export function codexArgs(agent, fence = {}, { readOnly = false } = {}) {
  const l = limits(agent, fence); const files = {}; const shell = fence.shell ?? hasShell(agent);
  if (!readOnly) {
    files[':tmpdir'] = 'write';
    for (const p of [...l.write, ...l.caches]) files[p] = 'write';
    // Inside a folder that is open, the closed parts are named again.
    for (const p of l.noWrite) if (l.write.some((w) => p.startsWith(w + path.sep))) files[p] = 'read';
  }
  for (const p of [...l.noRead, ...l.noReadFiles]) files[p] = 'deny';
  for (const p of l.readAgain) files[p] = 'read';
  const net = shell && !readOnly;
  const profile = { extends: ':read-only', filesystem: files, network: net ? { enabled: true, allow_local_binding: serves(agent.name), domains: { '*': 'allow' } } : { enabled: false } };
  return ['--enable', 'network_proxy', '-c', 'default_permissions="studio"', '-c', `permissions.studio=${toml(profile)}`, '-c', 'approval_policy="never"',
    '-c', 'shell_environment_policy.filters={"STUDIO_GATEWAY_TOKEN"="exclude","*TOKEN*"="exclude","*SECRET*"="exclude","*API_KEY*"="exclude"}'];
}
