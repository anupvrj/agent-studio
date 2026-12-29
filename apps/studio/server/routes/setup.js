// The first start: what is on this computer, installing what is missing (lib/install.js), and what is done.
import * as install from '../lib/install.js';
import * as connections from '../lib/connections.js';
import * as settings from '../lib/settings.js';
import * as apps from '../lib/apps.js';

const look = async () => ({ tools: await install.tools(), job: install.state(), memoryGb: settings.memoryGb(), concurrency: settings.get().concurrency });
/** Open to the Studio's own page while there is no account yet (api.js). After that, only to a browser that is signed in. */
export const EARLY = {
  'GET /api/install': look,
  'GET /api/install/job': () => ({ job: install.state() }),
  'POST /api/install': async ({ body }) => ({ job: await install.start(body.ids) }),
  'POST /api/install/stop': () => ({ job: install.stop() }),
};

export default function (route) {
  for (const [k, fn] of Object.entries(EARLY)) route(...k.split(' '), fn);
  route('GET', '/api/setup', async () => {
    const [l, list] = await Promise.all([look(), connections.list()]); const s = settings.get(); const ready = list.filter((c) => c.status === 'ready').map((c) => c.id); const has = (id) => l.tools.find((t) => t.id === id).installed;
    return { ...l, suggestedAgents: settings.suggestedAgents(), ready,
      // OpenRouter needs no program, so one key is enough to go on.
      done: { computer: has('ffmpeg') && has('python') && (has('claude') || has('codex') || ready.length > 0), ai: ready.length > 0, apps: apps.list().some((a) => a.connected), permissions: s.permissionsChosen, all: s.setupDone } };
  });
  /** The person pressed "Open my studio". */
  route('POST', '/api/setup/done', () => { settings.set({ setupDone: true }); return { ok: true }; });
}
