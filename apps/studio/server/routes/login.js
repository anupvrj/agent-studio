// The owner's account on this computer: Settings, Account. Creating it in a browser that is new here goes through
// /api/guard/confirm, signing in through /api/guard/signin (lib/guard.js), because those have no browser secret yet.
import * as login from '../lib/login.js';
import * as guard from '../lib/guard.js';

export default function loginRoutes(route) {
  route('GET', '/api/login', () => ({ account: login.owner() }));
  // A browser that was connected before there were accounts.
  route('POST', '/api/login', async ({ body }) => ({ account: await login.create(body) }));
  route('PATCH', '/api/login', async ({ req, body }) => {
    const account = await login.change(body);
    if (body.newPassword !== undefined) guard.forgetOthers(req.browser.id);
    return { account };
  });
}
