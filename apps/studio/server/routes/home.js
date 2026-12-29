// Home and Activity. Registered after routes/projects.js, which puts the store and the drafts in ctx.
import * as settings from '../lib/settings.js';
import { home } from '../lib/projects/home.js';
import { Activity } from '../lib/projects/activity.js';
import * as workspaces from '../lib/workspaces.js';
import { brief } from './workspaces.js';

export default function homeRoutes(route, ctx) {
  const activity = new Activity(ctx);
  // For the side bar, on every page: small, whatever the number of projects.
  route('GET', '/api/status', () => {
    const here = workspaces.current(); const all = ctx.store.all(here); const n = ctx.store.counts(all); const day = new Date(Date.now() - 86400000).toISOString();
    const stopped = [...ctx.runner.runs.values()].filter((r) => workspaces.of(r) === here).flatMap((r) => { const x = r.stages.find((s) => s.status === 'failed' && s.signedOut); return x ? [{ id: r.id, title: r.title || r.pipeline?.name || r.pipelineId, provider: x.signedOut }] : []; });
    return { workspace: here, workspaces: brief(ctx), fresh: !all.length && !ctx.store.all().length && !settings.get().setupDone, working: n.working, waiting: n.waiting, stopped, news: all.filter((p) => ['waiting', 'fix'].includes(p.status) || (p.status === 'delivered' && p.updatedAt > day)).slice(0, 100).map((p) => ({ id: p.id, title: p.title, status: p.status, text: p.next?.text || '', href: p.next?.href || `/projects/${encodeURIComponent(p.id)}` })) };
  });
  route('GET', '/api/home', ({ q }) => home(ctx, { recent: Math.min(24, Math.max(1, Number(q.recent) || 6)) }));
  route('GET', '/api/activity', ({ q }) => activity.list(q));
  route('GET', '/api/activity.csv', ({ q, res }) => {
    res.writeHead(200, { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store', 'content-disposition': `attachment; filename="activity-${new Date().toISOString().slice(0, 10)}.csv"` }); res.end(activity.csv(q));
  });
}
