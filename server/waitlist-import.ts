import type { Db } from './db';
import { parseCsv } from './csv';
import { isEmail, normalisePhone } from './http';

/**
 * Imports a Netlify Forms CSV export of the `founding-waitlist` form.
 * Matching headers (case-insensitive): name, email, whatsapp|phone, created_at|date|submitted|sent, consent, id.
 * Each sister keeps her ORIGINAL sign-up date; if she signed up twice, the earliest one counts.
 * Never overwrites existing rows; duplicates (same email, any case) are counted and skipped.
 */
export async function importWaitlistCsv(db: Db, csv: string, opts: { dryRun?: boolean } = {}) {
  const rows = parseCsv(csv);
  if (rows.length < 2) return { inserted: 0, duplicates: 0, invalid: 0, total: 0, problems: ['The file has no data rows.'] };
  const header = rows[0].map(h => h.trim().toLowerCase());
  const col = (...names: string[]) => header.findIndex(h => names.some(n => h === n || h.replace(/[^a-z]/g, '') === n));
  const iName = col('name', 'fullname'), iEmail = col('email', 'emailaddress'), iPhone = col('whatsapp', 'phone', 'whatsappnumber');
  const iDate = col('created_at', 'createdat', 'date', 'submitted', 'submittedat', 'sent'), iId = col('id'), iConsent = col('consent');
  if (iEmail === -1) return { inserted: 0, duplicates: 0, invalid: 0, total: rows.length - 1, problems: ['No "email" column found.'] };

  const seen = new Set<string>();
  let inserted = 0, duplicates = 0, invalid = 0; const problems: string[] = [];
  const dateOf = (r: string[]) => { const t = iDate >= 0 ? Date.parse(r[iDate] || '') : NaN; return isNaN(t) ? Infinity : t; };
  // Oldest first, so a repeat sign-up never replaces someone's original join date.
  const data = rows.slice(1).map((r, i) => ({ r, line: i + 2 })).sort((a, b) => dateOf(a.r) - dateOf(b.r));
  for (const { r, line } of data) {
    const email = (r[iEmail] || '').trim().toLowerCase();
    if (!isEmail(email)) { invalid++; problems.push(`Row ${line}: invalid email`); continue; }
    if (seen.has(email)) { duplicates++; continue; }
    seen.add(email);
    const name = (iName >= 0 ? r[iName] : '').trim().slice(0, 100) || email.split('@')[0];
    const phoneRaw = iPhone >= 0 ? (r[iPhone] || '').trim() : '';
    const whatsapp = normalisePhone(phoneRaw) || phoneRaw.replace(/^'+/, '').slice(0, 30);
    const consent = iConsent >= 0 ? /^(yes|true|on|1)$/i.test((r[iConsent] || '').trim()) : true;
    const joined = iDate >= 0 && r[iDate] && !isNaN(Date.parse(r[iDate])) ? new Date(r[iDate]).toISOString() : null;
    if (opts.dryRun) {
      const { rows: ex } = await db.query('SELECT 1 FROM waitlist WHERE email=$1', [email]);
      ex.length ? duplicates++ : inserted++;
      continue;
    }
    const { rows: ins } = await db.query(
      `INSERT INTO waitlist(email, name, whatsapp, consent, source, external_id, joined_at, imported_at)
       VALUES ($1,$2,$3,$6,'netlify_forms_import',$4, COALESCE($5::timestamptz, now()), now())
       ON CONFLICT (email) DO NOTHING RETURNING id`, [email, name, whatsapp, iId >= 0 ? r[iId] : null, joined, consent]);
    ins.length ? inserted++ : duplicates++;
  }
  return { inserted, duplicates, invalid, total: rows.length - 1, problems: problems.slice(0, 20), dryRun: !!opts.dryRun };
}
