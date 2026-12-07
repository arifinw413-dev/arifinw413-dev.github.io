import { cleanText, normalizeAgama, normalizeGender, normalizeId, parseDate } from './normalize.ts';
import { emptyStudent, validateStudent, type StudentInput } from './validate.ts';

/** Nama kolom CSV (baku dan padanan bahasa Indonesia) -> bidang siswa. */
const ALIASES: Record<string, string> = {
  nis: 'nis', nisn: 'nisn', nama: 'nama', nama_siswa: 'nama', nama_peserta_didik: 'nama',
  jenis_kelamin: 'jenis_kelamin', jk: 'jenis_kelamin', l_p: 'jenis_kelamin',
  tempat_lahir: 'tempat_lahir', tanggal_lahir: 'tanggal_lahir', tgl_lahir: 'tanggal_lahir',
  agama: 'agama', pendidikan_sebelumnya: 'pendidikan_sebelumnya', alamat: 'alamat',
  telepon: 'telepon', no_telepon: 'telepon',
  ayah_nama: 'ayah_nama', ibu_nama: 'ibu_nama', ayah_pekerjaan: 'ayah_pekerjaan', ibu_pekerjaan: 'ibu_pekerjaan',
  ortu_jalan: 'ortu_jalan', ortu_desa: 'ortu_desa', ortu_kecamatan: 'ortu_kecamatan',
  ortu_kabupaten: 'ortu_kabupaten', ortu_provinsi: 'ortu_provinsi',
  wali_nama: 'wali_nama', wali_pekerjaan: 'wali_pekerjaan', wali_alamat: 'wali_alamat',
};
/** Kolom yang disimpan ke students.extra (jsonb). */
const EXTRA_KEYS = new Set([
  'tinggi_s1', 'tinggi_s2', 'berat_s1', 'berat_s2',
  'pendengaran', 'penglihatan', 'gigi', 'kesehatan_lain',
  'prestasi_kesenian', 'prestasi_olahraga', 'prestasi_sains', 'saran',
]);
/** Dikenali tetapi diimpor di modul lain (kehadiran). */
const DEFERRED = new Set(['sakit', 'izin', 'alpa']);

const key = (h: string) => h.trim().toLowerCase().replace(/[\s./-]+/g, '_');

export type RowStatus = 'ok' | 'warn' | 'error';
export type PreviewRow = {
  rowNo: number; // nomor baris di berkas (header = 1)
  input: StudentInput;
  status: RowStatus;
  errors: string[];
  warnings: string[];
};
export type ImportPreview = {
  rows: PreviewRow[];
  unknownColumns: string[];
  deferredColumns: string[];
  counts: { total: number; ok: number; warn: number; error: number };
  missingNamaColumn: boolean;
};

export function buildPreview(table: string[][], existingNisn: ReadonlySet<string> = new Set(), today = new Date()): ImportPreview {
  const [header = [], ...data] = table;
  const fields = header.map((h) => {
    const k = key(h);
    if (ALIASES[k]) return { kind: 'field' as const, name: ALIASES[k] };
    if (EXTRA_KEYS.has(k)) return { kind: 'extra' as const, name: k };
    if (DEFERRED.has(k)) return { kind: 'deferred' as const, name: k };
    return { kind: 'unknown' as const, name: h.trim() };
  });
  const missingNamaColumn = !fields.some((f) => f.kind === 'field' && f.name === 'nama');
  const unknownColumns = fields.filter((f) => f.kind === 'unknown' && f.name !== '').map((f) => f.name);
  const deferredColumns = fields.filter((f) => f.kind === 'deferred').map((f) => f.name);

  const seenNisn = new Map<string, number>();
  const rows: PreviewRow[] = data.map((cells, i) => {
    const rowNo = i + 2;
    const s = emptyStudent();
    const errors: string[] = [];
    fields.forEach((f, c) => {
      const raw = cells[c];
      if (f.kind === 'extra') {
        const t = cleanText(raw);
        if (t) s.extra[f.name] = t;
        return;
      }
      if (f.kind !== 'field') return;
      switch (f.name) {
        case 'nis': case 'nisn': s[f.name] = normalizeId(raw); break;
        case 'nama': s.nama = cleanText(raw) ?? ''; break;
        case 'jenis_kelamin': {
          s.jenis_kelamin = normalizeGender(raw);
          if (cleanText(raw) && !s.jenis_kelamin) errors.push(`Jenis kelamin tidak dikenal: "${cleanText(raw)}"`);
          break;
        }
        case 'agama': {
          s.agama = normalizeAgama(raw);
          if (cleanText(raw) && !s.agama) errors.push(`Agama tidak dikenal: "${cleanText(raw)}"`);
          break;
        }
        case 'tanggal_lahir': {
          const d = parseDate(raw);
          s.tanggal_lahir = d.iso;
          if (d.error) errors.push(d.error);
          break;
        }
        default:
          (s as unknown as Record<string, unknown>)[f.name] = cleanText(raw);
      }
    });

    const v = validateStudent(s, today);
    errors.push(...Object.values(v.errors));
    const warnings = [...v.warnings];

    if (s.nisn) {
      const first = seenNisn.get(s.nisn);
      if (first !== undefined) errors.push(`NISN ${s.nisn} sama dengan baris ${first} di berkas ini`);
      else seenNisn.set(s.nisn, rowNo);
      if (existingNisn.has(s.nisn)) errors.push(`NISN ${s.nisn} sudah ada di database`);
    }
    const status: RowStatus = errors.length ? 'error' : warnings.length ? 'warn' : 'ok';
    return { rowNo, input: s, status, errors, warnings };
  });

  const counts = {
    total: rows.length,
    ok: rows.filter((r) => r.status === 'ok').length,
    warn: rows.filter((r) => r.status === 'warn').length,
    error: rows.filter((r) => r.status === 'error').length,
  };
  return { rows, unknownColumns, deferredColumns, counts, missingNamaColumn };
}

/** Baris siap simpan: bukan error. Kesalahan baris lain tidak membatalkan baris yang benar. */
export const importable = (p: ImportPreview): StudentInput[] =>
  p.missingNamaColumn ? [] : p.rows.filter((r) => r.status !== 'error').map((r) => r.input);

/** Mengambil hanya bidang siswa yang dikenal dari data mentah (mis. kiriman klien). */
export function coerceStudent(raw: unknown): StudentInput {
  const base = emptyStudent();
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const out = base as unknown as Record<string, unknown>;
  for (const k of Object.keys(base)) {
    if (k === 'extra') continue;
    const v = r[k];
    out[k] = k === 'nama' ? (typeof v === 'string' ? cleanText(v) ?? '' : '') : typeof v === 'string' ? cleanText(v) : null;
  }
  base.nis = normalizeId(r.nis);
  base.nisn = normalizeId(r.nisn);
  base.agama = normalizeAgama(r.agama);
  base.jenis_kelamin = normalizeGender(r.jenis_kelamin);
  const d = parseDate(r.tanggal_lahir);
  base.tanggal_lahir = d.iso;
  if (typeof r.extra === 'object' && r.extra !== null) {
    for (const [k, v] of Object.entries(r.extra as Record<string, unknown>)) {
      if (EXTRA_KEYS.has(k) && typeof v === 'string' && cleanText(v)) base.extra[k] = cleanText(v)!;
    }
  }
  return base;
}

export type BatchReview = { valid: StudentInput[]; rejected: { index: number; nama: string; reasons: string[] }[] };

/** Pemeriksaan ulang di server sebelum menyimpan: validasi dan NISN ganda (dalam kiriman dan di database). */
export function reviewBatch(rawRows: unknown[], existingNisn: ReadonlySet<string>, today = new Date()): BatchReview {
  const valid: StudentInput[] = [];
  const rejected: BatchReview['rejected'] = [];
  const seen = new Set<string>();
  rawRows.forEach((raw, index) => {
    const s = coerceStudent(raw);
    const reasons = Object.values(validateStudent(s, today).errors);
    if (s.nisn && seen.has(s.nisn)) reasons.push(`NISN ${s.nisn} ganda dalam kiriman`);
    if (s.nisn && existingNisn.has(s.nisn)) reasons.push(`NISN ${s.nisn} sudah ada di database`);
    if (reasons.length) rejected.push({ index, nama: s.nama, reasons });
    else {
      if (s.nisn) seen.add(s.nisn);
      valid.push(s);
    }
  });
  return { valid, rejected };
}
