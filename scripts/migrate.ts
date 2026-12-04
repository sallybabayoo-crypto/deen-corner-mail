/**
 * Create or update the database tables.
 *
 *   netlify dev:exec npm run db:migrate      (uses DATABASE_URL from Netlify — recommended)
 *   npm run db:migrate -- --local            (local preview database in ./.data)
 *
 * Safe to run more than once: each migration file runs only once and is recorded
 * in schema_migrations. It never deletes data.
 */
import { getDb, migrate } from '../server/db.ts';

const local = process.argv.includes('--local');
if (!process.env.DATABASE_URL && !local) {
  console.error('DATABASE_URL is not set. Run through "netlify dev:exec npm run db:migrate", or pass --local for the preview database.');
  process.exit(1);
}

const db = await getDb();
const before = (await db.query<{ version: string }>('SELECT version FROM schema_migrations ORDER BY version').catch(() => ({ rows: [] as { version: string }[] }))).rows.map(r => r.version);
await migrate(db);
const after = (await db.query<{ version: string }>('SELECT version FROM schema_migrations ORDER BY version')).rows.map(r => r.version);
const applied = after.filter(v => !before.includes(v));
console.log(applied.length ? `Applied: ${applied.join(', ')}` : local ? 'Local preview database is ready (it migrates itself when opened).' : 'Database already up to date.');
console.log(`Migrations recorded: ${after.join(', ')}`);
process.exit(0);
