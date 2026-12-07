-- =====================================================================
-- Rapor Digital SD - skema database (Supabase PostgreSQL)
-- Tahap 2. Dibuat dari analisis RAPORT PM SD kelas 2.xlsm.
-- PENTING: sejak 2026 Supabase tidak lagi membuka tabel baru ke Data API secara otomatis.
--          Jalankan juga 0004_grants.sql (setelah 0001 sampai 0003), kalau tidak semua kueri aplikasi
--          gagal dengan galat 42501 "permission denied for table".
-- STATUS: BELUM dijalankan di server PostgreSQL (tidak tersedia saat penulisan).
--         Wajib diuji di Supabase lokal sebelum dipakai.
-- Keputusan yang dipakai: lihat dokumen "Analisis Excel" Bagian 13.
--   K1-K4 nilai akhir = rata-rata formatif saja; K5 dibulatkan lalu disimpan;
--   K6 kedua kalimat deskripsi tetap tampil; K9 deskripsi agama non-Islam manual.
-- Asumsi (belum dikonfirmasi, perilaku Excel dipertahankan): K7, K8, K10-K20.
-- =====================================================================

-- ---------- Tipe enum -------------------------------------------------
create type jenis_kelamin   as enum ('L', 'P');
create type subject_section as enum ('utama', 'muatan_lokal');
create type coco_predikat   as enum ('Berkembang', 'Cakap', 'Mahir');
create type extra_predikat  as enum ('Sangat Berkembang', 'Berkembang', 'Cukup Berkembang', 'Mulai Berkembang');
create type kaih_level      as enum ('Terampil', 'Cakap', 'Perlu pembiasaan');
create type promotion_decision as enum ('naik', 'tidak_naik');
create type ocr_status      as enum ('uploaded', 'processing', 'needs_review', 'confirmed', 'discarded', 'failed');
create type desc_source     as enum ('auto', 'manual');

-- ---------- Fungsi umum -----------------------------------------------
create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------- Akses: aplikasi pribadi (satu/sedikit admin) --------------
create table app_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.app_admins a where a.user_id = auth.uid());
$$;

-- ---------- Identitas sekolah (satu baris) ----------------------------
create table school_profile (
  id smallint primary key default 1 check (id = 1),
  nama text not null,
  npsn text,
  nss text,
  alamat text,
  kode_pos text,
  desa text,
  kecamatan text,
  kabupaten text,
  provinsi text,
  website text,
  email text,
  kepala_sekolah_nama text,
  kepala_sekolah_nip text,
  kota_tanda_tangan text,                 -- mis. "Tunjung Teja" (Excel: tempat rapor)
  nama_dinas text,                        -- Excel: teks tetap di SAMPUL (K15)
  logo_path text,
  updated_at timestamptz not null default now()
);

-- ---------- Tahun pelajaran, semester ---------------------------------
create table academic_years (
  id uuid primary key default gen_random_uuid(),
  label text not null unique,             -- "2025-2026"
  created_at timestamptz not null default now()
);

create table terms (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references academic_years (id) on delete cascade,
  semester smallint not null check (semester in (1, 2)),
  tanggal_rapor date,
  is_active boolean not null default false,
  unique (academic_year_id, semester)
);
create unique index terms_one_active on terms (is_active) where is_active;

-- ---------- Guru, kelas, siswa ----------------------------------------
create table teachers (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  nip text,
  created_at timestamptz not null default now()
);

create table classes (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references academic_years (id) on delete restrict,
  tingkat smallint not null check (tingkat between 1 and 6),
  rombel text,                            -- "A"
  nama_tampil text not null,              -- "2 (dua)" seperti tercetak di rapor
  fase text,                              -- "A"
  naik_ke_label text,                     -- "III" untuk kalimat keputusan (K15)
  pa_teacher_religion text not null default 'Islam', -- agama guru PA (Excel: kolom AH)
  wali_teacher_id uuid references teachers (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (academic_year_id, tingkat, rombel)
);

create table students (
  id uuid primary key default gen_random_uuid(),
  nis text,
  nisn text,
  nama text not null,
  jenis_kelamin jenis_kelamin,
  tempat_lahir text,
  tanggal_lahir date,                     -- Excel menyimpan sebagai teks; impor harus dikonversi
  agama text check (agama in ('Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Khonghucu')),
  pendidikan_sebelumnya text,
  alamat text,
  telepon text,
  foto_path text,
  ayah_nama text, ibu_nama text,
  ayah_pekerjaan text, ibu_pekerjaan text,
  ortu_jalan text, ortu_desa text, ortu_kecamatan text, ortu_kabupaten text, ortu_provinsi text,
  wali_nama text, wali_pekerjaan text, wali_alamat text,
  extra jsonb not null default '{}'::jsonb, -- tinggi/berat, kesehatan, prestasi (tidak tercetak di Excel; K13)
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index students_nisn_uq on students (nisn) where nisn is not null and nisn <> '';
create index students_nama_idx on students (lower(nama));
create trigger students_updated before update on students
  for each row execute function set_updated_at();

-- Keanggotaan siswa per kelas (menyimpan riwayat semua tahun = dasar buku induk, K12)
create table enrollments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes (id) on delete cascade,
  student_id uuid not null references students (id) on delete restrict,
  nomor_urut smallint not null check (nomor_urut >= 1),   -- Excel: 1..50 (K19, batas belum dikonfirmasi)
  created_at timestamptz not null default now(),
  unique (class_id, student_id),
  unique (class_id, nomor_urut)
);

-- ---------- Mata pelajaran --------------------------------------------
create table subjects (
  id uuid primary key default gen_random_uuid(),
  kode text not null unique,
  nama_default text not null,
  is_religion boolean not null default false,   -- nama dibentuk "Pendidikan Agama {agama} dan Budi Pekerti"
  phrase_high text not null default 'sangat menguasai dalam',
  phrase_low  text not null default 'perlu bimbingan dalam',
  sort_order smallint not null default 0
);

create table class_subjects (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes (id) on delete cascade,
  subject_id uuid not null references subjects (id) on delete restrict,
  nama_tampil text not null,                    -- mis. 4 seni sama-sama "Seni dan Budaya"
  section subject_section not null default 'utama',
  is_active boolean not null default true,      -- menggantikan baris tersembunyi manual
  sort_order smallint not null default 0,
  phrase_high text,                             -- null = pakai subjects.phrase_high
  phrase_low text,
  unique (class_id, subject_id)
);

-- Tujuan pembelajaran (Excel: maks. 20 per mapel) -----------------------
create table learning_goals (
  id uuid primary key default gen_random_uuid(),
  class_subject_id uuid not null references class_subjects (id) on delete cascade,
  term_id uuid not null references terms (id) on delete cascade,
  urutan smallint not null check (urutan between 1 and 20),
  teks text not null,
  lingkup_materi text,
  unique (class_subject_id, term_id, urutan)
);

-- Nilai formatif per TP --------------------------------------------------
create table formative_scores (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references enrollments (id) on delete cascade,
  learning_goal_id uuid not null references learning_goals (id) on delete cascade,
  nilai numeric(5, 2) not null check (nilai between 0 and 100),
  updated_at timestamptz not null default now(),
  unique (enrollment_id, learning_goal_id)
);
create index formative_scores_goal_idx on formative_scores (learning_goal_id);
create trigger formative_scores_updated before update on formative_scores
  for each row execute function set_updated_at();

-- Nilai formatif hanya boleh untuk TP yang kelasnya sama dengan kelas siswa
create or replace function check_score_same_class() returns trigger
language plpgsql as $$
declare
  v_enr_class uuid;
  v_goal_class uuid;
begin
  select class_id into v_enr_class from enrollments where id = new.enrollment_id;
  select cs.class_id into v_goal_class
    from learning_goals g join class_subjects cs on cs.id = g.class_subject_id
   where g.id = new.learning_goal_id;
  if v_enr_class is distinct from v_goal_class then
    raise exception 'Nilai tidak boleh disimpan: TP dan siswa berbeda kelas';
  end if;
  return new;
end $$;
create trigger formative_scores_same_class before insert or update on formative_scores
  for each row execute function check_score_same_class();

-- Hasil per mapel (disimpan; dihitung ulang oleh aplikasi) ---------------
-- nilai_mentah  = AVERAGE nilai TP yang terisi (kosong diabaikan)
-- nilai_akhir   = nilai_mentah dibulatkan ke bilangan bulat (0,5 ke atas naik) (K5)
-- TP tertinggi/terendah = TP urutan pertama yang cocok bila nilai sama (K6)
-- Tanpa satu pun nilai: semua kolom nilai null (aplikasi menampilkan "-"; K7 belum dikonfirmasi)
create table subject_results (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references enrollments (id) on delete cascade,
  class_subject_id uuid not null references class_subjects (id) on delete cascade,
  term_id uuid not null references terms (id) on delete cascade,
  nilai_mentah numeric(6, 3),
  nilai_akhir smallint check (nilai_akhir between 0 and 100),
  tp_tertinggi_id uuid references learning_goals (id) on delete set null,
  tp_terendah_id  uuid references learning_goals (id) on delete set null,
  deskripsi_tinggi text,
  deskripsi_rendah text,
  sumber_deskripsi desc_source not null default 'auto',  -- 'manual' untuk Pendidikan Agama non-Islam (K9)
  computed_at timestamptz not null default now(),
  unique (enrollment_id, class_subject_id, term_id)
);

-- ---------- Kokurikuler -----------------------------------------------
create table profile_dimensions (
  id uuid primary key default gen_random_uuid(),
  nama text not null unique,
  sort_order smallint not null default 0
);
create table profile_subdimensions (
  id uuid primary key default gen_random_uuid(),
  dimension_id uuid not null references profile_dimensions (id) on delete cascade,
  nama text not null,
  sort_order smallint not null default 0,
  unique (dimension_id, nama)
);
create table kaih_habits (
  id uuid primary key default gen_random_uuid(),
  nama text not null unique,
  sort_order smallint not null default 0
);

-- Pengaturan kelas: dua dimensi + dua kelompok kebiasaan KAIH (Excel: KOKURI C2:G4)
create table coco_setups (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes (id) on delete cascade,
  term_id uuid not null references terms (id) on delete cascade,
  dim1_id uuid references profile_dimensions (id),
  subdim1_id uuid references profile_subdimensions (id),
  dim2_id uuid references profile_dimensions (id),
  subdim2_id uuid references profile_subdimensions (id),
  kaih_group1 uuid[] not null default '{}',   -- kebiasaan kelompok 1 (Excel F2:F4)
  kaih_group2 uuid[] not null default '{}',   -- kebiasaan kelompok 2 (Excel G2:G4)
  unique (class_id, term_id)
);

-- Penilaian per siswa. KAIH kelompok 2 memakai nilai siswa itu sendiri
-- (Excel memakai $G$6 untuk semua siswa; dianggap bug, K10 menunggu konfirmasi)
create table coco_assessments (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references enrollments (id) on delete cascade,
  term_id uuid not null references terms (id) on delete cascade,
  predikat_dim1 coco_predikat,
  predikat_dim2 coco_predikat,
  kaih_level1 kaih_level,
  kaih_level2 kaih_level,
  kegiatan_lain text,
  unique (enrollment_id, term_id)
);

-- ---------- Ekstrakurikuler -------------------------------------------
create table extracurriculars (
  id uuid primary key default gen_random_uuid(),
  nama text not null unique,
  is_active boolean not null default true
);
create table extracurricular_descriptions (       -- Excel: daftar dropdown di sheet SUKSES
  id uuid primary key default gen_random_uuid(),
  extracurricular_id uuid not null references extracurriculars (id) on delete cascade,
  teks text not null
);
create table class_extracurriculars (             -- Excel: IDENTITAS K5:K7 (3 slot per kelas)
  class_id uuid not null references classes (id) on delete cascade,
  slot smallint not null check (slot between 1 and 3),
  extracurricular_id uuid not null references extracurriculars (id) on delete restrict,
  primary key (class_id, slot)
);
create table extra_assessments (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references enrollments (id) on delete cascade,
  term_id uuid not null references terms (id) on delete cascade,
  slot smallint not null check (slot between 1 and 3),
  predikat extra_predikat,
  deskripsi text,
  unique (enrollment_id, term_id, slot)
);

-- ---------- Kehadiran, catatan, keputusan -----------------------------
create table attendance (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references enrollments (id) on delete cascade,
  term_id uuid not null references terms (id) on delete cascade,
  sakit smallint not null default 0 check (sakit >= 0),
  izin  smallint not null default 0 check (izin >= 0),
  alpa  smallint not null default 0 check (alpa >= 0),
  unique (enrollment_id, term_id)
);
create table teacher_note_options (                -- Excel: KOKURI AE6:AE10 (dropdown saran)
  id uuid primary key default gen_random_uuid(),
  teks text not null unique,
  sort_order smallint not null default 0
);
create table report_cards (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references enrollments (id) on delete cascade,
  term_id uuid not null references terms (id) on delete cascade,
  saran_guru text,                                 -- dipilih dari opsi atau teks bebas (K14)
  keputusan promotion_decision,                    -- null di semester 1 (K11 belum dikonfirmasi)
  tanggal_cetak date,
  updated_at timestamptz not null default now(),
  unique (enrollment_id, term_id)
);
create trigger report_cards_updated before update on report_cards
  for each row execute function set_updated_at();

-- ---------- OCR: area staging (tidak pernah langsung ke nilai) ---------
create table ocr_uploads (
  id uuid primary key default gen_random_uuid(),
  class_subject_id uuid not null references class_subjects (id) on delete cascade,
  term_id uuid not null references terms (id) on delete cascade,
  learning_goal_id uuid not null references learning_goals (id) on delete cascade, -- TP yang diisi foto ini
  file_path text not null,
  status ocr_status not null default 'uploaded',
  provider text,
  raw_response jsonb,
  error_message text,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);
create table ocr_rows (
  id uuid primary key default gen_random_uuid(),
  upload_id uuid not null references ocr_uploads (id) on delete cascade,
  row_no smallint not null,
  raw_name text,
  raw_value text,
  matched_enrollment_id uuid references enrollments (id) on delete set null,
  nilai numeric(5, 2) check (nilai between 0 and 100),
  confidence numeric(4, 3),
  user_edited boolean not null default false,
  unique (upload_id, row_no)
);

-- Satu-satunya jalan OCR menjadi nilai: setelah pengguna mengonfirmasi tabel.
create or replace function confirm_ocr_upload(p_upload uuid) returns integer
language plpgsql security invoker as $$
declare
  v_goal uuid;
  v_status ocr_status;
  v_count integer;
begin
  select learning_goal_id, status into v_goal, v_status from ocr_uploads where id = p_upload for update;
  if v_status is null then raise exception 'Unggahan tidak ditemukan'; end if;
  if v_status <> 'needs_review' then
    raise exception 'Unggahan harus berstatus needs_review (sekarang: %)', v_status;
  end if;

  insert into formative_scores (enrollment_id, learning_goal_id, nilai)
  select r.matched_enrollment_id, v_goal, r.nilai
    from ocr_rows r
   where r.upload_id = p_upload and r.matched_enrollment_id is not null and r.nilai is not null
  on conflict (enrollment_id, learning_goal_id) do update set nilai = excluded.nilai;
  get diagnostics v_count = row_count;

  update ocr_uploads set status = 'confirmed', confirmed_at = now() where id = p_upload;
  return v_count;
end $$;

-- ---------- Backup, pengaturan, audit ---------------------------------
create table backup_runs (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('json_export', 'pg_dump')),
  file_path text,
  size_bytes bigint,
  status text not null default 'ok',
  note text,
  created_at timestamptz not null default now()
);
create table app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
create table audit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_id uuid,
  action text not null,
  old_data jsonb,
  new_data jsonb,
  user_id uuid default auth.uid(),
  at timestamptz not null default now()
);

create or replace function audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_row jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  insert into audit_log (table_name, row_id, action, old_data, new_data)
  values (tg_table_name, nullif(v_row ->> 'id', '')::uuid, tg_op,
          case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end);
  return null;
end $$;

create trigger audit_students         after insert or update or delete on students         for each row execute function audit_row();
create trigger audit_formative_scores after insert or update or delete on formative_scores for each row execute function audit_row();
create trigger audit_enrollments      after insert or update or delete on enrollments      for each row execute function audit_row();
create trigger audit_report_cards     after insert or update or delete on report_cards     for each row execute function audit_row();
create trigger audit_attendance       after insert or update or delete on attendance       for each row execute function audit_row();

-- ---------- Row Level Security: hanya admin ---------------------------
do $$
declare t text;
begin
  for t in select unnest(array[
    'app_admins','school_profile','academic_years','terms','teachers','classes','students','enrollments',
    'subjects','class_subjects','learning_goals','formative_scores','subject_results',
    'profile_dimensions','profile_subdimensions','kaih_habits','coco_setups','coco_assessments',
    'extracurriculars','extracurricular_descriptions','class_extracurriculars','extra_assessments',
    'attendance','teacher_note_options','report_cards','ocr_uploads','ocr_rows',
    'backup_runs','app_settings','audit_log'])
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())',
                   t || '_admin_all', t);
  end loop;
end $$;

-- ---------- Penyimpanan berkas (privat) -------------------------------
insert into storage.buckets (id, name, public) values
  ('student-photos', 'student-photos', false),
  ('ocr-uploads', 'ocr-uploads', false),
  ('school-assets', 'school-assets', false),
  ('backups', 'backups', false)
on conflict (id) do nothing;

create policy storage_admin_all on storage.objects for all to authenticated
  using (public.is_admin() and bucket_id in ('student-photos', 'ocr-uploads', 'school-assets', 'backups'))
  with check (public.is_admin() and bucket_id in ('student-photos', 'ocr-uploads', 'school-assets', 'backups'));

-- =====================================================================
-- SEED (dari Excel)
-- =====================================================================

-- Mapel dan frasa deskripsi seperti Excel (K8 diasumsikan disengaja)
insert into subjects (kode, nama_default, is_religion, phrase_high, phrase_low, sort_order) values
  ('PA',     'Pendidikan Agama dan Budi Pekerti', true,  'sangat menguasai dalam',      'perlu bimbingan dalam', 1),
  ('PKN',    'Pendidikan Pancasila',              false, 'sangat menguasai dalam',      'perlu bimbingan dalam', 2),
  ('BI',     'Bahasa Indonesia',                  false, 'menunjukkan penguasaan dalam','perlu bantuan dalam',   3),
  ('MAT',    'Matematika',                        false, 'menunjukkan penguasaan dalam','perlu bantuan dalam',   4),
  ('IPAS',   'Ilmu Pengetahuan Alam dan Sosial',  false, 'menunjukkan penguasaan dalam','perlu bantuan dalam',   5),
  ('MUSIK',  'Seni Musik',                        false, 'menunjukkan penguasaan dalam','perlu bantuan dalam',   6),
  ('TARI',   'Seni Tari',                         false, 'sangat menguasai dalam',      'perlu bimbingan dalam', 7),
  ('KRIYA',  'Seni Rupa',                         false, 'sangat menguasai dalam',      'perlu bimbingan dalam', 8),
  ('TEATER', 'Seni Teater',                       false, 'sangat menguasai dalam',      'perlu bimbingan dalam', 9),
  ('PJOK',   'Pendidikan Jasmani dan Olahraga',   false, 'sangat menguasai dalam',      'perlu bimbingan dalam', 10),
  ('BING',   'Bahasa Inggris',                    false, 'sangat menguasai dalam',      'perlu bimbingan dalam', 11),
  ('MULOK1', 'Muatan Lokal 1',                    false, 'sangat menguasai dalam',      'perlu bimbingan dalam', 12),
  ('MULOK2', 'Muatan Lokal 2',                    false, 'sangat menguasai dalam',      'perlu bimbingan dalam', 13);

-- Dimensi Profil Lulusan dan subdimensi (KOKURI N4:T11).
-- Catatan: "Pengambilan kepitisan" di Excel diperbaiki menjadi "pengambilan keputusan" (salah ketik jelas).
with d as (
  insert into profile_dimensions (nama, sort_order) values
    ('Keimanan dan Ketakwaan Terhadap Tuhan YME', 1), ('Kewargaan', 2), ('Penalaran Kritis', 3),
    ('Kreativitas', 4), ('Kolaborasi', 5), ('Kemandirian', 6), ('Kesehatan', 7), ('Komunikasi', 8)
  returning id, nama
)
insert into profile_subdimensions (dimension_id, nama, sort_order)
select d.id, s.nama, s.ord from d join (values
  ('Keimanan dan Ketakwaan Terhadap Tuhan YME', 'Hubungan dengan Tuhan YME', 1),
  ('Keimanan dan Ketakwaan Terhadap Tuhan YME', 'Hubungan dengan sesama manusia', 2),
  ('Keimanan dan Ketakwaan Terhadap Tuhan YME', 'Hubungan dengan lingkungan alam', 3),
  ('Kewargaan', 'Kewargaan lokal', 1), ('Kewargaan', 'kewargaan nasional', 2), ('Kewargaan', 'kewargaan global', 3),
  ('Penalaran Kritis', 'Penyampaian Argumentasi', 1), ('Penalaran Kritis', 'pengambilan keputusan', 2),
  ('Penalaran Kritis', 'penyelesaian masalah', 3),
  ('Kreativitas', 'gagasan baru', 1), ('Kreativitas', 'fleksibilitas berpikir', 2), ('Kreativitas', 'karya', 3),
  ('Kolaborasi', 'Peduli', 1), ('Kolaborasi', 'berbagi', 2), ('Kolaborasi', 'kerjasama', 3),
  ('Kemandirian', 'bertanggung jawab', 1), ('Kemandirian', 'kepemimpinan', 2), ('Kemandirian', 'pengembangan diri', 3),
  ('Kesehatan', 'hidup bersih dan sehat', 1), ('Kesehatan', 'kebugaran, kesehatan fisik dan mental', 2),
  ('Kesehatan', 'kesehatan lingkungan', 3),
  ('Komunikasi', 'menyimak', 1), ('Komunikasi', 'berbicara', 2), ('Komunikasi', 'membaca', 3), ('Komunikasi', 'menulis', 4)
) as s (dim, nama, ord) on s.dim = d.nama;

-- 7 kebiasaan KAIH (urutan seperti dropdown Excel)
insert into kaih_habits (nama, sort_order) values
  ('bangun pagi', 1), ('beribadah', 2), ('berolahraga', 3), ('gemar belajar', 4),
  ('makan sehat dan bergizi', 5), ('bermasyarakat', 6), ('tidur cepat', 7);

-- Saran guru baku (KOKURI AE6:AE10)
insert into teacher_note_options (teks, sort_order) values
  ('Banyak belajar di rumah', 1), ('Pertahankan prestasi yang telah dicapai', 2),
  ('Tingkatkan terus prestasimu', 3), ('Jangan banyak bermain', 4),
  ('Minta bimbingan untuk lancar membaca', 5);

-- Pengaturan cetak. paper menunggu konfirmasi K20 (acuan Excel = Letter, file menetapkan A4).
insert into app_settings (key, value) values
  ('print', '{"paper":"A4","scale":0.92,"font_body":"Pagella","font_title":"Archivo Black","font_alt":"Carlito","note":"K20 belum dikonfirmasi"}'::jsonb);
