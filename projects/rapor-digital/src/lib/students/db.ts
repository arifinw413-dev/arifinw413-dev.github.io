import type { StudentInput } from './validate.ts';

/** Baris untuk insert/update tabel students. Saat ubah data, `extra` tidak ikut agar tidak tertimpa. */
export function toDbRow(s: StudentInput, opts: { includeExtra: boolean }): Record<string, unknown> {
  const { extra, ...rest } = s;
  return opts.includeExtra ? { ...rest, extra } : { ...rest };
}

/** Kode kesalahan PostgreSQL 23505 = pelanggaran unik (NISN ganda). */
export function describeDbError(err: { code?: string; message?: string } | null): string | null {
  if (!err) return null;
  if (err.code === '23505') return 'NISN sudah dipakai siswa lain';
  return 'Gagal menyimpan ke database. Coba lagi.';
}
