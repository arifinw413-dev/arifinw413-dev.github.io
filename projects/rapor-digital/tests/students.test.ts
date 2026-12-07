import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanText, normalizeAgama, normalizeGender, normalizeId, parseDate } from '../src/lib/students/normalize.ts';
import { emptyStudent, validateStudent } from '../src/lib/students/validate.ts';
import { parseCsv } from '../src/lib/students/csv.ts';
import { buildPreview, importable } from '../src/lib/students/import.ts';

test('cleanText: rapikan spasi dan penanda kosong', () => {
  assert.equal(cleanText('  Tunjung   Teja '), 'Tunjung Teja');
  for (const e of ['', '  ', '-', '–', '…', null, undefined]) assert.equal(cleanText(e), null);
  assert.equal(cleanText(0), '0');
});

test('normalizeAgama: ejaan Excel menjadi ejaan baku', () => {
  assert.equal(normalizeAgama('Budha'), 'Buddha');
  assert.equal(normalizeAgama(' konghucu '), 'Khonghucu');
  assert.equal(normalizeAgama('KRISTEN'), 'Kristen');
  assert.equal(normalizeAgama('Katholik'), 'Katolik');
  assert.equal(normalizeAgama('Pagan'), null);
  assert.equal(normalizeAgama(''), null);
});

test('normalizeGender', () => {
  assert.equal(normalizeGender('L'), 'L');
  assert.equal(normalizeGender('Laki-Laki'), 'L');
  assert.equal(normalizeGender('perempuan'), 'P');
  assert.equal(normalizeGender('?'), null);
});

test('normalizeId: nol di depan dipertahankan, angka Excel dibersihkan', () => {
  assert.equal(normalizeId('0012345678'), '0012345678');
  assert.equal(normalizeId(458), '458');
  assert.equal(normalizeId('458.0'), '458');
  assert.equal(normalizeId(' 12 34 '), '1234');
  assert.equal(normalizeId(''), null);
  assert.equal(normalizeId(null), null);
});

test('parseDate: format Excel dan penolakan tanggal palsu', () => {
  assert.deepEqual(parseDate(' 09-12-2006'), { iso: '2006-12-09' });
  assert.deepEqual(parseDate('25/07/2007'), { iso: '2007-07-25' });
  assert.deepEqual(parseDate('2007-7-5'), { iso: '2007-07-05' });
  assert.equal(parseDate('29-02-2020').iso, '2020-02-29'); // kabisat
  assert.ok(parseDate('29-02-2021').error); // bukan kabisat
  assert.ok(parseDate('31-04-2007').error);
  assert.ok(parseDate('besok').error);
  assert.deepEqual(parseDate(''), { iso: null });
});

test('validateStudent', () => {
  const s = emptyStudent();
  assert.equal(validateStudent(s).errors.nama, 'Nama wajib diisi');
  s.nama = 'AYU'; s.nisn = '12AB'; s.tanggal_lahir = '2999-01-01';
  const v = validateStudent(s, new Date('2026-12-02'));
  assert.ok(v.errors.nisn && v.errors.tanggal_lahir);
  s.nisn = '0012345678'; s.tanggal_lahir = '2018-05-05'; s.agama = 'Islam'; s.jenis_kelamin = 'P';
  const ok = validateStudent(s, new Date('2026-12-02'));
  assert.deepEqual(ok, { errors: {}, warnings: [] });
});

test('parseCsv: kutip, koma di dalam sel, baris baru, BOM, titik-koma', () => {
  assert.deepEqual(parseCsv('\uFEFFa,b\r\n"x, y","li""ne\nbaru"\r\n'), [['a', 'b'], ['x, y', 'li"ne\nbaru']]);
  assert.deepEqual(parseCsv('a;b\n1;2\n\n3;4'), [['a', 'b'], ['1', '2'], ['3', '4']]);
});

test('impor data Excel contoh: 41 siswa, ejaan dan tanggal benar', () => {
  const table = parseCsv(readFileSync(new URL('./fixtures/data_siswa_contoh.csv', import.meta.url), 'utf8'));
  const p = buildPreview(table, new Set(), new Date('2026-12-02'));
  assert.equal(p.counts.total, 41);
  assert.equal(p.missingNamaColumn, false);
  assert.deepEqual(p.deferredColumns, ['sakit', 'izin', 'alpa']);
  assert.deepEqual(p.unknownColumns, []);

  const first = p.rows[0].input;
  assert.equal(first.nama, 'HUJAENI');
  assert.equal(first.tanggal_lahir, '2006-12-09'); // spasi di depan diabaikan
  assert.equal(first.agama, 'Kristen');
  assert.equal(first.nis, '56789');
  assert.equal(first.nisn, '50');
  assert.equal(p.rows[0].status, 'warn'); // NISN bukan 10 digit

  const agamas = new Set(p.rows.map((r) => r.input.agama));
  assert.ok(agamas.has('Buddha') && agamas.has('Khonghucu') && agamas.has('Katolik'));
  assert.ok(![...agamas].some((a) => a === ('Budha' as unknown) || a === ('Konghucu' as unknown)));
});

test('impor: NISN ganda dalam berkas ditandai error, baris benar tetap lolos', () => {
  const table = parseCsv(readFileSync(new URL('./fixtures/data_siswa_contoh.csv', import.meta.url), 'utf8'));
  const p = buildPreview(table, new Set(), new Date('2026-12-02'));
  // data contoh: 40 baris memakai NISN yang sama (458) -> hanya yang pertama lolos
  const dup = p.rows.filter((r) => r.errors.some((e) => e.includes('sama dengan baris')));
  assert.equal(dup.length, 39);
  assert.ok(dup.every((r) => r.status === 'error'));
  assert.equal(p.counts.error, 39);
  assert.equal(importable(p).length, 2); // HUJAENI (50) dan satu siswa pertama ber-NISN 458
  assert.equal(p.counts.ok + p.counts.warn + p.counts.error, 41);
});

test('impor: NISN yang sudah ada di database ditolak', () => {
  const t = parseCsv('nama,nisn\nAYU,0012345678\nBUDI,0012345679');
  const p = buildPreview(t, new Set(['0012345678']), new Date('2026-12-02'));
  assert.equal(p.rows[0].status, 'error');
  assert.ok(p.rows[0].errors[0].includes('sudah ada di database'));
  assert.equal(importable(p).length, 1);
});

test('impor: kolom nama tidak ada -> tidak ada yang boleh diimpor', () => {
  const p = buildPreview(parseCsv('nisn\n0012345678'));
  assert.equal(p.missingNamaColumn, true);
  assert.equal(importable(p).length, 0);
});

test('impor: nilai tidak dikenal diberi pesan, bukan diam-diam dibuang', () => {
  const p = buildPreview(parseCsv('nama,agama,jenis_kelamin,tanggal_lahir\nAYU,Pagan,X,31-02-2018'), new Set(), new Date('2026-12-02'));
  assert.equal(p.rows[0].status, 'error');
  assert.equal(p.rows[0].errors.length, 3);
});

test('impor: kolom extra dan alias header', () => {
  const p = buildPreview(parseCsv('Nama Siswa,JK,Tgl Lahir,tinggi_s1,Kolom Aneh\nAYU,P,05/05/2018,120,x'), new Set(), new Date('2026-12-02'));
  const s = p.rows[0].input;
  assert.equal(s.nama, 'AYU'); assert.equal(s.jenis_kelamin, 'P'); assert.equal(s.tanggal_lahir, '2018-05-05');
  assert.deepEqual(s.extra, { tinggi_s1: '120' });
  assert.deepEqual(p.unknownColumns, ['Kolom Aneh']);
});

import { safeSearch } from '../src/lib/students/search.ts';
import { formToStudent } from '../src/lib/students/form.ts';
import { toDbRow, describeDbError } from '../src/lib/students/db.ts';

test('safeSearch: karakter sintaks filter dibuang', () => {
  assert.equal(safeSearch('ayu,nama.eq.x)'), 'ayu nama.eq.x');
  assert.equal(safeSearch('  %Budi*  '), 'Budi');
  assert.equal(safeSearch(undefined), '');
  assert.equal(safeSearch('a'.repeat(200)).length, 60);
});

test('formToStudent: isian formulir dinormalkan', () => {
  const fd = new FormData();
  fd.set('nama', '  AYU   LESTARI '); fd.set('nisn', '0012345678'); fd.set('jenis_kelamin', 'P');
  fd.set('agama', 'budha'); fd.set('tanggal_lahir', '05-05-2018'); fd.set('alamat', ' - ');
  const { input, formErrors } = formToStudent(fd);
  assert.equal(input.nama, 'AYU LESTARI');
  assert.equal(input.nisn, '0012345678');
  assert.equal(input.agama, 'Buddha');
  assert.equal(input.tanggal_lahir, '2018-05-05');
  assert.equal(input.alamat, null);
  assert.deepEqual(formErrors, {});
  const bad = new FormData(); bad.set('nama', 'X'); bad.set('tanggal_lahir', '31-02-2018'); bad.set('agama', 'Pagan');
  assert.deepEqual(Object.keys(formToStudent(bad).formErrors).sort(), ['agama', 'tanggal_lahir']);
});

test('toDbRow: extra tidak menimpa saat ubah data', () => {
  const { input } = formToStudent(Object.assign(new FormData(), {}));
  assert.ok('extra' in toDbRow(input, { includeExtra: true }));
  assert.ok(!('extra' in toDbRow(input, { includeExtra: false })));
});

test('describeDbError', () => {
  assert.equal(describeDbError(null), null);
  assert.equal(describeDbError({ code: '23505' }), 'NISN sudah dipakai siswa lain');
  assert.match(describeDbError({ code: 'XX000' })!, /Gagal menyimpan/);
});

import { coerceStudent, reviewBatch } from '../src/lib/students/import.ts';

test('coerceStudent: bidang asing dibuang, isi dinormalkan', () => {
  const s = coerceStudent({ nama: ' AYU ', nisn: 12, agama: 'budha', hack: 'x', extra: { tinggi_s1: '120', bebas: 'x' }, alamat: 5 });
  assert.equal(s.nama, 'AYU');
  assert.equal(s.nisn, '12');
  assert.equal(s.agama, 'Buddha');
  assert.equal(s.alamat, null); // bukan string -> null
  assert.deepEqual(s.extra, { tinggi_s1: '120' });
  assert.ok(!('hack' in s));
  assert.equal(coerceStudent(null).nama, '');
});

test('reviewBatch: validasi ulang, NISN ganda dan sudah ada ditolak per baris', () => {
  const rows = [
    { nama: 'A', nisn: '0000000001' },
    { nama: 'B', nisn: '0000000001' },
    { nama: 'C', nisn: '0000000002' },
    { nama: '', nisn: '0000000003' },
    { nama: 'E', tanggal_lahir: '2999-01-01' },
  ];
  const r = reviewBatch(rows, new Set(['0000000002']), new Date('2026-12-02'));
  assert.deepEqual(r.valid.map((s) => s.nama), ['A']);
  // B: NISN ganda dalam kiriman; C: sudah ada di DB; baris 4: tanpa nama; baris 5: tanggal lahir masa depan
  assert.deepEqual(r.rejected.map((x) => x.index), [1, 2, 3, 4]);
});
