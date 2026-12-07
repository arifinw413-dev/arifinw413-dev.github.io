import { AGAMA, type Agama, type JenisKelamin } from './normalize.ts';

/** Bentuk data siswa yang sudah bersih (sesuai kolom tabel students). */
export type StudentInput = {
  nis: string | null;
  nisn: string | null;
  nama: string;
  jenis_kelamin: JenisKelamin | null;
  tempat_lahir: string | null;
  tanggal_lahir: string | null; // yyyy-mm-dd
  agama: Agama | null;
  pendidikan_sebelumnya: string | null;
  alamat: string | null;
  telepon: string | null;
  ayah_nama: string | null;
  ibu_nama: string | null;
  ayah_pekerjaan: string | null;
  ibu_pekerjaan: string | null;
  ortu_jalan: string | null;
  ortu_desa: string | null;
  ortu_kecamatan: string | null;
  ortu_kabupaten: string | null;
  ortu_provinsi: string | null;
  wali_nama: string | null;
  wali_pekerjaan: string | null;
  wali_alamat: string | null;
  extra: Record<string, string>;
};

export type Issues = { errors: Record<string, string>; warnings: string[] };

export function validateStudent(s: StudentInput, today: Date = new Date()): Issues {
  const errors: Record<string, string> = {};
  const warnings: string[] = [];

  if (!s.nama || s.nama.trim() === '') errors.nama = 'Nama wajib diisi';
  else if (s.nama.length > 120) errors.nama = 'Nama terlalu panjang (maks. 120 huruf)';

  if (s.nisn && !/^\d+$/.test(s.nisn)) errors.nisn = 'NISN hanya boleh angka';
  else if (s.nisn && s.nisn.length !== 10) warnings.push('NISN biasanya 10 digit');
  if (s.nis && !/^\d+$/.test(s.nis)) errors.nis = 'NIS hanya boleh angka';

  if (s.tanggal_lahir) {
    const t = new Date(s.tanggal_lahir + 'T00:00:00Z');
    if (t.getTime() > today.getTime()) errors.tanggal_lahir = 'Tanggal lahir di masa depan';
    else if (t.getUTCFullYear() < 1990) warnings.push('Tanggal lahir sebelum 1990, periksa kembali');
  }
  if (s.agama && !(AGAMA as readonly string[]).includes(s.agama)) errors.agama = 'Agama tidak dikenal';
  if (!s.agama) warnings.push('Agama belum diisi (dibutuhkan untuk nama mapel Pendidikan Agama)');
  if (!s.jenis_kelamin) warnings.push('Jenis kelamin belum diisi');
  return { errors, warnings };
}

export function emptyStudent(): StudentInput {
  return {
    nis: null, nisn: null, nama: '', jenis_kelamin: null, tempat_lahir: null, tanggal_lahir: null,
    agama: null, pendidikan_sebelumnya: null, alamat: null, telepon: null,
    ayah_nama: null, ibu_nama: null, ayah_pekerjaan: null, ibu_pekerjaan: null,
    ortu_jalan: null, ortu_desa: null, ortu_kecamatan: null, ortu_kabupaten: null, ortu_provinsi: null,
    wali_nama: null, wali_pekerjaan: null, wali_alamat: null, extra: {},
  };
}
