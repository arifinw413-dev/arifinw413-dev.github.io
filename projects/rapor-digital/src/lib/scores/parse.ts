// Membaca isian nilai dari kolom input. Fungsi murni.

export type ScoreParse =
  | { kind: 'empty' }
  | { kind: 'value'; value: number } // 0..100, maks. 2 desimal
  | { kind: 'error'; message: string };

/**
 * Menerima "85", "85,5", "85.5". Kosong = menghapus nilai.
 * Ditolak: huruf, tanda lain, di luar 0 sampai 100, lebih dari 2 desimal.
 */
export function parseScoreInput(raw: unknown): ScoreParse {
  const s = raw === null || raw === undefined ? '' : String(raw).trim();
  if (s === '') return { kind: 'empty' };
  if (!/^\d+([.,]\d+)?$/.test(s)) return { kind: 'error', message: 'Isi dengan angka 0 sampai 100' };
  const normalized = s.replace(',', '.');
  const decimals = normalized.split('.')[1]?.length ?? 0;
  if (decimals > 2) return { kind: 'error', message: 'Maksimal 2 angka di belakang koma' };
  const value = Number(normalized);
  if (value > 100) return { kind: 'error', message: 'Nilai tidak boleh lebih dari 100' };
  return { kind: 'value', value };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);
