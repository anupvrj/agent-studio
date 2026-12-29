// Slack: the user's own app, one place to write to, and "it is your turn" messages. The work is in lib/slack.js.
import { HttpError } from '../lib/util.js';
import * as slack from '../lib/slack.js';
import * as approvals from '../lib/approvals.js';
import { home } from '../lib/projects/home.js';
import * as workspaces from '../lib/workspaces.js';

const HERE = /^(localhost|127\.0\.0\.1)(:\d+)?$/;
export default function slackRoutes(route, ctx) {
  const add = (method, path, fn) => route(method, path, async (c) => {
    if (!HERE.test(c.req.headers.host || '')) throw new HttpError(403, 'Forbidden host');
    return fn(c.body || {});
  });
  add('GET', '/api/slack', () => slack.state());
  add('POST', '/api/slack/token', (b) => slack.saveToken(b.token));
  add('PUT', '/api/slack', (b) => slack.choose(b));
  add('POST', '/api/slack/test', () => slack.test());

  // Asked once for each workspace, in that workspace. Everything Home shows under "Waiting for you", plus app calls that wait for an OK.
  const changed = slack.watch(() => {
    const l = home(ctx, { recent: 1 }).waiting; const here = new Set(l.map((w) => w.projectId));
    return [...l.map((w) => ({ id: w.id, title: w.title, kind: w.kind })),
      ...approvals.list().open.filter((a) => a.status === 'open' && !here.has(a.project) && workspaces.of(ctx.runner.runs.get(a.project)) === workspaces.current()).map((a) => ({ id: `ok:${a.id}`, title: ctx.runner.runs.get(a.project)?.title || a.appName, kind: 'approval' }))];
  });
  ctx.runner.on('run', changed); ctx.chats?.on('chat', changed); approvals.events.on('change', changed);
}
