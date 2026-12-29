// How the Studio shows an agent: its name, its job in one line, an icon, its apps and what happens with its models.
import { Bot, Film, Image, LayoutPanelLeft, PenLine, Puzzle, Search, Send, ShieldCheck, Volume2 } from 'lucide-react';
import { modelName, splitRef } from '@/components/kit';

/** "script-writer-agent" -> "Script writer". The file name stays the id. */
export const agentTitle = (name) => { const t = String(name || '').replace(/-agent$/, '').replace(/-/g, ' ').replace(/\b(bgm|sfx|ai|seo)\b/g, (x) => x.toUpperCase()); return t ? t[0].toUpperCase() + t.slice(1) : ''; };

const ICONS = [
  [/valid|check|review|quality/, ShieldCheck], [/thumb|cover|image|photo/, Image], [/publish|post|send|deliver/, Send],
  [/voice|sound|audio|bgm|sfx|music|mix|transcri/, Volume2], [/edit|render|video|footage|cut|compil/, Film],
  [/screen|scene|story|style|design|look|template|direct/, LayoutPanelLeft], [/component|build|install/, Puzzle],
  [/script|write|hook|caption|copy/, PenLine], [/research|find|hunt|fetch|breakdown|analy|learn/, Search],
];
/** An icon for an agent or a step, from the words in its name. */
export const iconFor = (name) => ICONS.find(([re]) => re.test(String(name || '').toLowerCase()))?.[1] || Bot;

/** The job in one short line. Descriptions are long: they tell Claude when to use the agent. */
export function jobOf(a) {
  const t = String(a?.goal || a?.description || '').trim().replace(/\s+/g, ' ');
  const body = t.replace(/^[A-Z][\w ,-]{2,38}: (?=\w)/, ''); // "Channel learner, step 2: studies…"
  const first = body.split(/(?<=[a-z)])[.:;](?:\s|$)/)[0];
  return first ? first[0].toUpperCase() + first.slice(1) : '';
}

const SERVER = { elevenlabs: 'ElevenLabs', heygen: 'HeyGen', hyperframes: 'HyperFrames', figma: 'Figma', canva: 'Canva', gmail: 'Gmail', notion: 'Notion', higgsfield: 'Higgsfield' };
/** "mcp__claude_ai_elevenlabs__creative_generate_speech" -> "ElevenLabs". */
export const serverOf = (tool) => { const id = String(tool).split('__')[1]?.replace(/^(claude_ai|claude\.ai|plugin)[ _]/i, '').toLowerCase() || ''; const k = Object.keys(SERVER).find((x) => id.includes(x)); return k ? SERVER[k] : id.replace(/[_-]+/g, ' ').replace(/^./, (c) => c.toUpperCase()); };
/** The names of the apps an agent may use: the Studio's own, and those it reaches through the Claude account. */
export function appNames(a, apps) {
  const own = (a.apps || []).map((id) => apps?.find((x) => x.id === id)?.name || SERVER[id] || agentTitle(id));
  return [...new Set([...own, ...(a.extraTools || []).filter((t) => t.startsWith('mcp__')).map(serverOf)])];
}

const OLD = { claude: 'claude-plan', openai: 'codex-plan', gemini: 'gemini', openrouter: 'openrouter-key' };
export const DEFAULT_BACKUP = 'claude-plan/inherit';
/** The model an agent starts with. Agents from before connections only have a provider and a model. */
export const refOf = (a) => a?.modelRef || (a?.provider && a.provider !== 'claude' ? `${OLD[a.provider]}/${a.providerModel || 'inherit'}` : `claude-plan/${a?.model || 'inherit'}`);
/** "inherit" on a Claude account means the agent's own Claude model. */
const full = (ref, a) => { const r = splitRef(ref); return r.model && r.model !== 'inherit' ? ref : r.connection.startsWith('claude') && a?.model && a.model !== 'inherit' ? `${r.connection}/${a.model}` : `${r.connection}/inherit`; };

/** What a choice of model and backup means now, by the same rules as the engine (server/lib/choice.js):
 *  { first, back, none, asks, state } where state is ready | backup | ask | connect | checking. */
export function choiceOf({ modelRef, backupRef, agent, connections, options }) {
  const con = Object.fromEntries((connections || []).map((c) => [c.id, c])); const names = new Map((options || []).flatMap((g) => g.models.map((m) => [m.ref, m.name])));
  const show = (ref) => { const f = full(ref, agent); const r = splitRef(f); return { ref: f, connection: r.connection, name: names.get(f) || modelName(r.model) }; };
  const said = backupRef || agent?.backupRef || ''; const first = show(modelRef || refOf(agent)); const back = show(said && said !== 'none' ? said : DEFAULT_BACKUP);
  const none = said === 'none' || (back.connection === first.connection && (!said || back.ref === first.ref));
  const ready = (id) => con[id]?.status === 'ready'; const paid = (id) => con[id]?.pays === 'paid';
  const asks = !none && paid(back.connection) && !paid(first.connection);
  const known = con[first.connection] && con[first.connection].status !== 'checking';
  const state = !known ? 'checking' : ready(first.connection) ? 'ready' : none || back.connection === first.connection || !ready(back.connection) ? 'connect' : asks ? 'ask' : 'backup';
  return { first, back, none, asks, state };
}
export const STATES = { ready: ['ok', 'Ready'], backup: ['turn', 'Using backup'], ask: ['turn', 'Asks you first'], connect: ['turn', 'Needs sign-in'], checking: ['work', 'Checking'] };

/** What a model must be able to do for this agent. Text-only models can't use tools or the web. */
export const needsOfAgent = (a) => [(a.tools?.includes('Bash') || a.extraTools?.length || a.apps?.length) && 'tools', a.tools?.some((t) => t.startsWith('Web')) && 'web'].filter(Boolean).join(',');
