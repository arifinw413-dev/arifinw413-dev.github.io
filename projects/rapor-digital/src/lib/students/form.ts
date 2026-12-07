import { cleanText, normalizeAgama, normalizeGender, normalizeId, parseDate } from './normalize.ts';
import { emptyStudent, type StudentInput } from './validate.ts';

type Getter = { get(name: string): unknown };

const TEXT_FIELDS = [
  'tempat_lahir', 'pendidikan_sebelumnya', 'alamat', 'telepon',
  'ayah_nama', 'ibu_nama', 'ayah_pekerjaan', 'ibu_pekerjaan',
  'ortu_jalan', 'ortu_desa', 'ortu_kecamatan', 'ortu_kabupaten', 'ortu_provinsi',
  'wali_nama', 'wali_pekerjaan', 'wali_alamat',
] as const;

/** Mengubah isian formulir menjadi StudentInput. Kesalahan format dikembalikan terpisah. */
export function formToStudent(fd: Getter): { input: StudentInput; formErrors: Record<string, string> } {
  const s = emptyStudent();
  const formErrors: Record<string, string> = {};
  s.nama = cleanText(fd.get('nama')) ?? '';
  s.nis = normalizeId(fd.get('nis'));
  s.nisn = normalizeId(fd.get('nisn'));

  const jk = cleanText(fd.get('jenis_kelamin'));
  s.jenis_kelamin = normalizeGender(jk);
  if (jk && !s.jenis_kelamin) formErrors.jenis_kelamin = 'Jenis kelamin tidak dikenal';

  const ag = cleanText(fd.get('agama'));
  s.agama = normalizeAgama(ag);
  if (ag && !s.agama) formErrors.agama = 'Agama tidak dikenal';

  const d = parseDate(fd.get('tanggal_lahir'));
  s.tanggal_lahir = d.iso;
  if (d.error) formErrors.tanggal_lahir = d.error;

  for (const f of TEXT_FIELDS) s[f] = cleanText(fd.get(f));
  return { input: s, formErrors };
}
