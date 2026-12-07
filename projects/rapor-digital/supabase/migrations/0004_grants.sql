-- Izin Data API untuk tabel aplikasi (jalankan SETELAH 0001 sampai 0003; aman diulang).
--
-- Latar belakang: sejak 30 Mei 2026 (proyek baru) dan 30 Oktober 2026 (proyek lama), Supabase tidak lagi
-- otomatis membuka tabel baru di schema public ke Data API. Tanpa GRANT eksplisit, semua kueri aplikasi
-- gagal dengan galat 42501 "permission denied for table ...", walau login dan RLS sudah benar.
-- Referensi: supabase.com/changelog (breaking change: tables not exposed to Data API automatically).
--
-- Prinsip hak minimum:
--   - hanya peran `authenticated` (pengguna yang login); `anon` TIDAK diberi akses apa pun
--   - Row Level Security tetap berlaku: yang login pun hanya bisa membaca/menulis bila terdaftar di app_admins
--   - app_admins sengaja tidak diberi izin: tidak ada yang bisa mengangkat dirinya jadi admin lewat API
--   - audit_log hanya bisa dibaca (diisi oleh trigger berhak penuh), tidak bisa diubah atau dihapus lewat API
--   - tabel baru di masa depan TIDAK otomatis terbuka: tambahkan GRANT pada migrasi yang membuatnya

grant select, insert, update, delete on table
  public.school_profile,
  public.academic_years,
  public.terms,
  public.teachers,
  public.classes,
  public.students,
  public.enrollments,
  public.subjects,
  public.class_subjects,
  public.learning_goals,
  public.formative_scores,
  public.subject_results,
  public.profile_dimensions,
  public.profile_subdimensions,
  public.kaih_habits,
  public.coco_setups,
  public.coco_assessments,
  public.extracurriculars,
  public.extracurricular_descriptions,
  public.class_extracurriculars,
  public.extra_assessments,
  public.attendance,
  public.teacher_note_options,
  public.report_cards,
  public.ocr_uploads,
  public.ocr_rows,
  public.backup_runs,
  public.app_settings
  to authenticated;

grant select on table public.audit_log to authenticated;

-- Fungsi yang dipanggil aplikasi lewat rpc() dan oleh kebijakan RLS
grant execute on function public.is_admin() to authenticated;
grant execute on function public.confirm_ocr_upload(uuid) to authenticated;
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.confirm_ocr_upload(uuid) from public, anon;

-- Memuat ulang cache skema API agar perubahan izin langsung terlihat
notify pgrst, 'reload schema';
