import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCsv } from '../src/lib/students/csv.ts';
import { matchNames, normalizeName, similarity, type RosterEntry } from '../src/lib/ocr/match.ts';
import { buildReview, tpMismatchWarning } from '../src/lib/ocr/review.ts';
import { fitWithin, validateImage, MAX_UPLOAD_BYTES } from '../src/lib/ocr/image.ts';

// Daftar siswa = nama dari data Excel contoh (41 nama)
const table = parseCsv(readFileSync(new URL('./fixtures/data_siswa_contoh.csv', import.meta.url), 'utf8'));
const namaIdx = table[0].indexOf('nama');
const roster: RosterEntry[] = table.slice(1).map((r, i) => ({ id: `s${i + 1}`, nama: r[namaIdx] }));

test('daftar uji: 41 nama unik', () => {
  assert.equal(roster.length, 41);
  assert.equal(new Set(roster.map((r) => normalizeName(r.nama))).size, 41);
});

test('normalizeName', () => {
  assert.equal(normalizeName('  siti   khuriah. '), 'SITI KHURIAH');
  assert.equal(normalizeName('Ñandú 12'), 'NANDU');
});

test('similarity: sama = 1, urutan kata dibalik = 0,97, singkatan <= 0,85', () => {
  assert.equal(similarity('Siti Khuriah', 'SITI KHURIAH'), 1);
  assert.equal(similarity('KHURIAH SITI', 'SITI KHURIAH'), 0.97);
  assert.ok(similarity('SITI K', 'SITI KHURIAH') <= 0.85);
  assert.equal(similarity('', 'A'), 0);
});

test('nama persis (huruf kecil, spasi, titik) = exact dan benar', () => {
  const m = matchNames(roster.map((r) => ` ${r.nama.toLowerCase()}. `), roster);
  m.forEach((x, i) => { assert.equal(x.studentId, roster[i].id); assert.equal(x.level, 'exact'); });
});

const MUTATIONS: Record<string, (n: string) => string> = {
  hapusHuruf3: (n) => (n.length >= 8 ? n.slice(0, 2) + n.slice(3) : n),
  hapusAkhir: (n) => (n.length >= 8 ? n.slice(0, -1) : n),
  gantiHuruf3: (n) => (n.length >= 8 ? n.slice(0, 2) + 'X' + n.slice(3) : n),
  sisipHuruf3: (n) => (n.length >= 8 ? n.slice(0, 3) + 'Q' + n.slice(3) : n),
  tukarHuruf: (n) => (n.length > 5 ? n.slice(0, 3) + n[4] + n[3] + n.slice(5) : n),
  hapusDua: (n) => (n.length >= 10 ? n.slice(0, 2) + n.slice(3, 6) + n.slice(7) : n),
};

test('INVARIAN KESELAMATAN: pada 6 jenis salah ketik, kecocokan yakin tidak pernah salah orang', () => {
  for (const [name, mutate] of Object.entries(MUTATIONS)) {
    const q = roster.map((r) => mutate(r.nama));
    matchNames(q, roster).forEach((x, i) => {
      if (x.level === 'exact' || x.level === 'confident') assert.equal(x.studentId, roster[i].id, `${name}: "${q[i]}" salah dicocokkan`);
      if (x.level === 'weak') assert.equal(x.studentId, roster[i].id, `${name}: saran awal salah untuk "${q[i]}"`);
    });
  }
});

test('salah ketik satu huruf: hampir semua nama langsung dikenali (tidak membebani guru)', () => {
  for (const name of ['hapusHuruf3', 'hapusAkhir', 'gantiHuruf3', 'sisipHuruf3']) {
    const m = matchNames(roster.map((r) => MUTATIONS[name](r.nama)), roster);
    const recognised = m.filter((x) => x.level === 'exact' || x.level === 'confident').length;
    assert.ok(recognised >= 38, `${name}: hanya ${recognised} dari 41 dikenali`);
  }
});

test('kata dibalik (KHURIAH SITI): bila yakin, benar', () => {
  const reversed = roster.filter((r) => r.nama.includes(' ')).map((r) => ({ r, q: r.nama.split(' ').reverse().join(' ') }));
  matchNames(reversed.map((x) => x.q), roster).forEach((x, i) => {
    if (x.level === 'confident' || x.level === 'exact') assert.equal(x.studentId, reversed[i].r.id);
  });
});

test('lawan: dua siswa bernama hampir sama tidak pernah dicocokkan secara yakin saat nama terpotong', () => {
  const twins: RosterEntry[] = [{ id: 'a', nama: 'SITI KHURIAH' }, { id: 'b', nama: 'SITI KHURIAN' }, { id: 'c', nama: 'BUDI HARTONO' }];
  const trunc = matchNames(['SITI KHURIA'], twins)[0]; // sama jauhnya dari keduanya
  assert.equal(trunc.level, 'weak');
  assert.ok(trunc.margin < 0.1);
  const full = matchNames(['SITI KHURIAH', 'SITI KHURIAN'], twins); // penulisan lengkap tetap pasti
  assert.deepEqual(full.map((x) => [x.studentId, x.level]), [['a', 'exact'], ['b', 'exact']]);
  assert.equal(matchNames(['BUDI HARTONO'], twins)[0].level, 'exact');
});

test('nama asing tidak boleh dicocokkan secara yakin', () => {
  const m = matchNames(['BUDI SANTOSO', 'XYZ', 'AGUS WIJAYA KUSUMA', '12345'], roster);
  m.forEach((x) => assert.ok(x.level === 'none' || x.level === 'weak'));
  assert.equal(m[1].level, 'none');
  assert.equal(m[3].level, 'none');
});

test('satu siswa hanya untuk satu baris; baris kedua ditandai konflik', () => {
  const m = matchNames(['HUJAENI', 'HUJAENI'], roster);
  assert.equal(m[0].studentId, roster.find((r) => r.nama === 'HUJAENI')!.id);
  assert.equal(m[1].studentId, null);
  assert.equal(m[1].level, 'none');
  assert.equal(m[1].conflict, true);
});

test('dua siswa bernama sama di kelas: tidak pernah yakin', () => {
  const dup: RosterEntry[] = [{ id: 'a', nama: 'SITI AMINAH' }, { id: 'b', nama: 'Siti Aminah' }];
  const m = matchNames(['SITI AMINAH'], dup);
  assert.notEqual(m[0].level, 'exact');
  assert.notEqual(m[0].level, 'confident');
});

test('nama mirip antar siswa (SITI KHURIAH vs SITI HUDAEPAH) tidak tertukar', () => {
  const m = matchNames(['Siti Khuriah', 'Siti Hudaepah'], roster);
  assert.equal(roster.find((r) => r.id === m[0].studentId)!.nama, 'SITI KHURIAH');
  assert.equal(roster.find((r) => r.id === m[1].studentId)!.nama, 'SITI HUDAEPAH');
});

// ---------- tabel pemeriksaan
const V = (rows: [string, string, boolean?][], scoreColumns = 1, tujuanPembelajaran: string | null = null) =>
  ({ scoreColumns, tujuanPembelajaran, rows: rows.map(([name, scoreText, legible]) => ({ name, scoreText, legible: legible ?? true, note: null, tp: null })) });

test('buildReview: baris bersih = siap; masalah = perlu dicek dengan alasan', () => {
  const r = buildReview(V([
    ['HUJAENI', '85'], ['ROSYID', '78,5'], ['Siti Khuriah', '8?', false], ['BUDI SANTOSO', '90'], ['EVA JUHEVA', ''], ['TITIN SULASTRI', '101'],
  ]), roster, {});
  const by = (n: string) => r.rows.find((x) => x.rawName === n)!;
  assert.equal(by('HUJAENI').status, 'ready'); assert.equal(by('HUJAENI').nilai, 85);
  assert.equal(by('ROSYID').nilai, 78.5); assert.equal(by('ROSYID').status, 'ready');
  assert.equal(by('Siti Khuriah').status, 'check'); assert.equal(by('Siti Khuriah').nilai, null);
  assert.ok(by('Siti Khuriah').reasons.some((x) => x.includes('tidak terbaca')));
  assert.equal(by('BUDI SANTOSO').status, 'check'); assert.equal(by('BUDI SANTOSO').studentId, null);
  assert.ok(by('EVA JUHEVA').reasons.includes('Nilai kosong'));
  assert.equal(by('TITIN SULASTRI').status, 'check'); assert.equal(by('TITIN SULASTRI').nilai, null); // 101 ditolak
});

test('buildReview: tidak pernah menulis nilai otomatis untuk baris yang meragukan', () => {
  const r = buildReview(V([['HUJAENI', '85', false]]), roster, {});
  assert.equal(r.rows[0].status, 'check'); // tulisan sulit dibaca walau angkanya sah
});

test('buildReview: nilai lama yang akan ditimpa dilaporkan; siswa yang tidak ada di foto didaftar', () => {
  const hujaeni = roster.find((x) => x.nama === 'HUJAENI')!;
  const r = buildReview(V([['HUJAENI', '85']]), roster, { [hujaeni.id]: 70 });
  assert.equal(r.rows[0].overwrites, 70);
  assert.equal(r.rows[0].status, 'ready'); // informasi saja
  assert.equal(r.missingStudents.length, 40);
  const same = buildReview(V([['HUJAENI', '85']]), roster, { [hujaeni.id]: 85 });
  assert.equal(same.rows[0].overwrites, null);
});

test('buildReview: beberapa kolom nilai = peringatan dan semua baris perlu dicek', () => {
  const r = buildReview(V([['HUJAENI', '85']], 3), roster, {});
  assert.equal(r.warnings.length, 1);
  assert.equal(r.rows[0].status, 'check');
});

test('buildReview: foto kosong dan jumlah baris tak wajar', () => {
  assert.ok(buildReview(V([]), roster, {}).warnings[0].includes('Tidak ada baris'));
  const many = buildReview(V(Array.from({ length: 80 }, (_, i) => [`NAMA ${'ABCDEFGHIJ'[i % 10]}${i}`, '80'] as [string, string])), roster, {});
  assert.ok(many.warnings.some((w) => w.includes('jauh lebih banyak')));
});

// ---------- foto
test('validateImage', () => {
  assert.deepEqual(validateImage('image/jpeg', 500_000), { ok: true, type: 'image/jpeg' });
  assert.equal(validateImage('image/heic', 1000).ok, false);
  assert.match((validateImage('image/heif', 1000) as { error: string }).error, /HEIC/);
  assert.equal(validateImage('application/pdf', 1000).ok, false);
  assert.equal(validateImage('image/png', 0).ok, false);
  assert.equal(validateImage('image/png', MAX_UPLOAD_BYTES + 1).ok, false);
  assert.equal(validateImage('image/png', MAX_UPLOAD_BYTES).ok, true);
});

test('fitWithin: tidak memperbesar, menjaga rasio', () => {
  assert.deepEqual(fitWithin(800, 600, 1600), { width: 800, height: 600 });
  assert.deepEqual(fitWithin(4000, 3000, 1600), { width: 1600, height: 1200 });
  assert.deepEqual(fitWithin(3000, 4000, 1600), { width: 1200, height: 1600 });
  assert.deepEqual(fitWithin(10000, 1, 1600), { width: 1600, height: 1 });
});







import { gateOf, isRowResolved, type GateRow } from '../src/lib/ocr/gate.ts';
const row = (o: Partial<GateRow> = {}): GateRow => ({ skipped: false, enrollmentId: 's1', nilaiText: '85', needsCheck: false, userEdited: false, ...o });

test('gerbang: baris bersih lolos; baris perlu dicek TIDAK lolos sebelum disentuh pengguna', () => {
  assert.equal(isRowResolved(row()), true);
  assert.equal(isRowResolved(row({ needsCheck: true })), false); // saran dan nilai ada, tapi belum diperiksa
  assert.equal(isRowResolved(row({ needsCheck: true, userEdited: true })), true);
});

test('gerbang: siswa atau nilai kosong/rusak tidak pernah lolos, kecuali diabaikan', () => {
  assert.equal(isRowResolved(row({ enrollmentId: null })), false);
  assert.equal(isRowResolved(row({ nilaiText: '' })), false);
  assert.equal(isRowResolved(row({ nilaiText: '8?' })), false);
  assert.equal(isRowResolved(row({ nilaiText: '101' })), false);
  assert.equal(isRowResolved(row({ enrollmentId: null, nilaiText: '', skipped: true })), true);
});

test('gerbang: hitungan dan syarat konfirmasi', () => {
  const g = gateOf([row(), row({ needsCheck: true, userEdited: true }), row({ skipped: true, enrollmentId: null }), row({ needsCheck: true })]);
  assert.deepEqual(g, { canConfirm: false, willSave: 2, willSkip: 1, unresolved: 1 });
  assert.equal(gateOf([row(), row()]).canConfirm, true);
  assert.equal(gateOf([]).canConfirm, false); // tidak ada yang disimpan
  assert.equal(gateOf([row({ skipped: true })]).canConfirm, false); // semua diabaikan: tidak ada yang disimpan
});

test('migrasi 0003 menegakkan gerbang yang sama di database', () => {
  const sql = readFileSync(new URL('../supabase/migrations/0003_ocr_review.sql', import.meta.url), 'utf8');
  assert.match(sql, /needs_check boolean not null default true/); // bawaan: perlu diperiksa
  assert.match(sql, /r\.needs_check and not r\.user_edited/);
  assert.match(sql, /raise exception 'Masih ada % baris yang belum diperiksa'/);
  assert.match(sql, /where matched_enrollment_id is not null/); // indeks unik parsial
});


test('peringatan TP: nomor TP dan teks TP yang berbeda dari pilihan', () => {
  const goal = { urutan: 3, teks: 'Mengenal berbagai bangun ruang (balok, kubus, kerucut, dan bola)' };
  assert.equal(tpMismatchWarning(null, goal), null);
  assert.equal(tpMismatchWarning('TP 3', goal), null);
  assert.equal(tpMismatchWarning('tp3', goal), null);
  assert.match(tpMismatchWarning('TP 5', goal)!, /TP 5.*TP 3/);
  assert.equal(tpMismatchWarning('Mengenal bangun ruang balok kubus', goal), null);
  assert.match(tpMismatchWarning('Menulis cerita pendek tentang liburan sekolah', goal)!, /tampak berbeda/);
  assert.equal(tpMismatchWarning('Hal lain', goal), null); // terlalu pendek untuk dibandingkan
});

test('buildReview: peringatan TP ikut muncul bila foto menyebut TP lain', () => {
  const r = buildReview(V([['HUJAENI', '85']], 1, 'TP 5'), roster, {}, { urutan: 3, teks: 'x' });
  assert.ok(r.warnings.some((w) => w.includes('TP 5')));
  assert.equal(buildReview(V([['HUJAENI', '85']], 1, 'TP 3'), roster, {}, { urutan: 3, teks: 'x' }).warnings.length, 0);
});
