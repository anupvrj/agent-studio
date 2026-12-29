import React from 'react';
import { renderIcon } from './icon';
import s from './Status.module.css';

const BOX = { sm: 18, md: 32, lg: 40, xl: 44 };
export const boxSize = (size) => (typeof size === 'number' ? size : BOX[size] || BOX.md);

/**
 * <Status tone="ok">Ready</Status>   <Status tone="turn" pill>Your approval</Status>
 * tone: ok (done, ready) | work (going now) | turn (waiting for you) | off (not on) | bad (failed). The words carry the meaning; the dot only helps.
 */
export function Status({ tone = 'off', pill, children, className = '', ...p }) {
  return <span className={`${s.status} ${s[tone]} ${pill ? s.pill : ''} ${className}`} {...p}><span className={s.dot} aria-hidden />{children}</span>;
}

/** <Beta /> after the name of something that is still being tested. */
export const Beta = () => <span className={s.beta}>Beta</span>;
/** <Soon /> after the name of something that does not exist yet. */
export const Soon = () => <span className={s.beta}>Coming soon</span>;

/** <Tile letter="X" size="sm" /> next to a model name, <Tile icon={Search} /> in a list. size: sm 18 | md 32 | lg 40 | xl 44 | a number. */
export function Tile({ letter, icon, size = 'md', className = '' }) {
  const px = boxSize(size);
  const small = px < 26;
  return (
    <span className={`${s.tile} ${small ? s.small : ''} ${className}`} aria-hidden style={{ width: px, height: px, fontSize: small ? Math.round(px * 0.6) : Math.round(px * 0.38) }}>
      {letter || renderIcon(icon, small ? 12 : Math.round(px * 0.5))}
    </span>
  );
}

const CONNECTIONS = {
  'claude-plan': ['Claude', 'C'], 'claude-key': ['Claude API key', 'C'], claude: ['Claude', 'C'],
  'codex-plan': ['Codex', 'X'], codex: ['Codex', 'X'], openai: ['Codex', 'X'], 'openai-key': ['OpenAI API key', 'A'],
  'openrouter-key': ['OpenRouter', 'O'], openrouter: ['OpenRouter', 'O'], gemini: ['Gemini', 'G'], elevenlabs: ['ElevenLabs', 'E'],
};
/** Name and letter of a connection, from its id or from the record the API returns. */
export function connectionLabel(c) {
  if (!c) return null;
  if (typeof c === 'object') { const d = CONNECTIONS[c.id] || []; return { name: c.name || d[0] || c.id, letter: c.letter || d[1] || (c.name || '?')[0].toUpperCase() }; }
  const d = CONNECTIONS[c] || [c, c[0]?.toUpperCase()];
  return { name: d[0], letter: d[1] };
}

/** <ModelTag name="GPT-6.2 Sol" connection="codex-plan" />. `connection` is an id or a record. Always shows both, because two accounts can offer the same model. */
export function ModelTag({ name, connection, strong, className = '' }) {
  const c = connectionLabel(connection);
  return (
    <span className={`${s.model} ${className}`}>
      {name && <span className={strong ? s.strong : s.name}>{name}</span>}
      {c && <span className={s.via}><Tile letter={c.letter} size="sm" />{c.name}</span>}
    </span>
  );
}
