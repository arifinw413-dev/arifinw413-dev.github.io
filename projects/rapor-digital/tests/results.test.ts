import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeAuto, sentence, type GoalScore } from '../src/lib/results/describe.ts';
import { religionSubjectName, needsManualDescription } from '../src/lib/results/religion.ts';
import { rankDescending, totalOf } from '../src/lib/results/rank.ts';
import { buildResultRows, manualKey, type PlanInput } from '../src/lib/results/plan.ts';

const load = (f: string) => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url), 'utf8'));
type Case = {
  sheet: string; row: number; nama: string; scores: (number | null)[]; tps: (string | null)[];
  excel: { X: number; Z: string; AB: string; AC: string; AE: string };
  pa?: { AH: string; AI: string; AJ: string; AK: string; AN: string; AO: string; AP: string };
};
// Di aplikasi, nilai selalu menempel pada sebuah TP: kolom tanpa teks TP tidak punya padanan.
const goalsOf = (c: Case): GoalScore[] =>
  c.scores.flatMap((nilai, i) => (c.tps[i] === null ? [] : [{ goalId: `g${i + 1}`, urutan: i + 1, teks: c.tps[i] as string, nilai }]));
const hasOrphan = (c: Case) => c.scores.some((s, i) => s !== null && c.tps[i] === null);

test('deskripsi dan nilai cocok dengan Excel, kata per kata (kasus tanpa nilai yatim)', () => {
  const fx = load('deskripsi_excel.json') as { phrases: Record<string, { high: string; low: string }>; cases: Case[] };
  let checked = 0;
  for (const c of fx.cases) {
    if (hasOrphan(c) || (c.pa && c.pa.AH !== c.pa.AI)) continue; // kasus khusus diuji terpisah
    const ph = fx.phrases[c.sheet];
    const r = computeAuto({ nama: c.nama, goals: goalsOf(c), phraseHigh: ph.high, phraseLow: ph.low });
    const label = `${c.sheet} baris ${c.row}`;
    assert.equal(r.nilaiAkhir, Math.floor(c.excel.X + 0.5), `${label}: nilai akhir`);
    // Excel: AB = nama & frasa & TP; RAPOR menambah "Ananda ". Spasi ujung TP dirapikan (tak terlihat saat cetak).
    assert.equal(r.deskripsiTinggi, 'Ananda ' + c.excel.AB.trim(), `${label}: kalimat tinggi`);
    assert.equal(r.deskripsiRendah, 'Ananda ' + c.excel.AE.trim(), `${label}: kalimat rendah`);
    checked++;
  }
  assert.equal(checked, 23); // 29 kasus - 5 nilai yatim - 1 agama berbeda
});

test('nilai yatim di Excel (nilai pada kolom TP tanpa teks): Excel mencetak "dalam 0", aplikasi tidak', () => {
  const fx = load('deskripsi_excel.json') as { phrases: Record<string, { high: string; low: string }>; cases: Case[] };
  const orphans = fx.cases.filter(hasOrphan);
  assert.equal(orphans.length, 5); // PJOK baris 13 sampai 17 pada data contoh
  assert.ok(orphans.every((c) => c.sheet === 'PJOK'));
  for (const c of orphans) {
    const ph = fx.phrases[c.sheet];
    const r = computeAuto({ nama: c.nama, goals: goalsOf(c), phraseHigh: ph.high, phraseLow: ph.low });
    const label = `${c.sheet} baris ${c.row}`;
    // nilai akhir hanya dari TP yang benar-benar ada
    const real = c.scores.filter((s, i) => s !== null && c.tps[i] !== null) as number[];
    if (real.length === 0) { // semua nilainya yatim: Excel tetap memberi nilai dan kalimat "dalam 0"; aplikasi: belum bernilai
      assert.equal(r.nilaiAkhir, null, `${label}: belum bernilai`);
      assert.equal(r.deskripsiTinggi, null); assert.equal(r.deskripsiRendah, null);
      assert.match(c.excel.AB, /dalam 0$/); assert.match(c.excel.AE, /dalam 0$/);
      continue;
    }
    assert.equal(r.nilaiAkhir, Math.floor(real.reduce((a, b) => a + b, 0) / real.length + 0.5), `${label}: nilai akhir`);
    for (const [ours, theirs] of [[r.deskripsiTinggi, c.excel.AB], [r.deskripsiRendah, c.excel.AE]] as const) {
      assert.ok(ours && !/dalam 0$/.test(ours), `${label}: kalimat aplikasi utuh`);
      if (!/dalam 0$/.test(theirs)) assert.equal(ours, 'Ananda ' + theirs.trim(), `${label}: sama dengan Excel bila Excel tidak rusak`);
    }
  }
  assert.ok(orphans.some((c) => /dalam 0$/.test(c.excel.AB) || /dalam 0$/.test(c.excel.AE)), 'Excel memang mencetak "dalam 0" pada data contoh');
});

test('Pendidikan Agama siswa berbeda agama: topik manual membentuk kalimat seperti Excel', () => {
  const fx = load('deskripsi_excel.json') as { phrases: Record<string, { high: string; low: string }>; cases: Case[] };
  const c = fx.cases.find((x) => x.sheet === 'PA')!;
  assert.equal(c.pa!.AI, 'Kristen');
  assert.equal(needsManualDescription(c.pa!.AI, c.pa!.AH), true);
  assert.equal(religionSubjectName(c.pa!.AI), c.pa!.AP); // "Pendidikan Agama Kristen dan Budi Pekerti"
  const ph = fx.phrases.PA;
  assert.equal(sentence(c.nama, ph.high, c.pa!.AN), 'Ananda ' + c.pa!.AJ);
  assert.equal(sentence(c.nama, ph.low, c.pa!.AO), 'Ananda ' + c.pa!.AK);
});

test('frasa di seed SQL sama dengan rumus Excel untuk 13 mapel', () => {
  const fx = load('deskripsi_excel.json') as { phrases: Record<string, { high: string; low: string }> };
  const sql = readFileSync(new URL('../supabase/migrations/0001_init.sql', import.meta.url), 'utf8');
  const re = /\('([A-Z0-9]+)',\s*'[^']*',\s*(?:true|false),\s*'([^']+)',\s*'([^']+)',\s*\d+\)/g;
  const seed: Record<string, { high: string; low: string }> = {};
  for (const m of sql.matchAll(re)) seed[m[1]] = { high: m[2], low: m[3] };
  assert.equal(Object.keys(seed).length, 13);
  assert.deepEqual(seed, fx.phrases);
});

test('TP tertinggi/terendah: yang pertama menang saat seri; celah dan nol', () => {
  const g = (n: (number | null)[]): GoalScore[] => n.map((nilai, i) => ({ goalId: `g${i}`, urutan: i + 1, teks: `TP${i + 1}`, nilai }));
  const r = computeAuto({ nama: 'A', goals: g([80, 90, 90, 70, 70]), phraseHigh: 'H', phraseLow: 'L' });
  assert.equal(r.tpTertinggiId, 'g1'); assert.equal(r.tpTerendahId, 'g3');
  assert.equal(r.deskripsiTinggi, 'Ananda A H TP2'); assert.equal(r.deskripsiRendah, 'Ananda A L TP4');
  const gap = computeAuto({ nama: 'A', goals: g([null, 60, null, 90]), phraseHigh: 'H', phraseLow: 'L' });
  assert.equal(gap.nilaiAkhir, 75); assert.equal(gap.tpTertinggiId, 'g3'); assert.equal(gap.tpTerendahId, 'g1');
  const zero = computeAuto({ nama: 'A', goals: g([0, 50]), phraseHigh: 'H', phraseLow: 'L' });
  assert.equal(zero.nilaiAkhir, 25); assert.equal(zero.tpTerendahId, 'g0'); // nol adalah nilai, bukan kosong
});

test('K6: satu TP atau nilai seragam tetap menghasilkan kedua kalimat', () => {
  const one = computeAuto({ nama: 'A', goals: [{ goalId: 'x', urutan: 1, teks: 'Menulis', nilai: 80 }], phraseHigh: 'H', phraseLow: 'L' });
  assert.equal(one.deskripsiTinggi, 'Ananda A H Menulis');
  assert.equal(one.deskripsiRendah, 'Ananda A L Menulis');
  const same = computeAuto({ nama: 'A', goals: [1, 2, 3].map((i) => ({ goalId: `g${i}`, urutan: i, teks: `T${i}`, nilai: 77 })), phraseHigh: 'H', phraseLow: 'L' });
  assert.equal(same.tpTertinggiId, 'g1'); assert.equal(same.tpTerendahId, 'g1');
});

test('tanpa nilai: semuanya null, bukan 0', () => {
  const r = computeAuto({ nama: 'A', goals: [{ goalId: 'x', urutan: 1, teks: 'T', nilai: null }], phraseHigh: 'H', phraseLow: 'L' });
  assert.deepEqual(r, { nilaiMentah: null, nilaiAkhir: null, tpTertinggiId: null, tpTerendahId: null, deskripsiTinggi: null, deskripsiRendah: null });
});

test('sentence: teks kosong tidak membuat kalimat setengah jadi', () => {
  assert.equal(sentence('A', 'H', ''), null);
  assert.equal(sentence('A', 'H', '   '), null);
  assert.equal(sentence('A', 'H', null), null);
  assert.equal(sentence('A', ' H ', ' x; '), 'Ananda A H x;');
});

test('agama guru dan siswa', () => {
  assert.equal(needsManualDescription('Islam', 'Islam'), false);
  assert.equal(needsManualDescription('Kristen', 'Islam'), true);
  assert.equal(needsManualDescription(null, 'Islam'), true);
  assert.equal(religionSubjectName('Islam'), 'Pendidikan Agama Islam dan Budi Pekerti');
  assert.equal(religionSubjectName(null), 'Pendidikan Agama dan Budi Pekerti');
});

test('peringkat: sama persis dengan RANK Excel di 50 baris', () => {
  const fx = load('peringkat_excel.json') as { rows: { jumlah: number; peringkat: number }[] };
  assert.deepEqual(rankDescending(fx.rows.map((r) => r.jumlah)), fx.rows.map((r) => r.peringkat));
});

test('peringkat dan jumlah: seri, kosong', () => {
  assert.deepEqual(rankDescending([100, 100, 90, null, 95]), [1, 1, 4, null, 3]);
  assert.deepEqual(rankDescending([]), []);
  assert.equal(totalOf([80, null, 90]), 170);
  assert.equal(totalOf([null, null]), null);
  assert.equal(totalOf([0, 0]), 0);
});

test('buildResultRows: dua siswa, mapel biasa dan agama, topik manual', () => {
  const plan: PlanInput = {
    termId: 't1', teacherReligion: 'Islam',
    subjects: [
      { classSubjectId: 'pa', isReligion: true, phraseHigh: 'sangat menguasai dalam', phraseLow: 'perlu bimbingan dalam' },
      { classSubjectId: 'mat', isReligion: false, phraseHigh: 'menunjukkan penguasaan dalam', phraseLow: 'perlu bantuan dalam' },
    ],
    goals: [
      { id: 'pa1', classSubjectId: 'pa', urutan: 1, teks: 'Akhlak' }, { id: 'pa2', classSubjectId: 'pa', urutan: 2, teks: 'Rukun Islam' },
      { id: 'm1', classSubjectId: 'mat', urutan: 1, teks: 'Mengukur' }, { id: 'm2', classSubjectId: 'mat', urutan: 2, teks: 'Bangun ruang' },
    ],
    enrollments: [{ id: 'e1', nama: 'AYU', agama: 'Islam' }, { id: 'e2', nama: 'BUDI', agama: 'Kristen' }, { id: 'e3', nama: 'CITRA', agama: 'Islam' }],
    scores: [
      { enrollmentId: 'e1', goalId: 'pa1', nilai: 90 }, { enrollmentId: 'e1', goalId: 'pa2', nilai: 80 },
      { enrollmentId: 'e2', goalId: 'pa1', nilai: 85 }, { enrollmentId: 'e2', goalId: 'pa2', nilai: 85 },
      { enrollmentId: 'e1', goalId: 'm1', nilai: 70 }, { enrollmentId: 'e1', goalId: 'm2', nilai: 75 },
    ],
    manual: { [manualKey('e2', 'pa')]: { tinggi: 'Gereja ', rendah: 'Salib' } },
  };
  const rows = buildResultRows(plan);
  assert.equal(rows.length, 6); // 3 siswa x 2 mapel
  const get = (e: string, s: string) => rows.find((r) => r.enrollment_id === e && r.class_subject_id === s)!;

  const aPa = get('e1', 'pa'); // agama sama: otomatis
  assert.equal(aPa.nilai_akhir, 85); assert.equal(aPa.sumber_deskripsi, 'auto');
  assert.equal(aPa.deskripsi_tinggi, 'Ananda AYU sangat menguasai dalam Akhlak');
  assert.equal(aPa.deskripsi_rendah, 'Ananda AYU perlu bimbingan dalam Rukun Islam');

  const bPa = get('e2', 'pa'); // agama berbeda: topik manual, nilai tetap dari TP
  assert.equal(bPa.nilai_akhir, 85); assert.equal(bPa.sumber_deskripsi, 'manual');
  assert.equal(bPa.deskripsi_tinggi, 'Ananda BUDI sangat menguasai dalam Gereja');
  assert.equal(bPa.deskripsi_rendah, 'Ananda BUDI perlu bimbingan dalam Salib');
  assert.equal(bPa.tp_tertinggi_id, null);
  assert.equal(bPa.manual_topik_tinggi, 'Gereja');

  const aMat = get('e1', 'mat');
  assert.equal(aMat.nilai_akhir, 73); // 72,5 -> 73
  assert.equal(aMat.deskripsi_tinggi, 'Ananda AYU menunjukkan penguasaan dalam Bangun ruang');

  const cPa = get('e3', 'pa'); // tanpa nilai
  assert.equal(cPa.nilai_akhir, null); assert.equal(cPa.deskripsi_tinggi, null); assert.equal(cPa.sumber_deskripsi, 'auto');
  const bMat = get('e2', 'mat');
  assert.equal(bMat.nilai_akhir, null);
  // manual tanpa topik tersimpan: kalimat belum ada (bukan "dalam " kosong)
  const noTopic = buildResultRows({ ...plan, manual: {} }).find((r) => r.enrollment_id === 'e2' && r.class_subject_id === 'pa')!;
  assert.equal(noTopic.deskripsi_tinggi, null); assert.equal(noTopic.nilai_akhir, 85);
});
