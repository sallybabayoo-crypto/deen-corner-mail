/**
 * Import the existing Founding Sisters waitlist from a Netlify Forms CSV export.
 * (You can also do this from the admin dashboard → Waitlist → Import.)
 *
 *   netlify dev:exec npm run waitlist:import -- path/to/export.csv            (check only — saves nothing)
 *   netlify dev:exec npm run waitlist:import -- path/to/export.csv --commit   (actually import)
 *
 * Never overwrites or duplicates anyone already on the list (matched by email).
 */
import { readFileSync } from 'node:fs';
import { getDb } from '../server/db.ts';
import { importWaitlistCsv } from '../server/waitlist-import.ts';

const file = process.argv.slice(2).find(a => !a.startsWith('--'));
const commit = process.argv.includes('--commit');
if (!file) { console.error('Usage: npm run waitlist:import -- <file.csv> [--commit]'); process.exit(1); }
if (!process.env.DATABASE_URL && !process.argv.includes('--local')) {
  console.error('DATABASE_URL is not set. Run through "netlify dev:exec …", or pass --local for the preview database.');
  process.exit(1);
}

const db = await getDb();
const r = await importWaitlistCsv(db, readFileSync(file, 'utf8'), { dryRun: !commit });
console.log(`${commit ? 'IMPORTED' : 'CHECK ONLY (nothing saved)'} — ${r.total} rows: ${r.inserted} new, ${r.duplicates} already on the list, ${r.invalid} invalid.`);
for (const p of r.problems ?? []) console.log('  · ' + p);
if (!commit) console.log('Add --commit to import for real.');
process.exit(0);
