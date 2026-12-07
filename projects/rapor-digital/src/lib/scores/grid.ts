// Pembantu tampilan tabel nilai. Fungsi murni.

export type ScoreRow = { enrollment_id: string; learning_goal_id: string; nilai: number | string };
export type ScoreIndex = Record<string, Record<string, number>>; // enrollmentId -> goalId -> nilai

/** Mengelompokkan baris nilai. PostgREST dapat mengirim numeric sebagai angka atau teks. */
export function indexScores(rows: readonly ScoreRow[]): ScoreIndex {
  const out: ScoreIndex = {};
  for (const r of rows) {
    const n = typeof r.nilai === 'number' ? r.nilai : Number(r.nilai);
    if (!Number.isFinite(n)) continue;
    (out[r.enrollment_id] ??= {})[r.learning_goal_id] = n;
  }
  return out;
}

/** Memilih item berdasarkan id; bila tidak ada/tidak cocok, item pertama. */
export function pickOrFirst<T extends { id: string }>(list: readonly T[] | null | undefined, id?: string | null): T | undefined {
  if (!list || list.length === 0) return undefined;
  return list.find((x) => x.id === id) ?? list[0];
}

/** Membaca semua halaman hasil kueri (PostgREST membatasi baris per permintaan). */
export async function fetchAllPages<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  size = 1000,
  maxPages = 20,
): Promise<{ rows: T[]; ok: boolean }> {
  const rows: T[] = [];
  for (let i = 0; i < maxPages; i++) {
    const { data, error } = await page(i * size, i * size + size - 1);
    if (error || !data) return { rows, ok: false };
    rows.push(...data);
    if (data.length < size) return { rows, ok: true };
  }
  return { rows, ok: false }; // lewat batas halaman: jangan pura-pura lengkap
}
