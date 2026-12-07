// Node-version-independent test runner: finds *.test.js under the given folders and runs them
// with the built-in test runner (works on Node 18+, unlike glob arguments that need Node 21+).
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const walk = (d) =>
  readdirSync(d).flatMap((n) => {
    if (n === 'node_modules') return [];
    const p = join(d, n);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.test.js') ? [p] : [];
  });

const roots = process.argv.slice(2);
const files = roots.flatMap((r) => { try { return walk(r); } catch { return []; } });
if (!files.length) { console.error('No test files found in:', roots.join(', ')); process.exit(1); }
const r = spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', '--test', ...files], { stdio: 'inherit' });
process.exit(r.status ?? 1);
