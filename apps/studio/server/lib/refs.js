// A connection says who signs in and who pays. A model does the work. A ref names both: "<connection>/<model id>",
// for example "codex-plan/gpt-6.3-astra" or "openrouter-key/openai/gpt-6.3-astra". "inherit" is the connection's own default.
// Only names and text here: what is signed in right now lives in connections.js.
// Older files say { provider, id } instead. They are read as the plan of that provider, never as its key, and are only
// rewritten when the user saves them.

export const CONNECTIONS = {
  'claude-plan': { id: 'claude-plan', provider: 'claude', kind: 'plan', name: 'Claude', letter: 'C', paysText: 'Your Claude plan', cli: 'Claude Code' },
  'claude-key': { id: 'claude-key', provider: 'claude', kind: 'key', name: 'Claude API key', letter: 'C', paysText: 'Pay per use, Anthropic', cli: 'Claude Code' },
  'codex-plan': { id: 'codex-plan', provider: 'openai', kind: 'plan', name: 'Codex', beta: true, letter: 'X', paysText: 'Your ChatGPT plan', cli: 'Codex' },
  'openai-key': { id: 'openai-key', provider: 'openai', kind: 'key', name: 'OpenAI API key', beta: true, letter: 'A', paysText: 'Pay per use, OpenAI', cli: 'Codex' },
  'openrouter-key': { id: 'openrouter-key', provider: 'openrouter', kind: 'key', name: 'OpenRouter', beta: true, letter: 'O', paysText: 'OpenRouter credits', textOnly: true },
  gemini: { id: 'gemini', provider: 'gemini', kind: 'plan', name: 'Gemini', beta: true, letter: 'G', paysText: 'Your Google account', cli: 'Gemini CLI' },
};
export const IDS = Object.keys(CONNECTIONS);
/** The connection an older file means when it names only the provider. */
export const DEFAULT_FOR = { claude: 'claude-plan', openai: 'codex-plan', gemini: 'gemini', openrouter: 'openrouter-key' };
export const NONE = 'none';
/** The backup when nobody chose one: Claude's plan, with the agent's own Claude model. */
export const DEFAULT_BACKUP = 'claude-plan/inherit';

const cleanId = (id) => String(id || '').replace(/[^A-Za-z0-9._:/[\]-]/g, '').slice(0, 80);
export const banned = (id) => /fable/i.test(id || ''); // The user: never use Fable

/** "codex-plan/gpt-6.3-astra" -> { ref, connection, provider, model }. null when it is not a ref. model '' = the default. */
export function parseRef(ref) {
  const t = String(ref || '').trim(); const i = t.indexOf('/');
  const c = CONNECTIONS[i < 0 ? t : t.slice(0, i)];
  if (!c) return null;
  const id = i < 0 ? '' : cleanId(t.slice(i + 1));
  if (banned(id)) return null;
  const model = id === 'inherit' ? '' : id;
  return { ref: makeRef(c.id, model), connection: c.id, provider: c.provider, model };
}
export const makeRef = (connection, model) => `${connection}/${model && model !== 'inherit' ? model : 'inherit'}`;
/** A ref in its usual form, or '' when it is empty or wrong. */
export const cleanRef = (ref) => parseRef(ref)?.ref || '';
/** A backup: a ref, "none" (wait for me), or '' (the default, Claude's plan). */
export const cleanBackup = (ref) => (String(ref || '').trim() === NONE ? NONE : cleanRef(ref));
/** The ref an older { provider, id } means. */
export function refFromOld(m) {
  if (!m || typeof m !== 'object') return '';
  const provider = { codex: 'openai', chatgpt: 'openai' }[m.provider] || m.provider || 'claude';
  return DEFAULT_FOR[provider] && !banned(m.id) ? makeRef(DEFAULT_FOR[provider], cleanId(m.id)) : '';
}
/** The { provider, id } older parts of the Studio read. */
export function oldFromRef(ref) { const p = parseRef(ref); return p ? { provider: p.provider, id: p.model } : undefined; }

/** Both spellings of a step's choice, whichever the file has: { modelRef, backupRef }. A ref wins over the older fields. */
export function stepRefs(def) {
  return { modelRef: cleanRef(def?.modelRef) || refFromOld(def?.model), backupRef: cleanBackup(def?.backupRef) || refFromOld(def?.fallback) };
}

/** A page may send back both spellings of a choice when it changed only one. What differs from `before` is the change;
 *  the other spelling is dropped. `pairs` is [[ref field, [older fields]], ...]. */
export function onlyTheChange(input, before, pairs) {
  const out = { ...input }; const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  for (const [ref, old] of pairs) {
    if (!(ref in input)) continue;
    const oldChanged = old.some((k) => k in input && !same(input[k], before?.[k]));
    if ((input[ref] || '') !== (before?.[ref] || '')) for (const k of old) delete out[k];
    else if (oldChanged) delete out[ref];
  }
  return out;
}
