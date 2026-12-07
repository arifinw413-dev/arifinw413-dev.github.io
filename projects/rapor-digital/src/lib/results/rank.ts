// Jumlah nilai dan peringkat kelas (K4). Peringkat gaya "RANK" Excel: nilai sama = peringkat sama,
// peringkat berikutnya melompat (100, 100, 90 -> 1, 1, 3).

export function totalOf(nilaiAkhir: readonly (number | null)[]): number | null {
  const present = nilaiAkhir.filter((n): n is number => n !== null);
  return present.length === 0 ? null : present.reduce((a, b) => a + b, 0);
}

export function rankDescending(values: readonly (number | null)[]): (number | null)[] {
  return values.map((v) => (v === null ? null : 1 + values.filter((o) => o !== null && o > v).length));
}
