// Who does a step now: its own model, its backup, or nobody until the user decides. Only the step in question ever waits.
// The rules, in order:
//   1. The step's model (or its agent's) does the work when its connection is ready and its session did not just fail.
//   2. Else its backup does it, and the step says so (backupUsed, backupWhy).
//   3. A backup that costs money never takes over from a plan by itself: the step waits with that question.
//   4. The user paid step does not start once this month's limit is reached: it waits with that question.
//   5. Without a backup that works, the step waits for the connection.
import { CONNECTIONS, DEFAULT_FOR } from './refs.js';
import { getAgent } from './agents.js';
import { choicesFor, cannotDo, modelName } from './choice.js';
import * as connections from './connections.js';
import * as settings from './settings.js';
import * as ledger from './ledger.js';

const usd = (n) => `$${n.toFixed(2)}`;
const label = (c) => { const n = CONNECTIONS[c.connection].name; const m = modelName(c.ref); return m ? `${m} on ${n}` : n; };
/** The connection whose folder holds a session. Old Codex sessions name none: they live in the user's own Codex folder, which the
 *  Studio no longer uses, so they can not be opened again. */
export const sessionHome = (connection, provider) => connection || (provider === 'openai' ? null : DEFAULT_FOR[provider || 'claude']);
/** Who did it and who pays, for the cost record. */
export const costLine = (s, choice) => ({ provider: choice.provider, connection: choice.connection, asked: s.asked, used: choice.ref, backupUsed: s.backupUsed || undefined, backupWhy: s.backupWhy, paid: s.paid });

export const ANSWERS = { go: 'Try again now', wait: 'Wait for me', paid: 'Use the paid backup this time', over: 'Go over the limit for this step', backup: 'Use the backup this time' };

/** Decide for a step that is about to run. Sets s.useFallbackModel (which modelFor reads) and s.backupWhy.
 *  Returns null, or what the step waits for: { kind: 'connect' | 'paid' | 'limit' | 'cannot', connection, ref, backup, reason, options }. */
export function decide(runner, run, s) {
  const def = run.pipeline.stages.find((x) => x.id === s.id);
  delete s.useFallbackModel; delete s.backupWhy;
  if (def?.tool && !s.toolFallback) return null;
  const { first, backup } = choicesFor(s, def, getAgent(s.agent));
  const spend = run.test ? 'never' : settings.get().permissions.spend; // a test run never pays
  const unfit = (c) => (def?.tool ? cannotDo(c.ref, { ...def, tool: undefined }) : cannotDo(c.ref, def));
  /** Why this choice can not do the step now, or ''. */
  const off = (c) => {
    const name = CONNECTIONS[c.connection].name;
    if (unfit(c)) return `${name} ${unfit(c)}`;
    if (connections.paid(c.connection) && spend === 'never') return `${name} is paid per use, and ${run.test ? 'a test run never pays' : 'paid models are switched off in Settings'}.`;
    if (runner.gate?.(c.provider, c.connection) === false) return connections.lastStatus(c.connection)?.expired ? `The ${name} sign-in ended.` : `${name} is not connected.`;
    return '';
  };
  const wait = (kind, on, reason, options, text) => ({ kind, connection: on.connection, provider: on.provider, ref: on.ref, asked: first.ref, backup: backup?.ref || null, reason, options, text });
  const over = (c) => {
    const limit = settings.get().monthlyPaidUsd;
    if (limit == null || s.allowOverLimit || !connections.paid(c.connection)) return null;
    const { usd: spent } = ledger.paidThisMonth();
    return spent >= limit ? { limit, spent } : null;
  };
  const limitWait = (c, o, more = []) => {
    const reason = `This month's limit for paid models is ${usd(o.limit)}, and ${usd(o.spent)} is used.`;
    return wait('limit', c, reason, [ANSWERS.over, ...more, ANSWERS.wait], `${reason} ${label(c)} is paid per use. What should this step do?`);
  };

  const why = s.modelFailed ? s.modelFailed : off(first);
  const reason = why === true ? `${CONNECTIONS[first.connection].name} could not do it.` : why;
  if (!reason) {
    const o = over(first); if (!o) return null;
    const other = backup && !connections.paid(backup.connection) && !off(backup);
    return limitWait(first, o, other ? [ANSWERS.backup] : []);
  }
  const lost = !s.modelFailed || s.failedSignIn; // the first choice needs the user, rather than having failed at the work
  const connect = (c, r) => {
    const blocked = unfit(c) ? 'Choose another model for it, then try again.' : connections.paid(c.connection) && spend === 'never' ? 'Allow paid models in Settings or choose another model, then try again.' : '';
    return wait(blocked ? 'cannot' : 'connect', c, r, [ANSWERS.go], `${r} ${blocked || `Connect ${CONNECTIONS[c.connection].name} under AI models, and this step carries on.`}`);
  };
  if (!backup || (lost && backup.connection === first.connection)) return connect(first, reason);
  const no = s.backupFailed || off(backup);
  if (no) return lost ? connect(first, `${reason} Its backup can't take over either: ${no}`) : connect(backup, `${reason} Its backup can't take over: ${no}`);
  if (connections.paid(backup.connection) && !connections.paid(first.connection) && !s.allowPaid) {
    return wait('paid', backup, reason, [ANSWERS.paid, ANSWERS.wait], `${reason} The backup is ${label(backup)}, which is paid per use. Use it for this step?`);
  }
  const o = over(backup); if (o) return limitWait(backup, o);
  s.useFallbackModel = true; s.backupWhy = reason;
  return null;
}
