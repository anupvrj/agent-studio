// What the pages say about each AI connection. The state itself always comes from /api/connections.
import { count } from '@/lib/ago';

export const MAIN = ['claude-plan', 'codex-plan', 'openrouter-key']; // always shown; the others appear once they are used
export const TITLE = { 'claude-plan': 'Claude Code' };
export const titleOf = (c) => TITLE[c.id] || c.name;
export const isKey = (c) => c.kind === 'key' || c.id.endsWith('-key');

export const ABOUT = {
  'claude-plan': { off: 'Use your Claude plan. Sign-in happens on Claude’s own page.', key: 'your Claude plan' },
  'codex-plan': { off: 'Use your ChatGPT plan, only for Agent Studio. Your Codex app keeps its own sign-in.' },
  'openrouter-key': { off: 'One key for many writing models. For text steps only.', where: 'openrouter.ai, Keys', url: 'https://openrouter.ai/keys' },
  'claude-key': { off: 'Pay Anthropic per use. Your Claude plan stays as it is.', where: 'Claude Console, API keys', url: 'https://platform.claude.com/settings/keys' },
  'openai-key': { off: 'Pay OpenAI per use. Your ChatGPT plan stays as it is.', where: 'OpenAI platform, API keys', url: 'https://platform.openai.com/api-keys' },
  gemini: { off: 'Use Gemini models with your Google account or a Gemini key.', where: 'Google AI Studio, API keys', url: 'https://aistudio.google.com/apikey' },
};

export const STATE = { ready: ['ok', 'Ready'], off: ['off', 'Not connected'], checking: ['work', 'Checking'], problem: ['bad', 'Problem'], expired: ['turn', 'Sign in again'] };

export function describe(c) {
  if (c.stopped) return c.message || 'The Studio does not use Claude now. Your sign-in on this computer is unchanged.';
  if (c.status === 'off' && !(c.place === 'separate' && c.installed !== false)) return c.installed === false ? c.message : ABOUT[c.id]?.off || c.message;
  if (c.place === 'separate') return c.status === 'ready' ? 'Signed in with your Claude plan, only for Agent Studio.' : c.status === 'off' ? 'Sign in once for Agent Studio. Claude Code on this computer keeps its own sign-in.' : c.message;
  if (c.status === 'ready' && c.id === 'claude-plan' && c.pays === 'plan') return `Signed in with your ${c.plan ? `Claude ${c.plan}` : 'Claude'} plan${c.account?.includes('@') ? ` (${c.account})` : ''}. You can use an API key instead.`;
  return c.message || (c.status === 'ready' ? 'Connected.' : ABOUT[c.id]?.off);
}

export function usedText(u) {
  if (!u) return 'Not known';
  const bits = [u.agents?.length && count(u.agents.length, 'agent'), u.steps?.length && count(u.steps.length, 'step')].filter(Boolean);
  if (bits.length) return bits.join(', ');
  return u.chat ? 'Chat' : u.compare ? 'Compare' : 'Nothing yet';
}
export const usedTip = (u) => [u?.agents?.length && `Agents: ${u.agents.map((a) => a.name).join(', ')}`, u?.steps?.length && `Steps: ${u.steps.map((a) => a.name).join(', ')}`, u?.automations?.length && `Automations: ${u.automations.map((a) => a.name).join(', ')}`, u?.chat && 'Chat', u?.compare && 'Compare models'].filter(Boolean).join('\n') || undefined;

export const usd = (n) => `$${Number(n || 0).toFixed(n > 0 && n < 0.01 ? 3 : 2)}`;
