// Workspaces: the list with what waits in each, new, change, delete, and moving a project or an automation. And the Calendar.
import { HttpError } from '../lib/util.js';
import * as workspaces from '../lib/workspaces.js';
import * as zernio from '../lib/zernio.js';
import * as settings from '../lib/settings.js';
import * as google from '../lib/google/auth.js';
import { reelsDir, shownPath } from '../lib/projects/reels.js';
import { brand, setBrand } from '../lib/lessons.js';
import { paidThisMonth } from '../lib/ledger.js';
import { calendar } from '../lib/calendar.js';

/** For the side bar: small, on every page. */
export function brief(ctx) { return workspaces.list().map((w) => { const n = ctx.store.counts(ctx.store.all(w.id)); return { ...workspaces.view(w.id), waiting: n.waiting, working: n.working }; }); }

export default function workspaceRoutes(route, ctx) {
  const { store, runner, scheduler, drafts } = ctx;
  const cents = (n) => Math.round(n * 10000) / 10000;
  const auto = (id) => scheduler.items.filter((s) => workspaces.of(s) === id);
  /** One workspace for the settings page. */
  const full = (id) => workspaces.run(id, async () => {
    const all = store.all(id); const paid = paidThisMonth(new Date(), (dir) => runner.runs.has(dir) && workspaces.of(runner.runs.get(dir)) === id); const g = google.account();
    let channels = []; let error = null; const on = zernio.connected(); if (on) try { channels = (await zernio.channels()).map((c) => ({ id: c.id, platform: c.platform, name: c.name, handle: c.handle })); } catch (e) { error = e.message; }
    const { newProjects } = settings.get();
    return { ...workspaces.view(id), first: id === workspaces.FIRST, projects: all.length, automations: auto(id).length, drafts: drafts.list(id).length, zernio: { connected: on, channels, error }, google: { state: g.state, email: g.email },
      settings: { seconds: newProjects.seconds, shape: newProjects.shape, brand: brand(), folder: shownPath(reelsDir()) }, paidUsd: cents(paid.usd), paidUnknown: paid.unknown };
  });
  const view = async () => { const paid = paidThisMonth(); return { current: workspaces.current(), icons: workspaces.ICONS, workspaces: await Promise.all(workspaces.list().map((w) => full(w.id))), paidUsd: cents(paid.usd), paidUnknown: paid.unknown, monthlyPaidUsd: settings.get().monthlyPaidUsd }; };

  route('GET', '/api/workspaces', view);
  route('POST', '/api/workspaces', async ({ body }) => { if (workspaces.list().length === 1) await zernio.settle(); return workspaces.view(workspaces.create(body).id); });
  route('PATCH', '/api/workspaces/:id', async ({ params, body }) => {
    workspaces.get(params.id); if (body.name !== undefined || body.icon !== undefined) workspaces.edit(params.id, body);
    await workspaces.run(params.id, async () => { if (body.seconds !== undefined) settings.set({ newProjects: { seconds: body.seconds } }); if (body.brand !== undefined) setBrand(body.brand); });
    return full(params.id);
  });
  route('DELETE', '/api/workspaces/:id', async ({ params }) => {
    const w = workspaces.get(params.id); const n = store.all(w.id).length + auto(w.id).length + drafts.list(w.id).length;
    if (n) throw new HttpError(409, `"${w.name}" still has projects, drafts or automations. Move or delete them first.`);
    if (w.id === workspaces.FIRST) return workspaces.remove(w.id); // says why not
    await workspaces.run(w.id, async () => { const apps = await import('../lib/apps.js'); await google.signout(); apps.disconnect('zernio'); apps.disconnect('slack'); });
    return workspaces.remove(w.id);
  });
  route('POST', '/api/projects/:id/workspace', ({ params, body }) => store.move(params.id, String(body.workspace || '')));
  route('POST', '/api/automations/:id/workspace', ({ params, body }) => scheduler.automations.move(params.id, String(body.workspace || '')));
  route('POST', '/api/zernio/channels/:id/workspace', ({ params, body }) => zernio.moveChannel(params.id, String(body.workspace || '')));

  route('GET', '/api/calendar', ({ q }) => calendar(ctx, scheduler, q));
}
