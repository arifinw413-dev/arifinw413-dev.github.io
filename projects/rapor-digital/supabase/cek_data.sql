-- Jalankan di SQL Editor pada proyek Supabase YANG SAMA dengan alamat di halaman /diagnosa.
-- Hasil: jumlah baris tiap tabel menurut database (tanpa aturan keamanan) dan daftar admin.

select 'subjects' as tabel, count(*) as jumlah from subjects
union all select 'academic_years', count(*) from academic_years
union all select 'terms', count(*) from terms
union all select 'classes', count(*) from classes
union all select 'class_subjects', count(*) from class_subjects
union all select 'learning_goals', count(*) from learning_goals
union all select 'students', count(*) from students
union all select 'enrollments', count(*) from enrollments
union all select 'app_admins', count(*) from app_admins;

-- Pengguna login dan apakah sudah menjadi admin (kolom admin harus 'ya' untuk akun yang Anda pakai):
select u.email, case when a.user_id is null then 'BELUM' else 'ya' end as admin
from auth.users u left join app_admins a on a.user_id = u.id
order by u.created_at;

-- Izin tabel untuk pengguna login. Setiap tabel aplikasi harus muncul di sini (kecuali app_admins, yang
-- sengaja tanpa izin). Bila daftar ini kosong, jalankan supabase/migrations/0004_grants.sql.
select table_name, string_agg(privilege_type, ', ' order by privilege_type) as izin_authenticated
from information_schema.role_table_grants
where grantee = 'authenticated' and table_schema = 'public'
group by table_name order by table_name;

-- Bila tabel ada tetapi aplikasi menampilkan galat "schema cache", muat ulang cache skema:
-- notify pgrst, 'reload schema';
