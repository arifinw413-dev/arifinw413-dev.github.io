import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f: string) => readFileSync(new URL(`../supabase/migrations/${f}`, import.meta.url), 'utf8');
const strip = (s: string) => s.replace(/--[^\n]*/g, '');
const tables = [...strip(read('0001_init.sql')).matchAll(/create table (\w+) \(/g)].map((m) => m[1]);
const grants = strip(read('0004_grants.sql'));
const full = grants.match(/grant select, insert, update, delete on table([\s\S]*?)to authenticated;/)![1]
  .split(',').map((x) => x.trim().replace(/^public\./, '')).filter(Boolean);
const readOnly = [...grants.matchAll(/grant select on table public\.(\w+) to authenticated;/g)].map((m) => m[1]);

test('0004: setiap tabel aplikasi diberi izin, kecuali dua yang sengaja dibatasi', () => {
  assert.equal(tables.length, 30);
  assert.deepEqual([...full, ...readOnly, 'app_admins'].sort(), [...tables].sort());
});

test('0004: hak minimum - app_admins tanpa izin, audit_log hanya baca, anon tidak diberi apa pun', () => {
  assert.ok(!full.includes('app_admins') && !readOnly.includes('app_admins'));
  assert.deepEqual(readOnly, ['audit_log']);
  assert.ok(!full.includes('audit_log'));
  assert.ok(!/to[^;]*\banon\b/.test(grants.replace(/revoke[^;]*;/g, '')), 'tidak boleh ada GRANT ke anon');
  assert.ok(!/grant all/i.test(grants));
});

test('0004: fungsi yang dipanggil aplikasi dapat dieksekusi pengguna login saja', () => {
  assert.match(grants, /grant execute on function public\.is_admin\(\) to authenticated;/);
  assert.match(grants, /grant execute on function public\.confirm_ocr_upload\(uuid\) to authenticated;/);
  assert.match(grants, /revoke execute on function public\.confirm_ocr_upload\(uuid\) from public, anon;/);
  assert.match(grants, /notify pgrst, 'reload schema';/);
});

test('0004: tabel yang dibuat migrasi lain juga tercakup (bila ada tabel baru, tes ini memaksa GRANT-nya)', () => {
  const all = ['0002_results_manual.sql', '0003_ocr_review.sql'].map((f) => strip(read(f))).join('\n');
  assert.deepEqual([...all.matchAll(/create table (\w+)/g)].map((m) => m[1]), []);
});
