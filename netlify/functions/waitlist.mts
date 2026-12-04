import type { Config } from '@netlify/functions';
import { getDb } from '../../server/db';
import { handler, HttpError, isEmail, json, normalisePhone, rateLimit, readJson, str } from '../../server/http';
import { getSettings } from '../../server/settings';
import { sendEmail, templates } from '../../server/email';

// Founding Sisters waitlist. One registration per email; a repeat signup is acknowledged without creating a duplicate.
export default handler(async (req) => {
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
  const db = await getDb();
  const body = await readJson(req, 3000);
  if (str(body.company, 50)) return json(200, { ok: true, status: 'joined' }); // honeypot: bots fill hidden fields
  await rateLimit(req, 'waitlist', 8, 3600);

  const s = await getSettings(db);
  if (!s.waitlist_open) throw new HttpError(403, 'The waitlist is closed at the moment.', 'waitlist_closed');

  const name = str(body.name, 100), email = str(body.email, 150).toLowerCase(), whatsapp = normalisePhone(str(body.whatsapp, 30));
  const fields: Record<string, string> = {};
  if (name.length < 2 || name.length > 100) fields.name = 'Please tell us your name.';
  if (!isEmail(email)) fields.email = 'Please enter a valid email address.';
  if (!whatsapp) fields.whatsapp = 'Please enter a valid WhatsApp number (e.g. 0803 123 4567).';
  if (body.consent !== true) fields.consent = 'Please agree to be contacted about Deen Corner Mail.';
  if (Object.keys(fields).length) throw Object.assign(new HttpError(400, 'Please check the highlighted fields.', 'validation'), { fields });

  const { rows } = await db.query<any>(
    `INSERT INTO waitlist(email, name, whatsapp, consent, source) VALUES ($1,$2,$3,true,'website')
     ON CONFLICT (email) DO NOTHING RETURNING id`, [email, name, whatsapp]);
  if (!rows.length) return json(200, { ok: true, status: 'already_joined' });

  await sendEmail(db, email, 'waitlist_confirmation', templates.waitlist_confirmation({ name: name.split(' ')[0], contact: s.support_contact }), `waitlist:${email}`);
  return json(201, { ok: true, status: 'joined' });
});

export const config: Config = { path: '/api/waitlist' };
