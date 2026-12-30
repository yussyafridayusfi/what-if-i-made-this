import { config } from './infrastructure/config.js';
import { createPool } from './infrastructure/db/pool.js';
import { makePgTodoRepository } from './infrastructure/repositories/pg-todo-repository.js';
import { makeTodoUseCases } from './application/use-cases/index.js';
import { createApp } from './interfaces/http/app.js';

const pool = createPool(config.databaseUrl);
const todoRepository = makePgTodoRepository(pool);
const useCases = makeTodoUseCases({ todoRepository });

const app = createApp({
    useCases,
    corsOrigin: config.corsOrigin,
    checkDatabase: () => pool.query('SELECT 1'),
});

const server = app.listen(config.port, () => {
    console.log(`APP is running on http://localhost:${config.port}`);
});

async function shutdown() {
    server.close();
    await pool.end();
    process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);