#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const requirements = resolve(root, 'python-cli', 'requirements.txt');
const candidates = process.env.PYTHON_BIN
  ? [process.env.PYTHON_BIN]
  : process.platform === 'win32'
    ? ['python']
    : ['python3', 'python'];

let selected = null;
for (const candidate of candidates) {
  const probe = spawnSync(candidate, ['--version'], { encoding: 'utf8' });
  if (!probe.error && probe.status === 0) {
    selected = candidate;
    break;
  }
}

if (!selected) {
  console.error('Python was not found. Install Python 3.9+ or set PYTHON_BIN.');
  process.exit(1);
}

console.log(`Installing Python dependencies with ${selected}...`);
const result = spawnSync(selected, ['-m', 'pip', 'install', '-r', requirements], {
  cwd: root,
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
