// Perhitungan nilai mapel (aturan K1 dan K5):
//   nilai mentah = rata-rata nilai TP yang terisi (kosong diabaikan)
//   nilai akhir  = nilai mentah dibulatkan ke bilangan bulat, 0,5 ke atas naik
// Dihitung dengan bilangan bulat per seperseratus agar bebas galat desimal.

export type SubjectGrade = {
  count: number;         // jumlah TP yang terisi
  mean: number | null;   // rata-rata (untuk tampilan); null bila belum ada nilai
  final: number | null;  // nilai akhir bulat; null bila belum ada nilai
};

const toHundredths = (v: number) => Math.round(v * 100);

export function gradeOf(values: readonly number[]): SubjectGrade {
  const n = values.length;
  if (n === 0) return { count: 0, mean: null, final: null };
  const sum = values.reduce((a, v) => a + toHundredths(v), 0); // dalam seperseratus
  // rata-rata = sum / (100 n). Bulatkan setengah ke atas: floor((2 sum + 100 n) / (200 n))
  const final = Math.floor((2 * sum + 100 * n) / (200 * n));
  return { count: n, mean: sum / (100 * n), final };
}
