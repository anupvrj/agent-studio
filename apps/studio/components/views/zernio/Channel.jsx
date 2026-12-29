import React from 'react';
import s from './Zernio.module.css';

const MARK = { instagram: 'IG', linkedin: 'in', facebook: 'f', threads: '@', tiktok: 'TT', youtube: 'YT', twitter: 'X' };
/** The coloured square of a channel. Decorative: its name is always next to it. */
export const Mark = ({ platform, name }) => <span className={`${s.mark} ${s[platform] || ''}`} aria-hidden>{MARK[platform] || (name || platform || '?')[0].toUpperCase()}</span>;

/** One channel in a bordered row: <Channel c={c} sub="@name" check={…}>what is at its end</Channel> */
export function Channel({ c, title, sub, bad, check, children, below }) {
  return (
    <li className={s.box}>
      <div className={s.row}>{check}<Mark platform={c.platform} name={c.name} /><div className={s.words}><b>{title || c.name}</b>{sub && <span className={bad ? s.bad : undefined}>{sub}</span>}</div>{children && <div className={s.end}>{children}</div>}</div>
      {below}
    </li>
  );
}
