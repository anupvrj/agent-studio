'use client';
import React, { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { onStream } from '@/lib/stream';
import { Button, useApi, useToast } from '@/components/kit';
import { call, useStepCtx } from './use';
import s from './Answer.module.css';

/** The open requests a step waits for, live. A browser that is not connected gets the connect screen from this call. */
export function useRequests(w) {
  const ids = w?.kind === 'approval' ? w.approvals || [] : []; const list = useApi(ids.length ? '/api/approvals' : null); const { reload } = list;
  useEffect(() => onStream('approval', reload), [reload]);
  return { open: (list.data?.open || []).filter((a) => ids.includes(a.id) && a.canDecide), error: list.error, reload, loading: !list.data && !list.error };
}
/** A yes carries the seal of the request that was on screen, so it never counts for one that changed meanwhile. */
export const decide = (a, yes) => api.post(`/api/approvals/${a.id}`, yes ? { decision: 'once', seal: a.seal } : { decision: 'deny' });

/**
 * The buttons for whatever a step waits for. The words come from the server; what each one does is its tooltip.
 * Going on with something paid is never the coloured button.
 * When the step works without paid tools, No is the main button and stands first: nothing is spent by pressing it.
 */
export default function Answer({ stage }) {
  const w = stage?.waiting; const { act, busy, base, reload } = useStepCtx(); const toast = useToast(); const r = useRequests(w); const [picked, setPicked] = useState('');
  if (!w) return null;
  if (w.kind === 'approval') {
    if (r.error) return <p className={s.trouble} role="alert">The buttons did not load. <button type="button" onClick={r.reload}>Try again</button></p>;
    const go = async (a, yes) => {
      setPicked(`${a.id}${yes}`);
      try { await decide(a, yes); toast(yes ? 'Yes, sent. The step goes on.' : 'No, sent. The step goes on without it.'); } catch (e) { toast(e.message, 'error'); }
      setPicked(''); await r.reload(); reload();
    };
    return (
      <div className={s.list}>{r.open.map((a) => (
        <div key={a.id} className={s.one}>
          {r.open.length > 1 && <p>{a.what}</p>}
          <div className={s.buttons}>
            {[a.safe !== 'no', a.safe === 'no'].map((yes, i) => <Button key={String(yes)} kind={i ? 'default' : 'primary'} busy={picked === `${a.id}${yes}`} disabled={!!picked} title={yes ? a.yesDoes : a.noDoes} aria-label={`${yes ? a.yes : a.no}: ${a.what}`} onClick={() => go(a, yes)}>{yes ? a.yes : a.no}</Button>)}
          </div>
        </div>))}
      </div>
    );
  }
  const go = (o) => { setPicked(o); act('answer', () => call('POST', `${base}/answer`, { stageId: stage.id, text: o }), /wait/i.test(o) ? 'It waits for you' : 'It goes on'); };
  return (
    <div className={s.buttons}>
      {w.kind === 'connect' && <Button kind="primary" href={`/ai-models?tab=connections&connect=${encodeURIComponent(w.connection || '')}`}>Sign in</Button>}
      {w.kind === 'cannot' && stage.agent && <Button kind="primary" href={`/agents/${encodeURIComponent(stage.agent)}`}>Choose another model</Button>}
      {(w.options || []).map((o, i) => <Button key={o} kind={i === 0 && !['connect', 'cannot', 'paid', 'limit'].includes(w.kind) ? 'primary' : 'default'} busy={busy === 'answer' && picked === o} disabled={!!busy} onClick={() => go(o)}>{o}</Button>)}
    </div>
  );
}
