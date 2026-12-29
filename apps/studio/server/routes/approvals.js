// Requests that wait for the user's OK (lib/approvals.js). Only a page of this Studio may answer them.
import * as approvals from '../lib/approvals.js';
import * as workspaces from '../lib/workspaces.js';

export default function (route, { runner, live }) {
  approvals.attach(runner); const whose = (project) => workspaces.of(runner.runs.get(project));
  // What it says is private, and the live line can only show half of the browser's secret: pages fetch the request itself.
  approvals.events.on('change', ({ id, status, project, step }) => live('approval', { id, status, project, step, workspace: whose(project) }));
  // api.js has already checked that this is the user's own browser (lib/guard.js).
  route('GET', '/api/approvals', () => { const mine = (l) => l.filter((a) => whose(a.project) === workspaces.current()); const l = approvals.list({ recent: 200 }); return { open: mine(l.open), recent: mine(l.recent).slice(0, 30) }; });
  route('POST', '/api/approvals/:id', ({ params, body }) => approvals.decide(params.id, body?.decision, body?.seal));
}
