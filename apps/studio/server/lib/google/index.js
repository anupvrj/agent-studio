// What the Studio's pages see of Google. No key, token or scope list leaves from here.
import * as auth from './auth.js';
import * as cfg from './config.js';
import * as agents from '../agents.js';
import * as gmail from './gmail.js';
import * as drive from './drive.js';
import * as calendar from './calendar.js';
import { toolsFor } from './tools.js';

const WEEK = 7 * 86400000;
function hint(a) {
  if (a.state === 'no-key') return { kind: 'personal', text: 'When Google Cloud asks for the user type, choose "Personal" if you see it. Then the sign-in does not end after 7 days.', url: 'https://support.google.com/cloud/answer/15549945' };
  if (!a.signedInAt) return null;
  return { kind: 'testing-7-days', endsAt: a.endsAt || new Date(Date.parse(a.signedInAt) + WEEK).toISOString(), text: 'If your Google project is set to "Testing", Google ends the sign-in after 7 days. Just sign in again, or use a project of the type "Personal" or "In production".', url: 'https://support.google.com/cloud/answer/15549945' };
}
export function state() {
  const a = auth.account(); const c = cfg.choices();
  const services = cfg.SERVICES.map((s) => {
    const on = c.levels[s.id] !== 'off'; const granted = auth.granted(s.id, a);
    return { id: s.id, name: s.name, on, level: c.levels[s.id], needsSignin: on && a.state === 'ready' && !granted, ready: on && a.state === 'ready' && granted,
      levels: s.levels.map(({ id, label, allows, cannot, kind }) => ({ id, label, allows, cannot, kind })), enableUrl: s.api ? `https://console.cloud.google.com/apis/library/${s.api}` : null };
  });
  return {
    state: a.state, email: a.email, signedInAt: a.signedInAt, endedAt: a.endedAt, signinJob: auth.signingIn(), key: auth.keyInfo(), services, onCount: services.filter((s) => s.on).length,
    needsSignin: a.state !== 'ready' || services.some((s) => s.needsSignin), driveFolder: c.driveFolder && { id: c.driveFolder.id, name: c.driveFolder.name },
    message: a.state === 'ended' ? 'Your Google sign-in ended. Sign in again.' : null, hint: hint(a),
    usedBy: { agents: agents.listAgents().filter((x) => x.apps.includes('google')).map((x) => x.name) },
  };
}
/** One free read per service that is on. */
export async function test() {
  const checks = { gmail: () => gmail.profile(), drive: () => drive.about(), calendar: () => calendar.events({ max: 1 }) };
  const out = [];
  for (const s of cfg.SERVICES) {
    if (!cfg.allows(s.id, s.levels[0].id)) continue;
    try {
      auth.need(s.id, s.levels[0].id);
      if (checks[s.id]) await checks[s.id](); else if (s.id === 'sheets') await auth.accessToken();
      out.push({ id: s.id, name: s.name, ok: true, message: s.id === 'sheets' ? 'Signed in. It is checked fully when a sheet is read.' : s.id === 'youtube' ? 'Works on this computer only.' : 'Works.' });
    } catch (e) { out.push({ id: s.id, name: s.name, ok: false, message: e.status ? e.message : 'The check could not finish.', code: e.extra?.code || null }); }
  }
  return { ok: out.length > 0 && out.every((x) => x.ok), services: out };
}
/** The shape apps.js uses for every app. */
export function appStatus() {
  const a = auth.account(); const on = a.state === 'ready';
  return { id: 'google', connected: on, method: on ? 'oauth' : null, hasApiKey: false, viaClaude: false, connectedAt: a.signedInAt, expiresAt: null, refreshable: on, tools: on ? toolsFor().length : null, lastError: a.state === 'ended' ? 'Your Google sign-in ended. Sign in again.' : null };
}
export const connect = async () => { const r = await auth.signin(); return { authorizeUrl: r.url, jobId: r.jobId }; };
export { CATALOG_ENTRY } from './tools.js';
export { signout } from './auth.js';
