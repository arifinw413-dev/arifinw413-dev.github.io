-- Tahap 7: pemeriksaan hasil OCR. Aturan inti: hasil foto TIDAK PERNAH masuk ke nilai tanpa diperiksa pengguna.
alter table ocr_rows
  add column needs_check boolean not null default true,   -- aman secara bawaan: dianggap perlu diperiksa
  add column skipped boolean not null default false,       -- pengguna memilih mengabaikan baris ini
  add column reasons text[] not null default '{}';         -- alasan perlu dicek, untuk ditampilkan

-- Satu siswa hanya boleh dipakai satu baris per unggahan (mencegah dua nilai untuk siswa yang sama).
create unique index ocr_rows_one_row_per_student on ocr_rows (upload_id, matched_enrollment_id)
  where matched_enrollment_id is not null;

-- Gerbang di database: baris "perlu dicek" hanya ikut tersimpan bila pengguna sudah menyentuhnya
-- (user_edited). Fungsi menolak seluruh konfirmasi bila masih ada baris yang belum beres.
create or replace function confirm_ocr_upload(p_upload uuid) returns integer
language plpgsql security invoker as $$
declare
  v_goal uuid;
  v_status ocr_status;
  v_unresolved integer;
  v_count integer;
begin
  select learning_goal_id, status into v_goal, v_status from ocr_uploads where id = p_upload for update;
  if v_status is null then raise exception 'Unggahan tidak ditemukan'; end if;
  if v_status <> 'needs_review' then
    raise exception 'Unggahan harus berstatus needs_review (sekarang: %)', v_status;
  end if;

  select count(*) into v_unresolved from ocr_rows r
   where r.upload_id = p_upload and not r.skipped
     and (r.matched_enrollment_id is null or r.nilai is null or (r.needs_check and not r.user_edited));
  if v_unresolved > 0 then
    raise exception 'Masih ada % baris yang belum diperiksa', v_unresolved;
  end if;

  insert into formative_scores (enrollment_id, learning_goal_id, nilai)
  select r.matched_enrollment_id, v_goal, r.nilai
    from ocr_rows r
   where r.upload_id = p_upload and not r.skipped and r.matched_enrollment_id is not null and r.nilai is not null
  on conflict (enrollment_id, learning_goal_id) do update set nilai = excluded.nilai;
  get diagnostics v_count = row_count;

  update ocr_uploads set status = 'confirmed', confirmed_at = now() where id = p_upload;
  return v_count;
end $$;
