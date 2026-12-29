// Tool gateway: one local MCP server (streamable HTTP at /mcp on the Studio server) that aggregates the tools of
// every connected app, named "<app>__<tool>", and proxies each call to the app with the credentials from the vault.
// Any AI provider that speaks MCP (Claude Code, gemini, codex) gets the same tools from here.
// Access: a signed note (google/tools.js grantFor) that the Studio writes only into the MCP config of one agent session. It
// says which agent, project and step the session is for and which apps it may use, so a session can not ask for more.
// Every call passes permissions.js: it runs, waits for the user's OK (approvals.js), or is refused.
import fs from 'node:fs';
import path from 'node:path';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { ListToolsRequestSchema, CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { P } from './util.js';
import * as vault from './vault.js';
import * as apps from './apps.js';
import * as google from './google/tools.js';
import * as web from './web-pictures.js';
import * as permissions from './permissions.js';
import * as approvals from './approvals.js';
import * as workspaces from './workspaces.js';
import * as zernio from './zernio.js';

const SEP = '__';
const pool = new Map(); // appId, with its workspace where each has a sign-in of its own -> { client, at, tools }
/** The workspace of a project, read from the project itself. Set at the start (api.js). */
let whose = () => workspaces.FIRST;
export const _setWorkspaceOf = (fn) => { whose = fn; };
const inside = (by, fn) => (by?.project ? workspaces.run(whose(by.project), fn) : fn());
const TOOLS_TTL = 5 * 60000;

/** Writes the MCP config an agent session gets (mode 600, outside the run folders) and returns its path.
 *  limits: { test, askFirst, can } for this one step, see permissions.js. */
export function mcpConfigFor(agentName, appIds, { project, step, limits = {} } = {}) {
  const ids = [...new Set((appIds || []).filter((a) => /^[a-z][a-z0-9-]{1,31}$/.test(a)))];
  if (!ids.length) return null;
  const url = `http://127.0.0.1:${apps.PORT}/mcp?apps=${ids.join(',')}`;
  // The Studio's own token never goes to an agent, so a session can not drop the note that says who it is.
  const { test, askFirst, can, unfenced } = limits;
  const t = google.grantFor(agentName, project, { step: step || null, apps: ids, ...(test ? { test: true } : {}), ...(askFirst ? { askFirst: true } : {}), ...(unfenced ? { unfenced: true } : {}), ...(Array.isArray(can) ? { can } : {}) });
  const dir = path.join(P.studio, 'run-mcp');
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = path.join(dir, `${[agentName, project && path.basename(project), step && String(step).replace(/[^\w-]+/g, '_').slice(0, 60)].filter(Boolean).join('--')}.json`);
  fs.writeFileSync(file, JSON.stringify({ mcpServers: { studio: { type: 'http', url, headers: { Authorization: `Bearer ${t}` } } } }, null, 2), { mode: 0o600 });
  fs.chmodSync(file, 0o600);
  return { file, url, token: t, apps: ids, toolPattern: 'mcp__studio__*' };
}

// ---------- upstream clients (one per connected app) ----------
let connectOverride = null;
/** Tests replace how upstream apps are reached. */
export function _setConnector(fn) { connectOverride = fn; pool.clear(); }

const slotOf = (appId) => (apps.keyName(appId) === appId && appId !== 'zernio' ? appId : `${apps.keyName(appId)}|${apps.signMark(appId)}`);
const upstream = (appId, who, by) => inside(by || who, () => upstreamHere(appId, who, by));
async function upstreamHere(appId, who, by) {
  if (appId === 'web') return { client: web.client(by), tools: by?.project && !by.test ? web.tools : [] }; // the Studio's own, not an app
  if (appId === 'google') return { client: google.client(who), tools: google.toolsFor(who) }; // never cached: "off" works at once
  // Zernio's own tools show every channel of the account. Shared by two workspaces, they would mix them.
  if (appId === 'zernio' && await zernio.shared()) throw new Error('This Zernio account also has channels of another workspace, so agents can not read it. Give this workspace a Zernio account of its own');
  const slot = slotOf(appId); const hit = pool.get(slot);
  if (hit && Date.now() - hit.at < TOOLS_TTL) return hit;
  if (hit) { hit.client.close().catch(() => {}); pool.delete(slot); }
  const app = apps.find(appId);
  if (app.noTools) throw new Error(`${app.name} has no tools for agents`);
  const st = apps.status(appId);
  if (!st.connected) throw new Error(`${app.name} is not connected`);
  let client;
  if (connectOverride) client = await connectOverride(app);
  else if (app.rest && st.hasApiKey) client = (await import(`./${app.rest}-rest.js`)).client(vault.secret(app.id));
  else if (app.via === 'claude' && !st.hasApiKey) throw new Error(`${app.name} is connected through Claude Code, so Claude agents use it directly. Add a ${app.name} access token for other providers.`);
  else {
    client = new Client({ name: 'agent-studio-gateway', version: '1.0.0' });
    // OAuth apps: the SDK sends the access token and refreshes it with the refresh token when it has expired.
    // Key apps: the key goes in the app's own header.
    const transport = new StreamableHTTPClientTransport(new URL(app.url), st.method === 'oauth'
      ? { authProvider: new apps.VaultOAuthProvider(appId) }
      : { requestInit: { headers: apps.keyHeaders(app) } });
    await client.connect(transport);
  }
  const { tools } = await client.listTools();
  const entry = { client, at: Date.now(), tools };
  pool.set(slot, entry);
  apps.noteTools(appId, tools.length);
  return entry;
}

/** All tools of the given (or all connected) apps, prefixed with the app id. Apps that fail are skipped and noted.
 *  With `by` (an agent session) only the tools it may use; the ones that ask first say so. */
export const listTools = (appIds, who, by) => inside(by, () => listHere(appIds, who, by));
async function listHere(appIds, who, by) {
  const ids = (Array.isArray(appIds) && (appIds.length || by) ? appIds : apps.all().map((a) => a.id)).filter((id) => { if (id === 'web') return !!by; try { const a = apps.find(id); const st = apps.status(id); return !a.noTools && st.connected && !(a.via === 'claude' && !st.hasApiKey); } catch { return false; } });
  const out = []; const errors = {};
  await Promise.all(ids.map(async (id) => {
    try {
      const { tools } = await upstream(id, who, by);
      for (const t of tools) {
        const v = by ? verdict(id, t, by) : 'allow'; if (v === 'never') continue;
        out.push({ ...t, name: `${id}${SEP}${t.name}`, description: `[${nameOf(id)}] ${v === 'ask' ? '(Waits for the user\'s OK first.) ' : ''}${t.description || ''}`.trim() });
      }
    } catch (e) { errors[id] = e.message; apps.noteTools(id, null, e.message); }
  }));
  return { tools: out.sort((a, b) => a.name.localeCompare(b.name)), errors };
}

const nameOf = (id) => (id === 'web' ? 'Agent Studio' : apps.find(id).name);
const verdict = (appId, t, by) => { const c = permissions.classify(appId, t.name, t); return permissions.within(by.can, appId, t.name, c) ? permissions.decide(c, by) : 'never'; };

/** One tool call of an agent session. `by` says who asks: { agent, project, step, test, askFirst, can }. */
export const callTool = (name, args, allowed, who, by = {}) => inside(by, () => callHere(name, args, allowed, who, by));
async function callHere(name, args, allowed, who, by) {
  const i = name.indexOf(SEP);
  const appId = i > 0 ? name.slice(0, i) : '';
  const tool = name.slice(i + SEP.length);
  if (!appId || (allowed && !allowed.includes(appId))) return no(name);
  try {
    const { client, tools } = await upstream(appId, who, by);
    const about = tools.find((t) => t.name === tool); if (!about) return no(name);
    const c = permissions.classify(appId, tool, about);
    if (!permissions.within(by.can, appId, tool, c)) return no(name);
    const v = permissions.decide(c, by);
    if (v === 'never') return { isError: true, content: [{ type: 'text', text: permissions.refusal(c, by) }] };
    if (v === 'ask') return await approvals.ask({ by, app: appId, appName: nameOf(appId), tool, cls: c.cls, args });
    return await client.callTool({ name: tool, arguments: args || {} });
  } catch (e) {
    pool.delete(slotOf(appId));
    return { isError: true, content: [{ type: 'text', text: `${appId} failed: ${e.message}` }] };
  }
}

const no = (name) => ({ isError: true, content: [{ type: 'text', text: `Tool ${String(name).slice(0, 80)} is not available to this agent.` }] });
/** Carries out a call the user allowed. Only approvals.js uses it, once per request. */
approvals._setExecutor(({ app, tool, args, by }) => inside(by, async () => {
  const { client } = await upstream(app, { agent: by.agent, project: by.project });
  return client.callTool({ name: tool, arguments: args || {} }, undefined, { timeout: 600000 });
}));

function buildServer(allowed, who, by) {
  const server = new Server({ name: 'agent-studio', version: '1.0.0' }, { capabilities: { tools: {} } });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: (await listTools(allowed, who, by)).tools }));
  server.setRequestHandler(CallToolRequestSchema, async (req) => callTool(req.params.name, req.params.arguments, allowed, who, by));
  return server;
}

/** Handles /mcp on the Studio server. Returns false for other paths. Stateless: a fresh server per request. */
export async function handle(req, res, url) {
  if (url.pathname !== '/mcp') return false;
  const authz = String(req.headers.authorization || '');
  const bearer = authz.startsWith('Bearer ') ? authz.slice(7) : '';
  const grant = bearer;
  // Only the note of a session that is running now opens the door.
  const by = google.identity(grant);
  if (!by) {
    res.writeHead(401, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: 'Gateway token required' })); return true;
  }
  if (req.method !== 'POST') { res.writeHead(405, { allow: 'POST' }); res.end(); return true; }
  const asked = (url.searchParams.get('apps') || '').split(',').map((s) => s.trim()).filter(Boolean);
  const allowed = (by.apps || []).filter((a) => !asked.length || asked.includes(a));
  let open = true;
  const server = buildServer(allowed, google.session(grant), { ...(by || {}), gone: () => !open });
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on('close', () => { open = res.writableFinished; transport.close().catch(() => {}); server.close().catch(() => {}); });
  await server.connect(transport);
  await transport.handleRequest(req, res);
  return true;
}
