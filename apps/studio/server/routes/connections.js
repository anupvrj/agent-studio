// The Studio's AI connections, and the one list of models. No answer ever holds a key, a token or a part of one.
import * as connections from '../lib/connections.js';
import * as settings from '../lib/settings.js';
import { usedBy, impact } from '../lib/usage.js';
import { modelOptions } from '../lib/choice.js';
import { busy } from '../lib/sessions.js';

export default function (route, { runner, scheduler }) {
  const all = async (o) => {
    const uses = usedBy(scheduler);
    return (await connections.list({ ...o, limitUsd: settings.get().monthlyPaidUsd })).map((c) => ({ ...c, usedBy: uses[c.id] }));
  };
  const one = async (id) => { connections.def(id); return (await all()).find((c) => c.id === id); };
  // Steps that waited for this account carry on by themselves.
  connections.onReady((id) => runner.connected(id));

  route('GET', '/api/connections', ({ q }) => all({ fresh: q.fresh === '1' }));
  route('GET', '/api/connections/jobs/:id', ({ params }) => connections.job(params.id));
  route('POST', '/api/connections/jobs/:id/code', ({ params, body }) => { connections.sendCode(params.id, body.code); return connections.job(params.id); });
  route('POST', '/api/connections/jobs/:id/cancel', ({ params }) => { connections.cancel(params.id); return { ok: true }; });
  // Claude's plan: one sign-in for the whole computer (shared), or one only for the Studio (separate).
  const plan = async (o) => ({ ...o, connection: await one('claude-plan') });
  route('GET', '/api/connections/claude-plan/place', () => connections.claudePlace(busy('claude-plan')));
  route('PUT', '/api/connections/claude-plan/place', async ({ body }) => plan(await connections.setClaudePlace(body.place, busy('claude-plan'))));
  route('POST', '/api/connections/claude-plan/stop', () => plan(connections.stopClaude()));
  route('POST', '/api/connections/claude-plan/start', async () => plan(await connections.startClaude()));
  route('GET', '/api/connections/:id', ({ params }) => one(params.id));
  route('GET', '/api/connections/:id/impact', ({ params }) => impact(params.id, scheduler));
  route('POST', '/api/connections/:id/signin', ({ params, body }) => connections.signIn(params.id, { apiKey: body.apiKey }));
  route('POST', '/api/connections/:id/test', async ({ params }) => ({ ...(await connections.test(params.id)), connection: await one(params.id) }));
  route('POST', '/api/connections/:id/signout', async ({ params }) => ({ ...(await connections.signOut(params.id)), connection: await one(params.id) }));
  route('GET', '/api/model-options', ({ q }) => modelOptions(String(q.needs || '').split(',').map((x) => x.trim()).filter(Boolean)));
}
