// Google routes. See lib/google for the work. Pages of other sites never reach these: the address and the origin are checked.
import { HttpError } from '../lib/util.js';
import * as google from '../lib/google/index.js';
import * as auth from '../lib/google/auth.js';
import * as cfg from '../lib/google/config.js';
import * as gmail from '../lib/google/gmail.js';
import * as drive from '../lib/google/drive.js';

const HERE = /^(localhost|127\.0\.0\.1)(:\d+)?$/;
export default function (route) {
  // The host check stops a website that points its own name at this computer from reading email through the Studio.
  const add = (method, path, fn) => route(method, path, async (c) => {
    if (!HERE.test(c.req.headers.host || '')) throw new HttpError(403, 'Forbidden host');
    return fn({ ...c, body: c.body || {} });
  });
  add('GET', '/api/google', () => google.state());
  add('POST', '/api/google/key', async ({ body }) => { await auth.saveKey(body.content ?? body); return google.state(); });
  add('DELETE', '/api/google/key', async () => { const r = await auth.deleteKey(); return { ...google.state(), ...r }; });
  add('POST', '/api/google/signin', () => auth.signin());
  add('GET', '/api/google/signin/:jobId', ({ params }) => auth.job(params.jobId));
  add('PUT', '/api/google/services', ({ body }) => {
    if (body.services) cfg.setLevels(body.services);
    if (body.driveFolder !== undefined) cfg.setDriveFolder(body.driveFolder && { id: body.driveFolder.id, name: body.driveFolder.name });
    return google.state();
  });
  add('POST', '/api/google/test', () => google.test());
  add('POST', '/api/google/signout', async () => { const r = await auth.signout(); return { ...google.state(), ...r }; });

  add('GET', '/api/google/gmail/labels', async () => ({ labels: await gmail.labels() }));
  add('GET', '/api/google/gmail/messages', async ({ q }) => ({ messages: await gmail.search({ q: q.q, label: q.label }) }));
  add('GET', '/api/google/gmail/messages/:id', ({ params }) => gmail.message(params.id));
  add('GET', '/api/google/gmail/drafts/:id', ({ params }) => gmail.draft(params.id));
  add('GET', '/api/google/drive/files', async ({ q }) => ({ files: await drive.files({ q: q.q, folderId: q.folder, foldersOnly: q.folders === '1' }) }));
  add('GET', '/api/google/drive/files/:id', ({ params }) => drive.file(params.id));

  // The only way an email leaves: the user presses Send on a page of this Studio. Agents have no tool for it.
  add('POST', '/api/google/gmail/drafts/:id/send', ({ params, body, req }) => {
    if (req.headers.origin !== `http://${req.headers.host}`) throw new HttpError(403, 'An email can only be sent from the Studio itself.');
    return gmail.sendDraft(params.id, body.confirm);
  });
}
