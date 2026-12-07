-- =====================================================================
-- Rapor Digital SD - Fitur AI Assistant
-- Menyimpan riwayat percakapan, pratinjau perubahan (konfirmasi wajib),
-- dan catatan audit perubahan nilai yang tidak dapat diubah.
-- =====================================================================

-- ---------- Riwayat percakapan AI ------------------------------------
create table ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  class_id uuid references classes (id) on delete set null,
  term_id uuid references terms (id) on delete set null,
  class_subject_id uuid references class_subjects (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ai_conversations_user_idx on ai_conversations (user_id, updated_at desc);
create trigger ai_conversations_updated before update on ai_conversations
  for each row execute function set_updated_at();

create table ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references ai_conversations (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index ai_messages_conv_idx on ai_messages (conversation_id, created_at asc);

-- ---------- Proposal perubahan nilai (gerbang konfirmasi wajib) ------
create table ai_change_proposals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  conversation_id uuid references ai_conversations (id) on delete set null,
  class_id uuid not null references classes (id) on delete cascade,
  term_id uuid not null references terms (id) on delete cascade,
  class_subject_id uuid not null references class_subjects (id) on delete cascade,
  learning_goal_id uuid not null references learning_goals (id) on delete cascade,
  instruction text not null,
  items jsonb not null,
  status text not null default 'pending' check (status in ('pending', 'applied', 'cancelled', 'failed', 'expired')),
  error_message text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index ai_change_proposals_user_idx on ai_change_proposals (user_id, created_at desc);

-- ---------- Audit perubahan nilai dari AI Assistant (immutable) ------
create table ai_score_audits (
  id bigint generated always as identity primary key,
  changed_at timestamptz not null default now(),
  user_id uuid not null default auth.uid(),
  user_email text,
  proposal_id uuid references ai_change_proposals (id) on delete set null,
  enrollment_id uuid not null references enrollments (id) on delete cascade,
  student_name text not null,
  class_subject_id uuid not null references class_subjects (id) on delete cascade,
  subject_name text not null,
  learning_goal_id uuid not null references learning_goals (id) on delete cascade,
  tp_urutan smallint not null,
  old_score numeric(5, 2),
  new_score numeric(5, 2),
  source text not null default 'AI Assistant' check (source = 'AI Assistant')
);
create index ai_score_audits_changed_idx on ai_score_audits (changed_at desc);
create index ai_score_audits_enr_idx on ai_score_audits (enrollment_id, learning_goal_id);

-- Audit tidak boleh diubah atau dihapus (termasuk lewat SQL atau percakapan AI).
create or replace function prevent_ai_audit_mutation() returns trigger
language plpgsql as $$
begin
  raise exception 'Catatan audit perubahan nilai AI Assistant tidak dapat diubah atau dihapus';
end $$;

create trigger ai_score_audits_immutable
  before update or delete on ai_score_audits
  for each row execute function prevent_ai_audit_mutation();

-- ---------- Row Level Security: hanya admin ---------------------------
alter table public.ai_conversations enable row level security;
create policy ai_conversations_admin_all on public.ai_conversations
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

alter table public.ai_messages enable row level security;
create policy ai_messages_admin_all on public.ai_messages
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

alter table public.ai_change_proposals enable row level security;
create policy ai_change_proposals_admin_all on public.ai_change_proposals
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

alter table public.ai_score_audits enable row level security;
create policy ai_score_audits_admin_select on public.ai_score_audits
  for select to authenticated
  using (public.is_admin());
create policy ai_score_audits_admin_insert on public.ai_score_audits
  for insert to authenticated
  with check (public.is_admin());
