// Workspaces: "Personal" and "Business" side by side. Each has its own projects, automations, channels, Google account and
// posts. Templates, agents, workflows, sounds and the sign-ins of the AI tools are shared by all.
//
// Nothing is moved or copied for it. A project, chat, draft or automation carries `workspace`: the id of the one it is in.
// Without it, it is in the first one, so everything from before workspaces is in Personal.
//
// Which one a piece of work is in is known by run(id, fn): the request of a page (server/api.js), an automation, an agent's
// tool call. Everything below it (Zernio, Google, Slack, the settings) asks current(). Work on a project always runs in the
// workspace of the project itself, whatever the page said.
//
// .studio/workspaces.json: { list: [{ id, name, icon, folder?, prefs?, createdAt }], channels: { [accountId]: workspaceId } }
import path from 'node:path';
import { AsyncLocalStorage } from 'node:async_hooks';
import { P, HttpError, readJson, writeJson, rid } from './util.js';

const FILE = path.join(P.studio, 'workspaces.json');
export const FIRST = 'personal';
/** The pictures a workspace can have. Their colours live with the page (components/WorkspaceTile.jsx). */
export const ICONS = ['person', 'briefcase', 'store', 'heart', 'cap', 'camera'];
const MOST = 12;

let data = null;
function load() {
  if (data) return data;
  const d = readJson(FILE, {}) || {}; const list = (Array.isArray(d.list) ? d.list : []).filter((w) => /^(personal|ws-[a-z0-9]{6,12})$/.test(w?.id || '') && w.name);
  if (!list.some((w) => w.id === FIRST)) list.unshift({ id: FIRST, name: 'Personal', icon: 'person' });
  data = { list, channels: d.channels && typeof d.channels === 'object' ? d.channels : {} }; return data;
}
const save = () => writeJson(FILE, data);
/** Tests only. */
export const _reload = () => { data = null; };

export const list = () => load().list.map((w) => ({ ...w }));
export const has = (id) => load().list.some((w) => w.id === id);
export function get(id) { const w = load().list.find((x) => x.id === id); if (!w) throw new HttpError(404, 'This workspace does not exist any more.'); return { ...w }; }
/** The workspace of a run, chat, draft or automation. */
export const of = (record) => (record?.workspace && has(record.workspace) ? record.workspace : FIRST);
export const view = (id) => { const { id: i, name, icon } = get(id); return { id: i, name, icon }; };

// ---------- where the work is now ----------
const here = new AsyncLocalStorage();
export const run = (id, fn) => here.run(has(id) ? id : FIRST, fn);
export const current = () => { const id = here.getStore(); return id && has(id) ? id : FIRST; };
/** The name of a vault entry or file that each workspace has of its own. The first one keeps the old name. */
export const own = (name, id = current()) => (id === FIRST ? name : `${name}.${id}`);

// ---------- changes ----------
const nameOf = (v, not) => {
  const name = String(v ?? '').replace(/[\u0000-\u001f<>]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!name) throw new HttpError(400, 'Give the workspace a name.');
  if (load().list.some((w) => w.id !== not && w.name.toLowerCase() === name.toLowerCase())) throw new HttpError(400, `You already have a workspace called "${name}".`);
  return name;
};
const iconOf = (v) => { if (!ICONS.includes(v)) throw new HttpError(400, 'Choose one of the pictures.'); return v; };
export function create({ name, icon = 'briefcase' } = {}) {
  if (load().list.length >= MOST) throw new HttpError(400, `${MOST} workspaces are the most.`);
  const w = { id: `ws-${rid(8)}`, name: nameOf(name), icon: iconOf(icon), createdAt: new Date().toISOString() }; data.list.push(w); save(); return { ...w };
}
export function edit(id, b = {}) {
  get(id); const to = {}; if (b.name !== undefined) to.name = nameOf(b.name, id); if (b.icon !== undefined) to.icon = iconOf(b.icon);
  Object.assign(data.list.find((w) => w.id === id), to); save(); return get(id);
}
/** Only an empty one: routes/workspaces.js checks that before. */
export function remove(id) {
  get(id); if (id === FIRST) throw new HttpError(409, 'The first workspace stays. You can give it another name.');
  data.list = data.list.filter((w) => w.id !== id); for (const [k, v] of Object.entries(data.channels)) if (v === id) delete data.channels[k];
  save(); return { ok: true };
}

/** Settings a workspace has of its own (settings.js). The first one keeps its settings where they always were. */
export const prefs = (id = current()) => (id === FIRST ? {} : load().list.find((w) => w.id === id)?.prefs || {});
export function keepPrefs(patch, id = current()) { get(id); const w = data.list.find((x) => x.id === id); w.prefs = { ...w.prefs, ...patch }; save(); }

// ---------- channels ----------
/** Every channel belongs to one workspace, also when two workspaces are signed in to the same Zernio account. */
export const channelOwner = (account) => { const w = Object.hasOwn(load().channels, account) ? data.channels[account] : null; return w && has(w) ? w : null; };
export function giveChannels(accounts, id = current()) { get(id); let n = 0; for (const a of accounts) if (data.channels[a] !== id) { data.channels[a] = id; n += 1; } if (n) save(); }
export function dropChannels(id = current()) { load(); let n = 0; for (const [k, v] of Object.entries(data.channels)) if (v === id) { delete data.channels[k]; n += 1; } if (n) save(); }
