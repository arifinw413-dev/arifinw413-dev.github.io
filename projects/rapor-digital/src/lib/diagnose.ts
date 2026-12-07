// Diagnosa data dan kesalahan kueri. Fungsi murni (teruji): mengubah kode galat database menjadi petunjuk
// yang bisa ditindaklanjuti, dan membedakan "data memang kosong" dari "kueri gagal".

export type QueryErr = { code?: string | null; message?: string | null } | null | undefined;

export function describeQueryError(e: QueryErr): string {
  if (!e) return '';
  const code = e.code ?? '';
  const msg = e.message ?? '';
  const raw = [code, msg].filter(Boolean).join(': ');
  if (code === 'PGRST205' || code === '42P01' || /schema cache|does not exist|Could not find the table/i.test(msg)) {
    return `Tabel tidak ditemukan (${raw}). Migrasi SQL belum dijalankan di proyek ini, atau cache skema belum dimuat ulang. Bila migrasi sudah dijalankan, jalankan di SQL Editor: notify pgrst, 'reload schema';`;
  }
  if (/permission denied for (table|sequence|schema|function)/i.test(msg)) {
    return `Izin tabel belum diberikan (${raw}). Sejak 2026 Supabase tidak lagi membuka tabel baru ke API secara otomatis: jalankan supabase/migrations/0004_grants.sql di SQL Editor proyek ini.`;
  }
  if (code === '42501' || /permission denied|row-level security/i.test(msg)) {
    return `Akses ditolak oleh aturan keamanan (${raw}). Pastikan akun yang login terdaftar di tabel app_admins.`;
  }
  if (code === 'PGRST200' || /relationship|Could not find a relationship/i.test(msg)) {
    return `Relasi antartabel tidak ditemukan (${raw}). Skema database tidak sesuai dengan aplikasi; jalankan ulang migrasi berurutan.`;
  }
  if (/jwt|token/i.test(msg) || code === 'PGRST301') return `Sesi login bermasalah (${raw}). Keluar lalu masuk kembali.`;
  if (/fetch failed|network|ENOTFOUND|ECONNREFUSED/i.test(msg)) {
    return `Tidak dapat menghubungi Supabase (${raw}). Periksa NEXT_PUBLIC_SUPABASE_URL dan koneksi internet.`;
  }
  return raw || 'Kesalahan database tanpa keterangan (galat dari permintaan tanpa isi, mis. HEAD). Lihat log server.';
}

export type TableCount = { count: number | null; error: string | null };
export type Finding = { level: 'masalah' | 'info' | 'ok'; text: string };

export function diagnose(input: { isAdmin: boolean | null; counts: Record<string, TableCount> }): Finding[] {
  const f: Finding[] = [];
  const c = input.counts;
  const n = (t: string) => c[t]?.count ?? 0;
  const failed = Object.entries(c).filter(([, v]) => v.error);

  if (input.isAdmin !== true) {
    f.push({ level: 'masalah', text: 'Akun yang login BELUM terdaftar sebagai admin (tabel app_admins). Aturan keamanan database menyembunyikan semua data dari akun ini, jadi semua hitungan di bawah tampak 0 padahal datanya ada. Jalankan langkah 4 di README.' });
  }
  if (failed.length > 0) {
    const byMsg = new Map<string, string[]>();
    for (const [t, v] of failed) byMsg.set(v.error as string, [...(byMsg.get(v.error as string) ?? []), t]);
    for (const [msg, tables] of byMsg) {
      f.push({ level: 'masalah', text: tables.length === Object.keys(c).length && tables.length > 1 ? `Semua tabel gagal dibaca: ${msg}` : `Tabel ${tables.join(', ')}: ${msg}` });
    }
    return f; // hitungan tidak bisa dipercaya bila ada kueri yang gagal
  }

  if (n('subjects') === 0) f.push({ level: 'masalah', text: 'Data awal mata pelajaran kosong. Bagian seed di akhir 0001_init.sql belum berjalan (atau migrasi dijalankan sebagian).' });
  if (input.isAdmin === true) {
    if (n('academic_years') === 0 && n('classes') === 0) {
      f.push({ level: 'masalah', text: 'Aplikasi tidak melihat tahun pelajaran maupun kelas. Bila seed_dev.sql sudah dijalankan, penyebab yang paling mungkin: (1) seed dijalankan di proyek Supabase yang BERBEDA dari alamat di atas, (2) seed gagal dengan pesan galat di SQL Editor, atau (3) seed dijalankan sebelum 0001_init.sql selesai. Cek dengan supabase/cek_data.sql di proyek yang sama dengan alamat di atas.' });
    } else if (n('classes') === 0) {
      f.push({ level: 'masalah', text: 'Ada tahun pelajaran tetapi belum ada kelas. Seed tampaknya berhenti di tengah; jalankan ulang pada database kosong.' });
    } else {
      if (n('terms') === 0) f.push({ level: 'masalah', text: 'Kelas ada tetapi semester belum ada.' });
      if (n('class_subjects') === 0) f.push({ level: 'masalah', text: 'Kelas ada tetapi mata pelajaran aktifnya kosong.' });
      else if (n('learning_goals') === 0) f.push({ level: 'masalah', text: 'Mata pelajaran ada tetapi belum ada TP. Nilai diisi per TP, jadi TP harus ada dulu.' });
      if (n('students') === 0) f.push({ level: 'info', text: 'Belum ada siswa. Tambah atau impor dari menu Siswa.' });
      else if (n('enrollments') === 0) f.push({ level: 'info', text: 'Siswa ada tetapi belum ada yang dimasukkan ke kelas (buka siswa, pilih kelas).' });
    }
  }
  if (f.length === 0) f.push({ level: 'ok', text: 'Data siap untuk input nilai.' });
  return f;
}
