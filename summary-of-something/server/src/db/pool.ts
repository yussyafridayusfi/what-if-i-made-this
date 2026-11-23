import pg from 'pg';
import { config } from '../config.js';

// Return DATE/TIMESTAMP columns as ISO strings handled by our mappers.
export const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 10 });

pool.on('error', (err) => {
  console.error('[db] idle client error:', err.message);
});

export type Queryable = Pick<pg.Pool, 'query'> | pg.PoolClient;

/** Run `fn` inside a transaction, committing on success and rolling back on error. */
export async function withTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}
