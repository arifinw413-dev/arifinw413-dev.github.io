-- AI Assistant: riwayat percakapan, rencana perubahan nilai (pratinjau), dan audit perubahan yang tidak bisa diubah.
-- Jalankan SETELAH 0001 sampai 0004. Aman diulang? TIDAK (membuat tabel); jalankan sekali.
--
-- Prinsip:
--  * AI tidak punya akses database. Server membuat "rencana" terstruktur; hanya fungsi apply_assistant_plan
--    (dipanggil setelah pengguna menekan "Terapkan Perubahan") yang menulis ke formative_scores.
--  * Perubahan nilai memakai tabel dan aturan yang sama dengan input manual (formative_scores, CHECK 0-100,
--    pemeriksaan sekelas, trigger audit_log). Tidak ada mekanisme nilai baru.
--  * Audit (assistant_score_audit) hanya bisa DIBACA lewat API; tidak bisa ditulis, diubah, atau dihapus oleh
--    pengguna, apalagi oleh AI. Isinya hanya diisi oleh fungsi di bawah.

-- ---------------------------------------------------------------- tabel
create table assistant_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) <= 4000),
  payload jsonb,                       -- balasan terstruktur (tabel, pratinjau, pilihan)
  context jsonb,                       -- halaman/kelas/mapel saat pesan dikirim
  created_at timestamptz not null default now()
);
create index assistant_messages_user_time on assistant_messages (user_id, created_at desc);

create table assistant_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  class_id uuid not null references classes (id) on delete cascade,
  term_id uuid not null references terms (id) on delete cascade,
  class_subject_id uuid not null references class_subjects (id) on delete cascade,
  kind text not null check (kind in ('set_scores', 'adjust_scores')),
  status text not null default 'pending' check (status in ('pending', 'applied', 'cancelled', 'expired', 'failed')),
  command text not null check (char_length(command) <= 500),   -- kalimat asli pengguna
  summary text not null,
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 100),
  error text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 minutes'),
  applied_at timestamptz
);
create index assistant_plans_user_time on assistant_plans (user_id, created_at desc);

-- Catatan audit: salinan mandiri (tanpa kunci asing) agar tetap utuh walau siswa/kelas dihapus.
create table assistant_score_audit (
  id bigint generated always as identity primary key,
  changed_at timestamptz not null default now(),
  changed_by uuid not null,
  changed_by_email text,
  source text not null default 'ai_assistant' check (source = 'ai_assistant'),
  plan_id uuid not null,
  command text,
  enrollment_id uuid not null,
  student_name text not null,
  class_subject_id uuid not null,
  subject_name text not null,
  goal_id uuid not null,
  tp_urutan smallint not null,
  old_value numeric(5, 2),
  new_value numeric(5, 2) not null
);
create index assistant_score_audit_time on assistant_score_audit (changed_at desc);

create or replace function prevent_audit_change() returns trigger
language plpgsql as $$
begin
  raise exception 'Catatan audit tidak dapat diubah atau dihapus';
end $$;
create trigger assistant_score_audit_no_update_delete before update or delete on assistant_score_audit
  for each row execute function prevent_audit_change();
create trigger assistant_score_audit_no_truncate before truncate on assistant_score_audit
  for each statement execute function prevent_audit_change();

-- ---------------------------------------------------------------- RLS
alter table assistant_messages enable row level security;
alter table assistant_plans enable row level security;
alter table assistant_score_audit enable row level security;

create policy assistant_messages_own on assistant_messages for all to authenticated
  using (public.is_admin() and user_id = auth.uid()) with check (public.is_admin() and user_id = auth.uid());
create policy assistant_plans_own on assistant_plans for all to authenticated
  using (public.is_admin() and user_id = auth.uid()) with check (public.is_admin() and user_id = auth.uid());
create policy assistant_score_audit_read on assistant_score_audit for select to authenticated
  using (public.is_admin());   -- sengaja tidak ada kebijakan insert/update/delete

-- ---------------------------------------------------------------- penerapan atomik
-- Satu-satunya jalan AI Assistant mengubah nilai. SECURITY DEFINER agar pengguna tidak perlu hak tulis ke tabel
-- audit; karena itu SEMUA pemeriksaan hak dilakukan di dalam fungsi (admin, pemilik rencana, status, kedaluwarsa).
-- Kegagalan bisnis dikembalikan sebagai {ok:false,error} (status rencana tetap tercatat); kesalahan tak terduga
-- membatalkan seluruh transaksi, jadi tidak pernah ada perubahan separuh jalan.
create or replace function apply_assistant_plan(p_plan uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_plan assistant_plans%rowtype;
  v_item jsonb;
  v_enr uuid; v_goal uuid; v_new numeric; v_old numeric; v_cur numeric;
  v_name text; v_subject text; v_tp smallint; v_email text;
  v_pairs integer;
  v_count integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang boleh menerapkan perubahan nilai' using errcode = '42501';
  end if;

  select * into v_plan from assistant_plans where id = p_plan and user_id = auth.uid() for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Rencana perubahan tidak ditemukan.');
  end if;
  if v_plan.status <> 'pending' then
    return jsonb_build_object('ok', false, 'error', format('Rencana ini sudah berstatus %s dan tidak bisa diterapkan lagi.', v_plan.status));
  end if;
  if v_plan.expires_at < now() then
    update assistant_plans set status = 'expired' where id = p_plan;
    return jsonb_build_object('ok', false, 'error', 'Pratinjau sudah kedaluwarsa. Ketik perintahnya lagi.');
  end if;

  select count(*) into v_pairs from (
    select distinct i->>'enrollmentId', i->>'goalId' from jsonb_array_elements(v_plan.items) i
  ) t;
  if v_pairs <> jsonb_array_length(v_plan.items) then
    update assistant_plans set status = 'failed', error = 'Rencana memuat siswa yang sama dua kali' where id = p_plan;
    return jsonb_build_object('ok', false, 'error', 'Rencana memuat siswa yang sama dua kali.');
  end if;

  -- 1) VALIDASI ULANG SEMUA ITEM (belum ada yang ditulis)
  for v_item in select * from jsonb_array_elements(v_plan.items) loop
    v_enr := (v_item->>'enrollmentId')::uuid;
    v_goal := (v_item->>'goalId')::uuid;
    v_new := (v_item->>'newValue')::numeric;
    v_old := nullif(v_item->>'oldValue', '')::numeric;

    if v_new is null or v_new < 0 or v_new > 100 or v_new <> round(v_new, 2) then
      update assistant_plans set status = 'failed', error = 'Nilai di luar rentang 0 sampai 100' where id = p_plan;
      return jsonb_build_object('ok', false, 'error', 'Ada nilai di luar rentang 0 sampai 100.');
    end if;

    perform 1 from learning_goals g
     where g.id = v_goal and g.class_subject_id = v_plan.class_subject_id and g.term_id = v_plan.term_id;
    if not found then
      update assistant_plans set status = 'failed', error = 'TP tidak sesuai dengan mapel/semester' where id = p_plan;
      return jsonb_build_object('ok', false, 'error', 'TP tidak sesuai dengan mata pelajaran atau semester rencana.');
    end if;

    perform 1 from enrollments e
      join students s on s.id = e.student_id
      join class_subjects cs on cs.class_id = e.class_id
     where e.id = v_enr and cs.id = v_plan.class_subject_id and s.is_active;
    if not found then
      update assistant_plans set status = 'failed', error = 'Siswa tidak terdaftar aktif di kelas' where id = p_plan;
      return jsonb_build_object('ok', false, 'error', 'Ada siswa yang tidak terdaftar aktif di kelas ini.');
    end if;

    -- nilai sekarang harus masih sama dengan yang dilihat pengguna di pratinjau
    select f.nilai into v_cur from formative_scores f where f.enrollment_id = v_enr and f.learning_goal_id = v_goal for update;
    if v_cur is distinct from v_old then
      update assistant_plans set status = 'failed', error = 'Nilai berubah sejak pratinjau' where id = p_plan;
      return jsonb_build_object('ok', false, 'error', 'Ada nilai yang berubah sejak pratinjau dibuat. Ketik perintahnya lagi agar pratinjau diperbarui.');
    end if;
  end loop;

  -- 2) TERAPKAN dan catat audit
  select u.email into v_email from auth.users u where u.id = auth.uid();
  for v_item in select * from jsonb_array_elements(v_plan.items) loop
    v_enr := (v_item->>'enrollmentId')::uuid;
    v_goal := (v_item->>'goalId')::uuid;
    v_new := (v_item->>'newValue')::numeric;
    v_old := nullif(v_item->>'oldValue', '')::numeric;

    select s.nama into v_name from enrollments e join students s on s.id = e.student_id where e.id = v_enr;
    select cs.nama_tampil into v_subject from class_subjects cs where cs.id = v_plan.class_subject_id;
    select g.urutan into v_tp from learning_goals g where g.id = v_goal;

    insert into formative_scores (enrollment_id, learning_goal_id, nilai) values (v_enr, v_goal, v_new)
    on conflict (enrollment_id, learning_goal_id) do update set nilai = excluded.nilai;

    insert into assistant_score_audit (changed_by, changed_by_email, plan_id, command, enrollment_id, student_name,
                                       class_subject_id, subject_name, goal_id, tp_urutan, old_value, new_value)
    values (auth.uid(), v_email, p_plan, v_plan.command, v_enr, v_name,
            v_plan.class_subject_id, v_subject, v_goal, v_tp, v_old, v_new);
    v_count := v_count + 1;
  end loop;

  update assistant_plans set status = 'applied', applied_at = now(), error = null where id = p_plan;
  return jsonb_build_object('ok', true, 'changed', v_count);
end $$;

-- ---------------------------------------------------------------- izin Data API (lihat 0004: tabel baru tidak otomatis terbuka)
-- Hak minimum untuk pengguna login. Rencana: boleh dibuat dan dibatalkan (hanya kolom status/error yang bisa
-- diubah), tidak bisa diedit isinya. Audit: hanya baca.
grant select, insert, delete on table public.assistant_messages to authenticated;
grant select, insert on table public.assistant_plans to authenticated;
grant update (status, error) on table public.assistant_plans to authenticated;
grant select on table public.assistant_score_audit to authenticated;

grant execute on function public.apply_assistant_plan(uuid) to authenticated;
revoke execute on function public.apply_assistant_plan(uuid) from public, anon;

notify pgrst, 'reload schema';
