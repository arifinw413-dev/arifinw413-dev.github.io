import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseScoreInput } from '../src/lib/scores/parse.ts';
import { gradeOf } from '../src/lib/scores/calc.ts';

test('parseScoreInput: nilai sah', () => {
  assert.deepEqual(parseScoreInput('85'), { kind: 'value', value: 85 });
  assert.deepEqual(parseScoreInput(' 85,5 '), { kind: 'value', value: 85.5 });
  assert.deepEqual(parseScoreInput('85.25'), { kind: 'value', value: 85.25 });
  assert.deepEqual(parseScoreInput('0'), { kind: 'value', value: 0 }); // 0 adalah nilai, bukan kosong
  assert.deepEqual(parseScoreInput('100'), { kind: 'value', value: 100 });
  assert.deepEqual(parseScoreInput(90), { kind: 'value', value: 90 });
});

test('parseScoreInput: kosong berarti hapus nilai', () => {
  for (const e of ['', '   ', null, undefined]) assert.deepEqual(parseScoreInput(e), { kind: 'empty' });
});

test('parseScoreInput: isian salah ditolak dengan pesan', () => {
  for (const bad of ['101', '100,01', '8?', 'abc', '-5', '85,555', '1e2', '8 5', '85,', ',5', '١٢']) {
    assert.equal(parseScoreInput(bad).kind, 'error', `harus ditolak: ${bad}`);
  }
});

test('gradeOf: belum ada nilai', () => {
  assert.deepEqual(gradeOf([]), { count: 0, mean: null, final: null });
});

test('gradeOf: pembulatan setengah ke atas (K5)', () => {
  assert.equal(gradeOf([85, 80]).final, 83); // 82,5 -> 83
  assert.equal(gradeOf([75, 80]).final, 78); // 77,5 -> 78
  assert.equal(gradeOf([74, 75]).final, 75); // 74,5 -> 75
  assert.equal(gradeOf([82, 83]).final, 83);
  assert.equal(gradeOf([82, 82, 83]).final, 82); // 82,33 -> 82
  assert.equal(gradeOf([82, 83, 83]).final, 83); // 82,67 -> 83
  assert.equal(gradeOf([0]).final, 0);
  assert.equal(gradeOf([0, 1]).final, 1); // 0,5 -> 1
  assert.equal(gradeOf([100, 100, 100]).final, 100);
});

test('gradeOf: nilai desimal tidak kena galat pecahan biner', () => {
  // 0,1 + 0,2 + ... : dengan float, rata-rata bisa meleset dari .5 tepat
  assert.equal(gradeOf([82.4, 82.6]).final, 83); // tepat 82,5
  assert.equal(gradeOf([70.1, 70.2, 70.3, 70.4]).final, 70); // 70,25
  assert.equal(gradeOf([99.99, 99.99]).final, 100);
  assert.equal(gradeOf([89.5]).final, 90);
  assert.equal(gradeOf([89.49]).final, 89);
});

test('gradeOf: cocok dengan hasil hitung Excel asli (29 kasus nyata, 8 mapel)', () => {
  const fx = JSON.parse(readFileSync(new URL('./fixtures/nilai_formatif_excel.json', import.meta.url), 'utf8'));
  assert.equal(fx.cases.length, 29);
  for (const c of fx.cases) {
    const g = gradeOf(c.scores);
    const label = `${c.sheet} baris ${c.row}`;
    assert.ok(Math.abs(g.mean! - c.excelAverage) < 1e-9, `${label}: rata-rata ${g.mean} != Excel ${c.excelAverage}`);
    // Excel menampilkan format "0" (bulat, setengah menjauhi nol); nilai kita harus sama dengan tampilan itu
    assert.equal(g.final, Math.floor(c.excelAverage + 0.5), `${label}: nilai akhir`);
  }
});

test('gradeOf: Excel memuat kasus .5 sungguhan yang diuji', () => {
  const fx = JSON.parse(readFileSync(new URL('./fixtures/nilai_formatif_excel.json', import.meta.url), 'utf8'));
  const halves = fx.cases.filter((c: { excelAverage: number }) => Math.abs((c.excelAverage % 1) - 0.5) < 1e-9);
  assert.ok(halves.length >= 5, `kasus .5 di data nyata: ${halves.length}`);
});

import { isUuid } from '../src/lib/scores/parse.ts';
import { indexScores, pickOrFirst, fetchAllPages } from '../src/lib/scores/grid.ts';

test('isUuid', () => {
  assert.equal(isUuid('3f2b8c1e-5a4d-4e8f-9b7a-1c2d3e4f5a6b'), true);
  assert.equal(isUuid('1; drop table'), false);
  assert.equal(isUuid(undefined), false);
});

test('indexScores: angka/teks numeric, nilai rusak dilewati', () => {
  const idx = indexScores([
    { enrollment_id: 'e1', learning_goal_id: 'g1', nilai: 85 },
    { enrollment_id: 'e1', learning_goal_id: 'g2', nilai: '77.50' },
    { enrollment_id: 'e2', learning_goal_id: 'g1', nilai: 'x' },
  ]);
  assert.deepEqual(idx, { e1: { g1: 85, g2: 77.5 } });
});

test('pickOrFirst', () => {
  const l = [{ id: 'a' }, { id: 'b' }];
  assert.equal(pickOrFirst(l, 'b')?.id, 'b');
  assert.equal(pickOrFirst(l, 'zzz')?.id, 'a');
  assert.equal(pickOrFirst(l, undefined)?.id, 'a');
  assert.equal(pickOrFirst([], 'a'), undefined);
  assert.equal(pickOrFirst(null, 'a'), undefined);
});

test('fetchAllPages: menggabungkan halaman, dan jujur bila gagal', async () => {
  const data = Array.from({ length: 2500 }, (_, i) => i);
  const ok = await fetchAllPages<number>(async (from, to) => ({ data: data.slice(from, to + 1), error: null }));
  assert.equal(ok.ok, true);
  assert.equal(ok.rows.length, 2500);
  const exact = await fetchAllPages<number>(async (from, to) => ({ data: data.slice(0, 2000).slice(from, to + 1), error: null }));
  assert.equal(exact.rows.length, 2000); // kelipatan ukuran halaman: halaman kosong mengakhiri
  assert.equal(exact.ok, true);
  const bad = await fetchAllPages<number>(async (from) => (from === 0 ? { data: [1, 2], error: null } : { data: null, error: 'x' }), 2);
  assert.equal(bad.ok, false);
  const tooMany = await fetchAllPages<number>(async () => ({ data: [1, 2], error: null }), 2, 3);
  assert.equal(tooMany.ok, false); // melewati batas halaman = tidak lengkap
});
