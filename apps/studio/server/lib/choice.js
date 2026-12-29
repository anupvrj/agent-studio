// Which model does a step, and which one is its backup: the step's own choice, else its agent's, else Claude's plan.
// Reads the refs ("<connection>/<model>") and the older fields (provider, providerModel, model { provider, id }, fallback).
import { CONNECTIONS, DEFAULT_FOR, NONE, DEFAULT_BACKUP, parseRef, cleanRef, cleanBackup, refFromOld, makeRef, banned } from './refs.js';
import { MODELS as CLAUDE_MODELS } from './models.js';
import { PROVIDERS } from './providers.js';
import { isTextFile } from './openrouter.js';
import * as connections from './connections.js';
import * as settings from './settings.js';

const SAFE = 'claude-opus-5-5'; // The user: never use Fable

/** The model a choice without a model id means. */
function modelOf(p, s, agent) {
  let m = p.model || (p.provider === 'claude' ? s?.fast?.model || agent?.model : agent?.provider === p.provider ? agent.providerModel : '') || '';
  if (banned(m)) m = SAFE;
  return m === 'inherit' ? '' : m;
}
const full = (p, s, agent) => { const model = modelOf(p, s, agent); return { ref: makeRef(p.connection, model), connection: p.connection, provider: p.provider, model }; };

/** { first, backup, chosen } of a step. backup is null when there is none, and `wait` is true when the user said "wait for me". */
export function choicesFor(s, def, agent) {
  const own = parseRef(cleanRef(def?.modelRef) || refFromOld(def?.model));
  let p = own;
  if (!p) {
    p = parseRef(agent?.modelRef) || parseRef(refFromOld({ provider: agent?.provider, id: agent?.providerModel })) || parseRef('claude-plan/inherit');
    if (p.provider === 'claude') p = { ...p, model: '' }; // a fast job may set its own Claude model
  }
  const first = full(p, s, agent);
  const said = cleanBackup(def?.backupRef) || refFromOld(def?.fallback) || cleanBackup(agent?.backupRef);
  if (said === NONE) return { first, backup: null, wait: true, chosen: true };
  const backup = full(parseRef(said || DEFAULT_BACKUP), s, agent);
  const same = backup.connection === first.connection && (!said || backup.model === first.model);
  return { first, backup: same ? null : backup, wait: false, chosen: !!said };
}

/** Why this connection can not do this kind of step, in plain words, or ''. */
export function cannotDo(ref, def) {
  const c = CONNECTIONS[parseRef(ref)?.connection];
  if (!c?.textOnly) return '';
  if (def?.tool || def?.forEach) return `can't use ${c.name}: only a plain agent step can.`;
  if (!def?.outputs?.length || def.outputs.some((o) => !isTextFile(o.file))) return `can't use ${c.name}: it only writes text files, and the stage must list them as outputs.`;
  return '';
}

/** The connections these agent steps can not run without: [{ connection, steps }]. A step with a ready backup, or one that
 *  The user told to wait, holds nothing up. `status(id)` resolves to { signedIn }. */
export async function missing(steps, status = connections.status) {
  const out = new Map();
  for (const { s, def, agent } of steps) {
    if (def?.tool && !s?.toolFallback) continue;
    const { first, backup, wait } = choicesFor(s, def, agent);
    if (wait || (await status(first.connection)).signedIn) continue;
    if (backup && backup.connection !== first.connection && !cannotDo(backup.ref, def) && (await status(backup.connection)).signedIn) continue;
    out.set(first.connection, [...(out.get(first.connection) || []), def?.id || s?.id]);
  }
  return [...out].map(([connection, ids]) => ({ connection, steps: ids }));
}

// ---------- the one list of models ----------
const HINT = { 'gpt-6.3-astra': 'Hardest work', 'gpt-6.2-sol': 'Everyday writing', 'gpt-6.1-terra': 'Balanced', 'gpt-6-luna': 'Quick and light' };
const NEEDS = { tools: 'It has no tools, so it can not run programs or use apps.', web: 'It can not search the web.', files: 'It only reads and writes text files.', scenes: 'It can not do a step with one job per scene.' };
const ORDER = ['claude-plan', 'codex-plan', 'gemini', 'claude-key', 'openai-key', 'openrouter-key'];

function modelsOf(id) {
  const c = CONNECTIONS[id];
  if (c.provider === 'claude') return CLAUDE_MODELS.map((m) => ({ id: m.id, name: m.name.replace(/^Claude /, ''), hint: m.tag || 'Older model', older: !!m.older }));
  return PROVIDERS[c.provider].models.map((m) => ({ id: m.id, name: m.label, hint: c.textOnly ? 'Text steps only' : HINT[m.id] || '', older: false }));
}
/** Every model of every connection. The same model can appear twice, once per account. `needs` is what the step must be
 *  able to do (tools, web, files, scenes); a model that can not gets `blocked`, the reason. */
export async function modelOptions(needs = []) {
  const byId = Object.fromEntries((await connections.list()).map((c) => [c.id, c]));
  const spend = settings.get().permissions.spend;
  const order = settings.get().plansFirst ? ORDER : Object.keys(CONNECTIONS);
  return order.map((id) => {
    const c = byId[id]; const why = c.textOnly ? needs.map((n) => NEEDS[n]).filter(Boolean).join(' ') : '';
    const blocked = why || (c.pays === 'paid' && spend === 'never' ? 'Paid models are switched off in Settings.' : null);
    return { connection: { id, provider: c.provider, name: c.name, letter: c.letter, pays: c.pays, paysText: c.paysText, status: c.status, message: c.message },
      models: modelsOf(id).map((m) => ({ ref: makeRef(id, m.id), ...m, pays: c.pays, textOnly: c.textOnly, blocked: blocked || null })) };
  });
}
/** "GPT-6.3 Astra" for a ref; the id when the model is not in the list, '' for the connection's default. */
export function modelName(ref) {
  const p = parseRef(ref); if (!p?.model) return '';
  return modelsOf(p.connection).find((m) => m.id === p.model)?.name || p.model;
}
export { DEFAULT_FOR };
