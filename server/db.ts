import { mkdirSync } from 'node:fs';
import { MIGRATIONS } from './migrations';
import { env } from './env';

/** Minimal query interface shared by node-postgres (production) and PGlite (local preview/tests). */
export interface Db {
  query<T = any>(text: string, params?: unknown[]): Promise<{ rows: T[] }>;
  tx<R>(fn: (q: Db) => Promise<R>): Promise<R>;
  /** Run a multi-statement SQL script (migrations). */
  exec(sql: string): Promise<unknown>;
}

let dbPromise: Promise<Db> | null = null;

export function getDb(): Promise<Db> {
  if (!dbPromise) dbPromise = createDb().catch(e => { dbPromise = null; throw e; });
  return dbPromise;
}

/** Tests inject their own (fresh) database. */
export function setDb(db: Db | null) { dbPromise = db ? Promise.resolve(db) : null; }

async function createDb(): Promise<Db> {
  if (env.databaseUrl) {
    const pg = (await import('pg')).default;
    const pool = new pg.Pool({
      connectionString: env.databaseUrl,
      max: 3,
      ssl: env.databaseUrl.includes('localhost') ? undefined : { rejectUnauthorized: false },
    });
    const wrap = (c: { query: any }): Db => ({
      query: (text, params) => c.query(text, params as any[]) as any,
      tx: async () => { throw new Error('nested transactions are not supported'); },
      exec: (sql) => c.query(sql),
    });
    const db: Db = {
      query: (text, params) => pool.query(text, params as any[]) as any,
      exec: (sql) => pool.query(sql),
      async tx(fn) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const r = await fn(wrap(client));
          await client.query('COMMIT');
          return r;
        } catch (e) {
          await client.query('ROLLBACK').catch(() => {});
          throw e;
        } finally { client.release(); }
      },
    };
    // Bring the database up to date on first use (each migration runs once, never deletes data).
    await migrate(db, undefined, true);
    return db;
  }
  if (process.env.NETLIFY || env.isProductionContext) {
    throw new Error('DATABASE_URL is not configured');
  }
  // Local preview: a real Postgres engine (PGlite) persisted to ./.data
  return createPgliteDb(process.env.PGLITE_DIR ?? './.data/pglite');
}

export async function createPgliteDb(dir?: string): Promise<Db> {
  const modName = '@electric-sql/pglite';
  const { PGlite } = await import(/* @vite-ignore */ modName);
  if (dir) mkdirSync(dir, { recursive: true });
  const lite = dir ? new PGlite(dir) : new PGlite();
  await lite.waitReady;
  // PGlite runs a single connection, so serialise transactions to keep them isolated.
  let chain: Promise<unknown> = Promise.resolve();
  const db: Db = {
    query: (text, params) => lite.query(text, params) as any,
    exec: (sql) => lite.exec(sql),
    tx(fn) {
      const run = chain.then(() => lite.transaction((t: any) => fn({
        query: (text, params) => t.query(text, params),
        exec: (sql) => t.exec(sql),
        tx: async () => { throw new Error('nested transactions are not supported'); },
      })));
      chain = run.catch(() => {});
      return run as any;
    },
  };
  await migrate(db);
  return db;
}

export async function migrate(db: Db, migrations: [string, string][] = MIGRATIONS, lock = false) {
  await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
  const done = new Set((await db.query<{ version: string }>('SELECT version FROM schema_migrations')).rows.map(r => r.version));
  const applied: string[] = [];
  for (const [f, sql] of migrations) {
    if (done.has(f)) continue;
    const ran = await db.tx(async q => {
      // Several server functions may start at once: only one runs a migration.
      if (lock) await q.query('SELECT pg_advisory_xact_lock(724001)');
      if ((await q.query('SELECT 1 FROM schema_migrations WHERE version=$1', [f])).rows.length) return false;
      // PGlite & pg both accept multi-statement strings without params
      await q.exec(sql);
      await q.query('INSERT INTO schema_migrations(version) VALUES ($1)', [f]);
      return true;
    });
    if (ran) applied.push(f);
  }
  return applied;
}
