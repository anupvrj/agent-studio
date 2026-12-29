// Automations (lib/automations): list, edit, turn on, run, test. The older /api/schedules routes work on the same entries.
import * as gmail from '../lib/google/gmail.js';

export default function (route, { scheduler }) {
  const a = scheduler.automations;
  route('GET', '/api/automations', () => a.list());
  route('GET', '/api/automations/ideas', () => a.ideas());
  route('GET', '/api/automations/trigger-options', async () => {
    const o = a.options(); let labels = [];
    if (o.triggers.find((t) => t.type === 'gmail').available) try { labels = (await gmail.labels()).filter((l) => !l.system).map((l) => l.name); } catch { /* the field takes a typed name too */ }
    return { ...o, labels };
  });
  route('POST', '/api/automations', ({ body }) => a.create(body || {}));
  route('GET', '/api/automations/:id', ({ params }) => a.get(params.id));
  route('PUT', '/api/automations/:id', ({ params, body }) => a.update(params.id, body));
  route('DELETE', '/api/automations/:id', ({ params }) => a.remove(params.id));
  route('POST', '/api/automations/:id/toggle', ({ params, body }) => a.toggle(params.id, body?.enabled));
  route('POST', '/api/automations/:id/run', ({ params }) => a.run(params.id));
  route('POST', '/api/automations/:id/test', ({ params }) => a.test(params.id));
  route('GET', '/api/automations/:id/runs', ({ params }) => a.runs(params.id));
}
