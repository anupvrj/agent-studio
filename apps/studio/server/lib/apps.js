// Apps: services the Studio connects to itself (HeyGen, ElevenLabs, Canva…), independent of any AI provider.
// Connect runs the app's own OAuth 2.1 through its remote MCP server (discovery, dynamic client registration, PKCE),
// using the official @modelcontextprotocol/sdk auth helpers. The callback is http://localhost:4700/api/apps/callback.
// Where an app offers API keys, the user can paste one instead. Tokens and keys live only in the vault (see vault.js) and
// never go back to the browser. Agents reach connected apps through the tool gateway (gateway.js).
import path from 'node:path';
import crypto from 'node:crypto';
import { auth } from '@modelcontextprotocol/sdk/client/auth.js';
import { P, HttpError, readJson, writeJson } from './util.js';
import * as vault from './vault.js';
import * as account from './account.js';
import * as google from './google/index.js';
import * as slack from './slack.js';
import { toolsKnown } from './permissions.js';
import * as workspaces from './workspaces.js';

/** Apps that every workspace signs in to by itself. Their vault entries carry the workspace; the others are shared by all. */
const EACH = new Set(['zernio']);
export const each = (id) => EACH.has(id) || id === 'google' || id === 'slack';
/** Another sign-in or key of such an app gives another mark, so nothing kept for the last account is used again. */
export const signMark = (id) => { const e = vault.get(`app.${keyName(id)}`); return e?.tokens ? `in:${e.connectedAt}` : `key:${vault.get(`key.${keyName(id)}`)?.savedAt}`; };
export const keyName = (id, w) => (EACH.has(id) ? workspaces.own(id, w) : id);
export const PORT = Number(process.env.PORT || 4700);
export const CALLBACK = process.env.STUDIO_OAUTH_CALLBACK || `http://localhost:${PORT}/api/apps/callback`;
const CUSTOM_FILE = path.join(P.studio, 'apps.json'); // custom servers: id, name, url (no secrets)

// Remote MCP endpoints documented by each provider. apiKey: how a pasted key is sent, and a free read-only check.
export const CATALOG = [
  google.CATALOG_ENTRY, // its own sign-in and settings: lib/google and routes/google.js
  { id: 'heygen', name: 'HeyGen', url: 'https://mcp.heygen.com/mcp/v1/', icon: 'video', description: 'Avatar videos, voices and translations.', cost: 'Free to connect. Avatar videos spend HeyGen credits.',
    apiKey: { header: 'X-Api-Key', check: 'https://api.heygen.com/v2/user/remaining_quota', where: 'HeyGen > Settings > API' } },
  { id: 'hyperframes', name: 'HyperFrames', url: 'https://mcp.heygen.com/mcp/hyperframes', icon: 'film', description: 'HyperFrames cloud projects, share pages and cloud renders.', cost: 'Free to connect. Cloud renders use your HeyGen account.' },
  // Instagram has no official MCP for posts or insights, so the Studio talks to the Instagram API itself with the user's token (read-only).
  { id: 'instagram', name: 'Instagram', url: 'https://graph.instagram.com', icon: 'camera', rest: 'instagram', keyOnly: true, description: 'Your profile, posts, reel insights and comments, for every AI provider. Read-only: nothing is ever posted from here.', cost: 'Free. Needs a Business or Creator account.',
    apiKey: { header: 'Authorization', prefix: 'Bearer ', check: 'https://graph.instagram.com/v23.0/me?fields=user_id,username', where: 'Meta app dashboard > Instagram > API setup with Instagram login > Generate access token', label: 'Paste your Instagram access token' } },
  // Zernio posts to the user's channels and reads their numbers. Agents only ever read (READ_ONLY in permissions.js). Posting and
  // adding a channel are for the user's own buttons (zernio.js, zernio-post.js). Without `scope` the SDK asks for all that Zernio
  // offers, also ads and money. `oneWay`: a new key replaces the sign-in, and the other way round.
  { id: 'zernio', name: 'Zernio', url: 'https://mcp.zernio.com/v2/mcp', icon: 'send', oneWay: true, scope: 'accounts:read accounts:write posts:read posts:write analytics:read', description: 'Post finished reels to Instagram, LinkedIn and your other channels, and read their analytics.', cost: 'Free for 2 channels, then $6 down to $1 per channel a month.',
    apiKey: { header: 'Authorization', prefix: 'Bearer ', check: 'https://api.zernio.com/v2/accounts?limit=1', where: 'Zernio > API keys (zernio.com/dashboard/api-keys)', label: 'Paste your Zernio API key' } },
  { id: 'elevenlabs', name: 'ElevenLabs', url: 'https://api.elevenlabs.io/v1/mcp', icon: 'mic', via: 'claude', ownName: 'agent-studio-elevenlabs', autoAccount: true, description: 'Voice-over in your voice, sound effects, music and transcription.', cost: 'Free to connect. Speech, music and sound spend ElevenLabs credits.',
    apiKey: { header: 'xi-api-key', check: 'https://api.elevenlabs.io/v1/user', where: 'ElevenLabs > Developers > API keys' } },
  { id: 'higgsfield', name: 'Higgsfield', url: 'https://mcp.higgsfield.ai/mcp', icon: 'sparkles', description: 'AI video and image generation with camera moves and effects.', cost: 'Needs a paid Higgsfield plan. Every generation spends credits.' },
  { id: 'canva', name: 'Canva', url: 'https://mcp.canva.com/mcp', icon: 'palette', description: 'Create and edit Canva designs, thumbnails and brand kits.', cost: 'Free to connect. Features depend on your Canva plan.' },
  // Figma's sign-in only accepts approved clients, and Claude Code is one: Connect gives Claude Code a server entry of the Studio's own
  // (ownName) and signs in through `claude mcp login`. It needs no plugin and leaves the user's other servers alone.
  { id: 'figma', name: 'Figma', url: 'https://mcp.figma.com/mcp', icon: 'figma', via: 'claude', ownName: 'agent-studio-figma', rest: 'figma', noSpend: true, description: 'Read Figma files, and draw in them with agents on Claude.', cost: 'Free to connect. Features depend on your Figma seat.',
    apiKey: { header: 'X-Figma-Token', check: 'https://api.figma.com/v1/me', where: 'Figma > Settings > Security > Personal access tokens', label: 'Use a Figma access token' } },
  // Notion's hosted MCP server registers new apps itself and takes a public client with PKCE (developers.notion.com/guides/mcp).
  { id: 'notion', name: 'Notion', url: 'https://mcp.notion.com/mcp', icon: 'file-text', description: 'Read pages and databases, and write new pages.', cost: 'Free to connect. Agents see the pages your Notion account can see.' },
  // The user's own Slack app with a bot token (lib/slack.js). It only tells the user when it is their turn: agents get no tool.
  { id: 'slack', name: 'Slack', icon: 'bell', noTools: true, description: 'Tells you when a project waits for you.', cost: 'Free.' },
];

const ID_RE = /^[a-z][a-z0-9-]{1,31}$/;
const customApps = () => readJson(CUSTOM_FILE, []);
export function all() { return [...CATALOG, ...customApps().map((a) => ({ ...a, custom: true, icon: 'plug', description: a.description || 'Custom MCP server.' }))]; }
export function find(id) {
  const a = all().find((x) => x.id === id);
  if (!a) throw new HttpError(404, `Unknown app: ${id}`);
  return a;
}

// ---------- OAuth client provider backed by the vault ----------
const pending = new Map(); // state -> { appId, workspace, at }
/** One app's OAuth state for the SDK: client registration, tokens and the PKCE verifier, all in the vault. */
export class VaultOAuthProvider {
  constructor(appId, { redirectUrl = CALLBACK } = {}) { this.appId = appId; this.workspace = workspaces.current(); this.name = `app.${keyName(appId)}`; this._redirect = redirectUrl; this.authorizationUrl = null; }
  get entry() { return vault.get(this.name) || {}; }
  patch(fn) { vault.update(this.name, (e) => { fn(e); return e; }); }
  get redirectUrl() { return this._redirect; }
  // Apps without dynamic registration (ElevenLabs) accept a Client ID Metadata Document: an https URL that serves
  // the Studio's client metadata. Set STUDIO_OAUTH_CLIENT_METADATA_URL once the Studio has a public home for it.
  get clientMetadataUrl() { return process.env.STUDIO_OAUTH_CLIENT_METADATA_URL || undefined; }
  get clientMetadata() {
    return { client_name: 'Agent Studio', client_uri: 'http://localhost:4700', redirect_uris: [this._redirect], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' };
  }
  state() { const s = crypto.randomBytes(24).toString('base64url'); pending.set(s, { appId: this.appId, workspace: this.workspace, at: Date.now() }); return s; }
  clientInformation() { return this.entry.client; }
  saveClientInformation(c) { this.patch((e) => { e.client = c; }); }
  tokens() { return this.entry.tokens; }
  saveTokens(t) { this.patch((e) => { e.tokens = t; e.method = 'oauth'; e.tokenSavedAt = Date.now(); e.connectedAt = e.connectedAt || new Date().toISOString(); delete e.verifier; }); }
  redirectToAuthorization(url) { this.authorizationUrl = url; }
  saveCodeVerifier(v) { this.patch((e) => { e.verifier = v; }); }
  codeVerifier() { const v = this.entry.verifier; if (!v) throw new Error('No sign-in in progress for this app. Press Connect again.'); return v; }
  invalidateCredentials(scope) {
    this.patch((e) => {
      if (scope === 'all' || scope === 'client') delete e.client;
      if (scope === 'all' || scope === 'tokens') { delete e.tokens; }
      if (scope === 'all' || scope === 'verifier') delete e.verifier;
    });
  }
}

// ---------- apps that agents on Claude reach through Claude Code ----------
const claudeOn = (id, route, server) => vault.update(`app.${id}`, (e) => {
  Object.assign(e, { cliConnected: true, cliRoute: route, connectedAt: e.cliConnected && (e.cliRoute || 'account') === route && e.connectedAt ? e.connectedAt : new Date().toISOString() });
  if (server) Object.assign(e, { cliName: server.name, cliPrefix: server.toolPrefix }); else { delete e.cliName; delete e.cliPrefix; }
  delete e.lastError; delete e.cliOff; return e;
});
const HELP = {
  missing: 'Install Claude Code under AI models and press Connect again.',
  offline: 'Check your internet connection and press Connect again.',
  taken: 'Open "From your Claude account" at the foot of the Apps page, remove that entry, and press Connect again.',
  other: 'Press Connect again.',
};
/** First choice: the app's own sign-in page, for a server entry in Claude Code that belongs to the Studio. */
async function claudeSignIn(app) {
  const other = app.apiKey ? ` Or use ${app.rest ? 'an access token' : 'an API key'} instead.` : '';
  try {
    await account.mcpEnsure(app.ownName, app.url);
    if (await account.mcpServerConnected(app.ownName).catch(() => false)) { claudeOn(app.id, 'own'); return { connected: true }; }
    const r = await account.mcpLogin(app.ownName, async (code) => {
      if (code === 0 || await account.mcpServerConnected(app.ownName).catch(() => false)) claudeOn(app.id, 'own');
      else vault.update(`app.${app.id}`, (e) => { e.lastError = `The ${app.name} sign-in did not finish. Press Connect again.`; return e; });
    });
    if (r.connected) { claudeOn(app.id, 'own'); return { connected: true }; }
    return { authorizeUrl: r.url, jobId: r.id };
  } catch (e) {
    if (!e.why) throw e;
    throw new HttpError(e.status || 502, `${app.name} is not connected yet. ${e.message} ${HELP[e.why]}${other}`);
  }
}
/** Second choice: the connection the person already has in their Claude account. Nothing is changed there. */
async function useAccount(app) {
  const { known, server } = await account.accountServer(app.url, { fresh: true });
  if (!known) throw new HttpError(502, 'Claude Code did not answer. Check under AI models that Claude is connected, and try again.');
  if (!server) throw new HttpError(404, `Your Claude account has no ${app.name} connection. Press Connect to sign in to ${app.name} here.`);
  if (!server.connected) throw new HttpError(409, `The ${app.name} connection in your Claude account needs a new sign-in at claude.ai, Settings, Connectors. Or press Connect to sign in to ${app.name} here.`);
  claudeOn(app.id, 'account', server);
  return { connected: true };
}
/** Does the Claude account have this app? Takes about 20 seconds the first time, so the page asks for it by itself. */
export async function accountWay(id) {
  const app = find(id); if (app.via !== 'claude') return { found: false };
  const { known, server } = await account.accountServer(app.url).catch(() => ({ known: false }));
  return { known, found: !!server, connected: !!server?.connected };
}
/** The tools an agent on Claude gets straight from Claude Code for its apps. Only names the Studio knows: the rest stays off. */
export function directTools(appIds = []) {
  return CATALOG.filter((a) => a.via === 'claude' && appIds.includes(a.id)).flatMap((a) => {
    const e = vault.get(`app.${a.id}`) || {};
    if (!e.cliConnected || (vault.secret(a.id) && !a.rest)) return []; // with a key these come through the gateway
    const prefix = e.cliPrefix || (e.cliRoute === 'own' ? `mcp__${a.ownName}__` : `mcp__claude_ai_${a.id}__`);
    return toolsKnown(a.id, a.noSpend ? ['spend'] : []).map((t) => prefix + t);
  });
}
/** Is the app connected by the Claude sign-in this server entry stands for? */
export const claudeWorks = async (app) => {
  const e = vault.get(`app.${app.id}`) || {};
  return e.cliRoute === 'own' ? account.mcpServerConnected(app.ownName) : !!(await account.accountServer(app.url, { fresh: true })).server?.connected;
};

/** Start Connect: discovery, registration and PKCE through the SDK. Returns the app's own authorization URL. */
export async function connect(id, { fetchFn, way } = {}) {
  const app = find(id);
  if (id === 'google') return google.connect();
  if (app.noTools) throw new HttpError(400, `${app.name} connects with a token of your own. Open it on the Apps page.`);
  if (app.via === 'claude') return way === 'account' ? useAccount(app) : claudeSignIn(app);
  const provider = new VaultOAuthProvider(id);
  let result;
  try { result = await auth(provider, { serverUrl: app.url, ...(app.scope ? { scope: app.scope } : {}), ...(fetchFn ? { fetchFn } : {}) }); }
  catch (e) {
    if (/dynamic client registration/i.test(e.message)) {
      throw new HttpError(400, `${app.name} does not let new apps register themselves, so one-click Connect needs a hosted Agent Studio client ID (not set up yet).${app.apiKey ? ' Use "Use an API key" for now.' : ''}`);
    }
    console.error(`[apps] ${id} sign-in: ${e.message}`);
    throw new HttpError(502, `${app.name}'s sign-in page did not open. Check your internet connection and press Connect again.`);
  }
  if (result === 'AUTHORIZED') return { connected: true };
  if (!provider.authorizationUrl) throw new HttpError(502, `${app.name} did not give a sign-in page.`);
  return { authorizeUrl: provider.authorizationUrl.href };
}

/** The app sends the user back here with ?code&state. Exchange the code (PKCE verifier from the vault) for tokens. */
export async function callback({ code, state, error, error_description: desc }) {
  for (const [k, v] of pending) if (Date.now() - v.at > 15 * 60000) pending.delete(k);
  const p = state && pending.get(state);
  if (!p) throw new HttpError(400, 'This sign-in link expired or was not started here. Press Connect again.');
  pending.delete(state); if (!workspaces.has(p.workspace)) throw new HttpError(409, 'The workspace this sign-in was for does not exist any more.');
  return workspaces.run(p.workspace, () => finishSignIn(p, { code, error, desc }));
}
async function finishSignIn(p, { code, error, desc }) {
  if (error) throw new HttpError(400, `${find(p.appId).name} said: ${desc || error}`);
  if (!code) throw new HttpError(400, 'No authorization code came back.');
  const app = find(p.appId);
  let result;
  try { result = await auth(new VaultOAuthProvider(app.id), { serverUrl: app.url, authorizationCode: String(code) }); }
  catch (e) { console.error(`[apps] ${app.id} callback: ${e.message}`); throw new HttpError(502, `${app.name} did not finish the sign-in. Press Connect again.`); }
  if (result !== 'AUTHORIZED') throw new HttpError(502, `${app.name} did not finish the sign-in.`);
  if (app.oneWay) vault.del(`key.${keyName(app.id)}`);
  return { appId: app.id, workspace: p.workspace };
}

// ---------- API keys ----------
export async function saveApiKey(id, apiKey) {
  const app = find(id);
  if (!app.apiKey) throw new HttpError(400, `${app.name} connects with its own sign-in, not an API key.`);
  const k = String(apiKey || '').trim();
  if (k.length < 8) throw new HttpError(400, 'That does not look like an API key.');
  // Free, read-only check (account or quota endpoint). Nothing is generated or billed.
  const r = await fetch(app.apiKey.check, { headers: { [app.apiKey.header]: (app.apiKey.prefix || '') + k }, signal: AbortSignal.timeout(15000) }).catch((e) => ({ ok: false, status: 0, err: e.message }));
  if (!r.ok) throw new HttpError(400, [400, 401, 403].includes(r.status) ? `${app.name} refused that key.` : `Could not check the key with ${app.name} (${r.status || r.err}).`);
  vault.set(`key.${keyName(id)}`, { apiKey: k, savedAt: new Date().toISOString() });
  if (app.oneWay) vault.del(`app.${keyName(id)}`);
  return status(id);
}

/** Headers for calls to the app's MCP server when it is connected with a key instead of OAuth. */
export function keyHeaders(app) { const k = app.apiKey && vault.secret(keyName(app.id)); return k ? { [app.apiKey.header]: (app.apiKey.prefix || '') + k } : {}; }

// ---------- status, disconnect, custom servers ----------
export function status(id) {
  const app = find(id);
  if (id === 'google') return google.appStatus();
  if (id === 'slack') return slack.appStatus();
  const e = vault.get(`app.${keyName(id)}`) || {};
  const key = !!vault.secret(keyName(id));
  const oauth = !!e.tokens?.access_token;
  const cli = !!e.cliConnected;
  const exp = oauth && e.tokens.expires_in && e.tokenSavedAt ? e.tokenSavedAt + e.tokens.expires_in * 1000 : null;
  return {
    id, connected: oauth || key || cli, method: oauth ? 'oauth' : key ? 'apiKey' : cli ? 'claude' : null, hasApiKey: key, viaClaude: cli, route: cli ? e.cliRoute || 'account' : null,
    connectedAt: e.connectedAt || null, expiresAt: exp ? new Date(exp).toISOString() : null, refreshable: !!e.tokens?.refresh_token,
    tools: e.toolCount ?? null, lastError: e.lastError || null,
  };
}
// Claude Code connections are made outside the Studio too (claude.ai connectors), so check them now and then.
let cliCheckedAt = 0;
function refreshClaudeRoutes() {
  if (Date.now() - cliCheckedAt < 60000) return; cliCheckedAt = Date.now();
  for (const a of CATALOG.filter((x) => x.via === 'claude')) {
    const was = vault.get(`app.${a.id}`) || {};
    const same = () => (vault.get(`app.${a.id}`) || {}).cliRoute === was.cliRoute; // not changed while this was asking
    const off = () => vault.update(`app.${a.id}`, (e) => { e.cliConnected = false; return e; });
    if (was.cliRoute === 'own') account.mcpServerConnected(a.ownName).then((ok) => { if (same()) { if (ok) claudeOn(a.id, 'own'); else off(); } }).catch(() => {});
    else if (was.cliRoute === 'account' || (a.autoAccount && !was.cliOff)) {
      account.accountServer(a.url).then(({ known, server }) => {
        if (!known || !same() || (vault.get(`app.${a.id}`) || {}).cliOff) return;
        if (server?.connected) claudeOn(a.id, 'account', server); else if (was.cliConnected) off();
      }).catch(() => {});
    }
  }
}
export function list() {
  refreshClaudeRoutes();
  return all().map((a) => ({ id: a.id, name: a.name, url: a.url, icon: a.icon, description: a.description, cost: a.cost, custom: !!a.custom, each: each(a.id), claudeRoute: a.via === 'claude', keyOnly: !!a.keyOnly, keyIsToken: a.id === 'figma', noTools: !!a.noTools,
    apiKey: a.apiKey ? { where: a.apiKey.where, label: a.apiKey.label } : null, ...status(a.id) }));
}
export function disconnect(id) {
  const app = find(id);
  if (id === 'google') return google.signout().then(() => status(id));
  if (id === 'slack') { slack.disconnect(); return status(id); }
  // Only the Studio's own entry is signed out. A connection of the Claude account stays as it is: the Studio stops using it.
  const own = app.via === 'claude' && (vault.get(`app.${id}`) || {}).cliRoute === 'own';
  if (own) account.mcpForget(app.ownName).catch(() => {});
  vault.del(`app.${keyName(id)}`); vault.del(`key.${keyName(id)}`); if (EACH.has(id)) workspaces.dropChannels();
  if (app.via === 'claude') vault.update(`app.${id}`, (e) => { e.cliOff = true; return e; });
  return status(id);
}
export function addCustom({ name, url }) {
  name = String(name || '').trim();
  let u; try { u = new URL(String(url || '').trim()); } catch { throw new HttpError(400, 'That is not a valid URL.'); }
  if (u.protocol !== 'https:' && !/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) throw new HttpError(400, 'MCP server URLs must start with https://.');
  if (u.username || u.password) throw new HttpError(400, 'Leave sign-in details out of the URL. Connect signs in with OAuth.');
  if (!name || name.length > 40) throw new HttpError(400, 'Give it a short name.');
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);
  if (!ID_RE.test(id) || ['anthropic', 'openai', 'openrouter', 'gemini'].includes(id) || all().some((a) => a.id === id)) throw new HttpError(400, `Pick another name ("${id}" is taken or not allowed).`);
  const list = customApps();
  list.push({ id, name, url: u.href, addedAt: new Date().toISOString() });
  writeJson(CUSTOM_FILE, list);
  return { id };
}
export function removeCustom(id) {
  const list = customApps();
  if (!list.some((a) => a.id === id)) throw new HttpError(404, 'Not a custom server.');
  disconnect(id);
  writeJson(CUSTOM_FILE, list.filter((a) => a.id !== id));
  return { ok: true };
}
export function noteTools(id, count, error) { vault.update(`app.${keyName(id)}`, (e) => { if (count != null) e.toolCount = count; if (error) e.lastError = error; else delete e.lastError; return e; }); }
