// Normalisasi data siswa. Fungsi murni (tanpa dependensi) agar mudah diuji.

export const AGAMA = ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Khonghucu'] as const;
export type Agama = (typeof AGAMA)[number];
export type JenisKelamin = 'L' | 'P';

/** Teks bersih: rapikan spasi; penanda kosong ("-", "–", "—", "…") menjadi null. */
export function cleanText(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).replace(/\s+/g, ' ').trim();
  if (s === '' || /^[-–—…]+$/.test(s)) return null;
  return s;
}

const AGAMA_MAP: Record<string, Agama> = {
  islam: 'Islam',
  kristen: 'Kristen',
  'kristen protestan': 'Kristen',
  protestan: 'Kristen',
  katolik: 'Katolik',
  katholik: 'Katolik',
  hindu: 'Hindu',
  budha: 'Buddha',
  buddha: 'Buddha',
  buddhis: 'Buddha',
  konghucu: 'Khonghucu',
  khonghucu: 'Khonghucu',
  'kong hu cu': 'Khonghucu',
};

/** Mengembalikan agama baku, atau null bila kosong/tidak dikenal. */
export function normalizeAgama(v: unknown): Agama | null {
  const s = cleanText(v);
  if (!s) return null;
  return AGAMA_MAP[s.toLowerCase()] ?? null;
}

export function normalizeGender(v: unknown): JenisKelamin | null {
  const s = cleanText(v)?.toLowerCase().replace(/[\s-]+/g, '');
  if (!s) return null;
  if (['l', 'lk', 'lakilaki', 'laki', 'pria'].includes(s)) return 'L';
  if (['p', 'pr', 'perempuan', 'wanita'].includes(s)) return 'P';
  return null;
}

/** NIS/NISN: hanya digit, nol di depan DIPERTAHANKAN. Angka dari Excel ("458.0") dibersihkan. */
export function normalizeId(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  let s = typeof v === 'number' ? String(v) : String(v).trim();
  s = s.replace(/\.0+$/, '').replace(/[\s.-]/g, '');
  return s === '' ? null : s;
}

export type DateResult = { iso: string | null; error?: string };

/** Menerima dd-mm-yyyy, dd/mm/yyyy, dd.mm.yyyy, atau yyyy-mm-dd. Hasil: yyyy-mm-dd. */
export function parseDate(v: unknown): DateResult {
  const s = cleanText(v);
  if (!s) return { iso: null };
  let y: number, m: number, d: number;
  let mt = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s);
  if (mt) {
    d = +mt[1]; m = +mt[2]; y = +mt[3];
  } else if ((mt = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) {
    y = +mt[1]; m = +mt[2]; d = +mt[3];
  } else {
    return { iso: null, error: `Format tanggal tidak dikenali: "${s}"` };
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return { iso: null, error: `Tanggal tidak ada di kalender: "${s}"` };
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return { iso: `${y}-${pad(m)}-${pad(d)}` };
}
