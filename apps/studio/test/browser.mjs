// A connected browser for the tests: they do not type a code, they ask the guard inside this process for the two halves.
import * as guard from '../server/lib/guard.js';
let mine;
export const headers = (url, extra = {}) => { mine ||= guard.letIn('Tests'); const h = { cookie: `studio_browser=${mine.cookie}`, 'x-studio-key': mine.key, origin: new URL(url).origin, ...extra };
  for (const k of Object.keys(h)) if (h[k] === undefined) delete h[k];
  return h; };
