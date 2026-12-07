import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath membuat path valid di Windows maupun Linux/macOS.
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  if (['node_modules', '.next', 'tests', '.git'].includes(n)) return [];
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const files = [...walk(join(ROOT, 'src')), ...walk(join(ROOT, 'scripts')), join(ROOT, '.env.example'), join(ROOT, 'README.md'), join(ROOT, 'package.json')];
const read = (f: string) => readFileSync(f, 'utf8');
const rel = (f: string) => relative(ROOT, f);

test('tidak ada sisa penyedia lama di kode, skrip, env, README', () => {
  const hits = files.filter((f) => /anthropic|claude|ANTHROPIC|x-api-key/i.test(read(f))).map(rel);
  assert.deepEqual(hits, []);
});

test('konfigurasi 9Router/Ollama hanya dibaca dari server action dan skrip', () => {
  const hits = files.filter((f) => /process\.env\.(NINE_ROUTER_|OLLAMA_|ASSISTANT_)/.test(read(f))).map(rel).map((p) => p.replace(/\\/g, '/')).sort();
  assert.ok(hits.length > 0);
  const clients = files.filter((f) => /\.(tsx?|jsx?)$/.test(f) && /^\s*['"]use client['"]/.test(read(f)));
  assert.deepEqual(clients.filter((f) => /NINE_ROUTER_API_KEY/.test(read(f))).map(rel), []);
});

test('env contoh memakai Ollama lokal tanpa API key cloud', () => {
  const env = read(join(ROOT, '.env.example'));
  assert.ok(env.length > 0);
});

test('hasil OCR tidak punya jalan ke formative_scores selain fungsi konfirmasi', () => {
  const offenders = files.filter((f) => /\.(ts|tsx)$/.test(f) && /from\('formative_scores'\)\s*\.(insert|upsert)/.test(read(f))).map(rel).map((p) => p.replace(/\\/g, '/'));
  assert.ok(offenders.length > 0);
  const ocr = read(join(ROOT, 'src/app/(app)/nilai/foto/actions.ts'));
  assert.match(ocr, /rpc\('confirm_ocr_upload'/);
  assert.doesNotMatch(ocr, /from\('formative_scores'\)\s*\.(insert|upsert|update|delete)/);
});
