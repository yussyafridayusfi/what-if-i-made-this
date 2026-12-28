import fs from 'node:fs';
import path from 'node:path';
import { fileUrlToPath } from 'node:url';
import { config } from '../src/infrastructure/config.js';
import { createPool } from '../src/infrastructure/db/pool.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations');
const pool = createPool(config.databaseUrl);

try {
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
        await pool.query(fs.readFileSync(path.join(dir, file), 'utf8'));
        console.log(`Applied ${file}`);
    }
} catch (err) {
    console.error('Migration failed: ', err.message);
    process.exitCode = 1;
} finally {
    await pool.end();
}
