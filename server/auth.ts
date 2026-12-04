import type { Db } from './db';
import { env } from './env';
import { cookieHeader, getCookie, HttpError, isEmail, randomToken, sha256 } from './http';
import { sendEmail, templates } from './email';

// Passwordless email sign-in for both customers and admins.
//  • A single-use link token (20 min) is emailed; only its SHA-256 hash is stored.
//  • Redeeming it creates a session; the session token lives in an HttpOnly, SameSite=Lax cookie.
//  • Admin access is decided on the server from admin_users (+ ADMIN_EMAILS bootstrap), never by the browser.

const COOKIE = { account: 'dcm_session', admin: 'dcm_admin' } as const;
const SESSION_DAYS = { account: 30, admin: 1 } as const;

export async function ensureBootstrapAdmins(db: Db) {
  for (const email of env.adminEmails) {
    await db.query(`INSERT INTO admin_users(email, role) VALUES ($1,'owner') ON CONFLICT (email) DO NOTHING`, [email]);
  }
}

export async function isAdmin(db: Db, email: string) {
  await ensureBootstrapAdmins(db);
  const { rows } = await db.query<any>('SELECT role FROM admin_users WHERE email=$1 AND active', [email]);
  return rows[0]?.role as 'owner' | 'staff' | undefined;
}

/** Always responds the same way, so the endpoint can't be used to discover who is a customer or admin. */
export async function requestSignInLink(db: Db, rawEmail: string, purpose: 'account' | 'admin') {
  const email = rawEmail.trim().toLowerCase();
  if (!isEmail(email)) throw new HttpError(400, 'Please enter a valid email address.');
  let allowed = true;
  if (purpose === 'admin') allowed = !!(await isAdmin(db, email));
  if (!allowed) return { sent: true };

  const token = randomToken(32);
  await db.query(`INSERT INTO login_tokens(token_hash, email, purpose, expires_at) VALUES ($1,$2,$3, now() + interval '20 minutes')`,
    [sha256(token), email, purpose]);
  const link = `${env.siteUrl}/auth/callback?token=${token}&for=${purpose}`;
  await sendEmail(db, email, 'sign_in', templates.sign_in({ link, purpose }));
  // Local preview only (never on Netlify): hand the link back so sign-in can be tested without an email provider.
  return env.devLoginLinks ? { sent: true, devLink: link } : { sent: true };
}

export async function redeemSignInLink(db: Db, token: string) {
  if (!token || token.length > 100) throw new HttpError(400, 'This sign-in link is not valid.');
  const { rows } = await db.query<any>(
    `UPDATE login_tokens SET used_at=now() WHERE token_hash=$1 AND used_at IS NULL AND expires_at > now() RETURNING email, purpose`,
    [sha256(token)]);
  if (!rows.length) throw new HttpError(400, 'This sign-in link has expired or was already used. Please request a new one.', 'link_expired');
  const { email, purpose } = rows[0] as { email: string; purpose: 'account' | 'admin' };
  if (purpose === 'admin' && !(await isAdmin(db, email))) throw new HttpError(403, 'This account does not have admin access.');
  const session = randomToken(32);
  await db.query(`INSERT INTO sessions(token_hash, email, kind, expires_at) VALUES ($1,$2,$3, now() + ($4 || ' days')::interval)`,
    [sha256(session), email, purpose, String(SESSION_DAYS[purpose])]);
  return { email, purpose, cookie: cookieHeader(COOKIE[purpose], session, SESSION_DAYS[purpose] * 86400) };
}

export async function getSession(db: Db, req: Request, kind: 'account' | 'admin') {
  const token = getCookie(req, COOKIE[kind]);
  if (!token) return null;
  const { rows } = await db.query<any>(
    `UPDATE sessions SET last_seen_at=now() WHERE token_hash=$1 AND kind=$2 AND expires_at > now() RETURNING email`,
    [sha256(token), kind]);
  return rows[0] ? { email: rows[0].email as string } : null;
}

export async function signOut(db: Db, req: Request, kind: 'account' | 'admin') {
  const token = getCookie(req, COOKIE[kind]);
  if (token) await db.query('DELETE FROM sessions WHERE token_hash=$1', [sha256(token)]);
  return cookieHeader(COOKIE[kind], '', 0);
}

export async function requireAdmin(db: Db, req: Request, need: 'owner' | 'staff' = 'staff') {
  const s = await getSession(db, req, 'admin');
  if (!s) throw new HttpError(401, 'Please sign in to the admin area.', 'unauthenticated');
  const role = await isAdmin(db, s.email);
  if (!role) throw new HttpError(403, 'This account does not have admin access.');
  if (need === 'owner' && role !== 'owner') throw new HttpError(403, 'Only the owner can change this.');
  return { email: s.email, role };
}

export async function requireCustomer(db: Db, req: Request) {
  const s = await getSession(db, req, 'account');
  if (!s) throw new HttpError(401, 'Please sign in to view your account.', 'unauthenticated');
  return s;
}
