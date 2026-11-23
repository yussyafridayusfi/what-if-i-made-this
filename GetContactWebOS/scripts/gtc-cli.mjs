#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cliDir = resolve(root, 'python-cli');
const python = process.env.PYTHON_BIN || (process.platform === 'win32' ? 'python' : 'python3');
const configDir = process.env.GTC_CONFIG_DIR || resolve(root, 'server', 'data', 'gtc');

const child = spawn(python, ['gtc.py', ...process.argv.slice(2)], {
  cwd: cliDir,
  env: {
    ...process.env,
    GTC_CONFIG_DIR: configDir,
    GTC_RESULTS_DIR: process.env.GTC_RESULTS_DIR || resolve(root, 'server', 'data', 'ignored-results'),
    PYTHONUNBUFFERED: '1',
  },
  shell: false,
  stdio: 'inherit',
});

child.on('error', (error) => {
  console.error(`Unable to start Python: ${error.message}`);
  process.exit(1);
});
child.on('exit', (code) => process.exit(code ?? 1));
