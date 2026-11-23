import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ZodError } from 'zod';
import { config } from './config.js';
import { pool } from './db/pool.js';
import { migrate } from './db/migrate.js';
import { api } from './routes/api.js';
import { startWorker, stopWorker } from './worker/analysisWorker.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

app.use('/api', api);

// In production (`npm run build && npm start`) the API also serves the built client.
if (fs.existsSync(config.clientDistDir)) {
  app.use(express.static(config.clientDistDir));
  app.get('*', (_req, res) => res.sendFile(path.join(config.clientDistDir, 'index.html')));
}

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    res.status(400).json({ error: err.issues[0]?.message ?? 'Invalid request', details: err.issues });
    return;
  }
  const status = (err as { status?: number }).status ?? 500;
  const message = err instanceof Error ? err.message : 'Unexpected error';
  if (status >= 500) console.error('[api]', err);
  res.status(status).json({ error: status >= 500 ? 'Internal server error' : message });
});

async function main() {
  try {
    const applied = await migrate();
    if (applied.length) console.log(`[db] applied migrations: ${applied.join(', ')}`);
  } catch (err) {
    console.error(
      `[db] Could not connect to PostgreSQL or run migrations: ${(err as Error).message}\n` +
        '     Check DATABASE_URL in summary-of-something/.env and run `npm run db:setup`.',
    );
    process.exit(1);
  }

  await startWorker();
  const server = app.listen(config.port, () => {
    console.log(`[api] Insightly API listening on http://localhost:${config.port} (data mode: ${config.dataMode})`);
  });

  const shutdown = () => {
    stopWorker();
    server.close(() => void pool.end().finally(() => process.exit(0)));
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

void main();
