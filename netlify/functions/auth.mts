import type { Config } from '@netlify/functions';
import { getDb } from '../../server/db';
import { handler, HttpError, json, rateLimit, readJson, str } from '../../server/http';
import { getSession, isAdmin, redeemSignInLink, requestSignInLink, signOut } from '../../server/auth';

export default handler(async (req, url) => {
  const db = await getDb();
  const action = url.pathname.replace(/^\/api\/auth\/?/, '');
  if (action === 'request' && req.method === 'POST') {
    await rateLimit(req, 'auth-request', 6, 900);
    const b = await readJson(req, 1000);
    return json(200, await requestSignInLink(db, str(b.email, 150), b.purpose === 'admin' ? 'admin' : 'account'));
  }
  if (action === 'verify' && req.method === 'POST') {
    await rateLimit(req, 'auth-verify', 20, 900);
    const b = await readJson(req, 1000);
    const r = await redeemSignInLink(db, str(b.token, 100));
    return json(200, { ok: true, purpose: r.purpose }, { 'Set-Cookie': r.cookie });
  }
  if (action === 'me' && req.method === 'GET') {
    const account = await getSession(db, req, 'account');
    const admin = await getSession(db, req, 'admin');
    const role = admin ? await isAdmin(db, admin.email) : undefined;
    return json(200, { account: account ? { email: account.email } : null, admin: admin && role ? { email: admin.email, role } : null });
  }
  if (action === 'signout' && req.method === 'POST') {
    const b = await readJson(req, 200);
    const cookie = await signOut(db, req, b.kind === 'admin' ? 'admin' : 'account');
    return json(200, { ok: true }, { 'Set-Cookie': cookie });
  }
  throw new HttpError(404, 'Not found');
});

export const config: Config = { path: '/api/auth/*' };
