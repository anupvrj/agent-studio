import React from 'react';
import { Tile, boxSize } from './Status';
import s from './AppLogo.module.css';

// Files are in public/logos (Simple Icons, see LICENSE.md there). Apps without one get a letter tile.
const LOGO = {
  gmail: 'gmail', drive: 'drive', googledrive: 'drive', 'google-drive': 'drive', calendar: 'calendar', googlecalendar: 'calendar', 'google-calendar': 'calendar',
  sheets: 'sheets', googlesheets: 'sheets', 'google-sheets': 'sheets', youtube: 'youtube', google: 'google', canva: 'canva', figma: 'figma',
  elevenlabs: 'elevenlabs', instagram: 'instagram', slack: 'slack', notion: 'notion',
};
const DARK = new Set(['zernio']);
const LETTER = { heygen: 'H', higgsfield: 'H', hyperframes: 'H', claude: 'C', codex: 'X', openai: 'A', openrouter: 'O', gemini: 'G' };

/** <AppLogo id="gmail" size={34} />. Decorative: put the app's name next to it. An unknown id shows its first letter, or `name`'s. */
export function AppLogo({ id = '', size = 34, name }) {
  const file = LOGO[id.toLowerCase()];
  const px = boxSize(size);
  if (!file) return <Tile letter={LETTER[id.toLowerCase()] || (name || id || '?')[0].toUpperCase()} size={px} className={DARK.has(id.toLowerCase()) ? s.dark : ''} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <span className={s.logo} style={{ width: px, height: px }}><img src={`/logos/${file}.svg`} alt="" width={Math.round(px * 0.54)} height={Math.round(px * 0.54)} /></span>;
}
