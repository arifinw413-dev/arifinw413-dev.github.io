// Pengolahan nilai satu siswa untuk satu mapel (keputusan K1, K5, K6).
// Aturan diturunkan dari rumus Excel: lihat dokumen analisis Bagian 6.1.
import { gradeOf } from '../scores/calc.ts';

export type GoalScore = { goalId: string; urutan: number; teks: string; nilai: number | null };

export type ComputedResult = {
  nilaiMentah: number | null;
  nilaiAkhir: number | null;
  tpTertinggiId: string | null;
  tpTerendahId: string | null;
  deskripsiTinggi: string | null;
  deskripsiRendah: string | null;
};

const cents = (v: number) => Math.round(v * 100);

/** Kalimat rapor: "Ananda {nama} {frasa} {teks}". Teks kosong menghasilkan null (bukan kalimat setengah jadi). */
export function sentence(nama: string, phrase: string, topic: string | null | undefined): string | null {
  const t = (topic ?? '').trim();
  if (t === '') return null;
  return `Ananda ${nama} ${phrase.trim()} ${t}`;
}

/**
 * Mapel dengan deskripsi otomatis dari TP.
 * - nilai TP yang kosong diabaikan; angka 0 dihitung
 * - TP tertinggi/terendah = TP berurutan pertama yang bernilai maksimum/minimum (seperti MATCH(...,0) di Excel)
 * - bila TP tertinggi dan terendah sama (nilai seragam atau satu TP), kedua kalimat tetap dibuat (K6)
 */
export function computeAuto(input: { nama: string; goals: readonly GoalScore[]; phraseHigh: string; phraseLow: string }): ComputedResult {
  const filled = [...input.goals].filter((g) => g.nilai !== null).sort((a, b) => a.urutan - b.urutan);
  if (filled.length === 0) {
    return { nilaiMentah: null, nilaiAkhir: null, tpTertinggiId: null, tpTerendahId: null, deskripsiTinggi: null, deskripsiRendah: null };
  }
  const grade = gradeOf(filled.map((g) => g.nilai as number));
  let hi = filled[0], lo = filled[0];
  for (const g of filled) {
    if (cents(g.nilai as number) > cents(hi.nilai as number)) hi = g; // ">" : yang pertama menang saat seri
    if (cents(g.nilai as number) < cents(lo.nilai as number)) lo = g;
  }
  return {
    nilaiMentah: grade.mean,
    nilaiAkhir: grade.final,
    tpTertinggiId: hi.goalId,
    tpTerendahId: lo.goalId,
    deskripsiTinggi: sentence(input.nama, input.phraseHigh, hi.teks),
    deskripsiRendah: sentence(input.nama, input.phraseLow, lo.teks),
  };
}
