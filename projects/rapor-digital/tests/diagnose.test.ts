import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeQueryError, diagnose, type TableCount } from '../src/lib/diagnose.ts';

const ok = (count: number): TableCount => ({ count, error: null });
const all = (o: Partial<Record<string, number>> = {}) => Object.fromEntries(
  ['subjects', 'academic_years', 'terms', 'classes', 'class_subjects', 'learning_goals', 'students', 'enrollments'].map((t) => [t, ok(o[t] ?? 1)]));

test('describeQueryError: kode umum menjadi petunjuk yang bisa ditindaklanjuti', () => {
  assert.match(describeQueryError({ code: 'PGRST205', message: "Could not find the table 'public.classes' in the schema cache" }), /reload schema/);
  assert.match(describeQueryError({ code: '42P01', message: 'relation "classes" does not exist' }), /Migrasi SQL belum/);
  assert.match(describeQueryError({ code: '42501', message: 'permission denied for table classes' }), /0004_grants\.sql/);
  assert.match(describeQueryError({ code: '42501', message: 'new row violates row-level security policy for table "students"' }), /app_admins/);
  assert.match(describeQueryError({ code: 'PGRST200', message: 'Could not find a relationship between x and y' }), /Relasi/);
  assert.match(describeQueryError({ message: 'TypeError: fetch failed' }), /NEXT_PUBLIC_SUPABASE_URL/);
  assert.equal(describeQueryError({ code: 'XX', message: 'aneh' }), 'XX: aneh');
  assert.equal(describeQueryError(null), '');
  assert.match(describeQueryError({ code: '', message: '' }), /tanpa keterangan/);
});

test('diagnose: bukan admin = semua tampak kosong padahal data ada', () => {
  const f = diagnose({ isAdmin: false, counts: all({ classes: 0, academic_years: 0 }) });
  assert.equal(f[0].level, 'masalah');
  assert.match(f[0].text, /BELUM terdaftar sebagai admin/);
});

test('diagnose: seed tidak terlihat -> sebut kemungkinan proyek berbeda', () => {
  const f = diagnose({ isAdmin: true, counts: all({ academic_years: 0, classes: 0, terms: 0, class_subjects: 0, learning_goals: 0 }) });
  assert.ok(f.some((x) => /proyek Supabase yang BERBEDA/.test(x.text)));
});

test('diagnose: kueri yang gagal tidak dicampur dengan hitungan', () => {
  const counts = { ...all(), classes: { count: null, error: 'Tabel tidak ditemukan' } };
  const f = diagnose({ isAdmin: true, counts });
  assert.equal(f.length, 1);
  assert.match(f[0].text, /Tabel classes/);
});

test('diagnose: kasus sebagian dan kasus siap', () => {
  assert.ok(diagnose({ isAdmin: true, counts: all({ classes: 0 }) }).some((x) => /belum ada kelas/.test(x.text)));
  assert.ok(diagnose({ isAdmin: true, counts: all({ learning_goals: 0 }) }).some((x) => /belum ada TP/.test(x.text)));
  assert.ok(diagnose({ isAdmin: true, counts: all({ subjects: 0 }) }).some((x) => /mata pelajaran kosong/.test(x.text)));
  assert.deepEqual(diagnose({ isAdmin: true, counts: all() }), [{ level: 'ok', text: 'Data siap untuk input nilai.' }]);
  assert.ok(diagnose({ isAdmin: true, counts: all({ students: 0 }) }).every((x) => x.level !== 'masalah'));
});

test('diagnose: semua tabel gagal dengan galat sama = satu temuan, menunjuk 0004_grants.sql', () => {
  const err = describeQueryError({ code: '42501', message: 'permission denied for table subjects' });
  const counts = Object.fromEntries(['subjects', 'academic_years', 'terms', 'classes'].map((t) => [t, { count: null, error: err }]));
  const f = diagnose({ isAdmin: true, counts });
  assert.equal(f.length, 1);
  assert.match(f[0].text, /^Semua tabel gagal dibaca/);
  assert.match(f[0].text, /0004_grants\.sql/);
  const mixed = diagnose({ isAdmin: true, counts: { subjects: { count: 1, error: null }, classes: { count: null, error: 'x' }, terms: { count: null, error: 'x' } } });
  assert.match(mixed[0].text, /^Tabel classes, terms: x/);
});
