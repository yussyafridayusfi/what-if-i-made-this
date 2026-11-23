// `npm run db:setup`        → create the database if missing and run migrations.
// `npm run db:reset`        → drop all Insightly tables and migrate again.
// `npm run db:seed:sample`  → also add demo conversations built from labeled SAMPLE data.

import pg from 'pg';
import { config } from '../config.js';
import { dropAll, migrate } from './migrate.js';
import { pool } from './pool.js';
import { seedDemoData } from './seed.js';

async function ensureDatabase(): Promise<void> {
  const url = new URL(config.databaseUrl);
  const dbName = decodeURIComponent(url.pathname.replace(/^\//, '')) || 'insightly';
  if (!/^[A-Za-z0-9_-]+$/.test(dbName)) throw new Error(`Unsupported database name: ${dbName}`);

  url.pathname = '/postgres';
  const admin = new pg.Client({ connectionString: url.toString() });
  await admin.connect();
  try {
    const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (!rowCount) {
      await admin.query(`CREATE DATABASE "${dbName}"`);
      console.log(`[setup] created database "${dbName}"`);
    } else {
      console.log(`[setup] database "${dbName}" already exists`);
    }
  } finally {
    await admin.end();
  }
}

async function main() {
  const reset = process.argv.includes('--reset');
  const seedSample = process.argv.includes('--seed-sample');
  await ensureDatabase();

  if (reset) {
    await dropAll();
    console.log('[setup] dropped existing tables');
  }

  const applied = await migrate();
  console.log(applied.length ? `[setup] applied: ${applied.join(', ')}` : '[setup] schema up to date');

  if (seedSample) {
    const n = await seedDemoData();
    console.log(`[setup] seeded ${n} demo analyses (SAMPLE data, labeled as such)`);
  }
  console.log('[setup] done');
}

main()
  .catch((err) => {
    console.error(`[setup] failed: ${(err as Error).message}`);
    console.error('        Check DATABASE_URL in summary-of-something/.env (user, password, host, port).');
    process.exitCode = 1;
  })
  .finally(() => pool.end());
