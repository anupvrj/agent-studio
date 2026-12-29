import React from 'react';
import { TriangleAlert, Info, CircleCheck, CircleAlert } from 'lucide-react';
import { Button } from './Button';
import { renderIcon } from './icon';
import { Beta } from './Status';
import s from './Layout.module.css';

/** The page area inside the shell: <Page><PageHead … />…</Page>. `width` caps it, for example 860 for a settings form. */
export const Page = ({ children, width, className = '' }) => <div className={`${s.page} ${className}`}>{width ? <div style={{ maxWidth: width }}>{children}</div> : children}</div>;

/** `beta` puts the Beta tag after the title. <PageHead title="Agents" sub="Each agent has one job." actions={<Button kind="primary" icon={Plus}>New agent</Button>} />. The only h1 of the page. */
export function PageHead({ title, sub, actions, beta }) {
  return <header className={s.pageHead}><div><h1>{title}{beta && <> <Beta /></>}</h1>{sub && <p>{sub}</p>}</div>{actions && <div className={s.actions}>{actions}</div>}</header>;
}

/** <Card title="Look" actions={…}>…</Card>. `band` gives the title its own tinted row and no padding below, for a list of Rows. tone="turn" | "on" colours the border. */
export function Card({ title, sub, actions, band, tone, flush, children, className = '', as: As = 'section', ...p }) {
  return (
    <As className={`${s.card} ${band ? s.band : flush ? '' : s.pad} ${tone ? s[`card_${tone}`] : ''} ${className}`} {...p}>
      {(title || actions) && <div className={s.cardHead}><div>{title && <h3>{title}</h3>}{sub && <p>{sub}</p>}</div>{actions && <div className={s.actions}>{actions}</div>}</div>}
      {children}
    </As>
  );
}

/** A line in a list or a settings card: <Row icon={<AppLogo id="gmail" />} title="Gmail" sub="Read emails"><Switch … /></Row> */
export function Row({ icon, title, sub, children }) {
  return <div className={s.row}>{icon}<div className={s.rowWords}><div className={s.rowTitle}>{title}</div>{sub && <div className={s.rowSub}>{sub}</div>}</div>{children && <div className={s.rowEnd}>{children}</div>}</div>;
}

const NOTE = { turn: TriangleAlert, info: Info, ok: CircleCheck, bad: CircleAlert };
/** <Note tone="turn" title="Codex needs you to sign in again" action={<Button kind="primary">Sign in</Button>}>One step is using its backup.</Note>. tone: turn | info | ok | bad. icon={null} hides the icon. */
export function Note({ tone = 'info', title, action, icon, children }) {
  return (
    <div className={`${s.note} ${s[`note_${tone}`]}`} role={tone === 'bad' ? 'alert' : undefined}>
      {icon !== null && <span className={s.noteIcon}>{renderIcon(icon || NOTE[tone], 20)}</span>}
      <div className={s.noteWords}>{title && <b>{title}</b>}{children && <div>{children}</div>}</div>
      {action && <div className={s.actions}>{action}</div>}
    </div>
  );
}

/** Grey shapes while loading. <Skeleton /> one line, <Skeleton lines={3} />, <Skeleton height={120} />, <Skeleton rows={5} /> for a table. */
export function Skeleton({ lines = 1, rows, height, width, label = 'Loading' }) {
  const n = rows || lines;
  return (
    <div className={`${s.skeleton} ${rows ? s.skelRows : ''}`} role="status" aria-label={label}>
      {Array.from({ length: n }, (_, i) => <span key={i} style={{ height: height || (rows ? 44 : 14), width: width || (!rows && n > 1 && i === n - 1 ? '60%' : '100%'), borderRadius: height > 40 ? 12 : 6 }} />)}
    </div>
  );
}

/** <Empty title="No projects yet" text="Describe a video to start one." action={<Button kind="primary">New project</Button>} /> */
export function Empty({ title, text, action, icon, children }) {
  return <div className={s.empty}>{icon && <span className={s.emptyIcon}>{renderIcon(icon, 24)}</span>}<h3>{title}</h3>{(text || children) && <p>{text || children}</p>}{action && <div className={s.actions}>{action}</div>}</div>;
}

/** <ErrorState error={error} onRetry={reload} />. `error` is an Error or a text. */
export function ErrorState({ error, onRetry, title = 'This did not load' }) {
  return <div className={s.empty} role="alert"><span className={`${s.emptyIcon} ${s.badIcon}`}><CircleAlert size={24} strokeWidth={1.75} aria-hidden /></span><h3>{title}</h3><p>{typeof error === 'string' ? error : error?.message || 'Something went wrong.'}</p>{onRetry && <div className={s.actions}><Button onClick={() => onRetry()}>Try again</Button></div>}</div>;
}
