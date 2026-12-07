import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('../supabase/migrations/0005_assistant.sql', import.meta.url), 'utf8');
const code = sql.replace(/--[^\n]*/g, '');
const body = code.slice(code.indexOf('create or replace function apply_assistant_plan'), code.indexOf('end $$;', code.indexOf('create or replace function apply_assistant_plan')) + 7);

test('0005: tiga tabel baru, semuanya RLS aktif dan terbatas pada admin', () => {
  assert.deepEqual([...code.matchAll(/create table (\w+)/g)].map((m) => m[1]).sort(), ['assistant_messages', 'assistant_plans', 'assistant_score_audit']);
  for (const t of ['assistant_messages', 'assistant_plans', 'assistant_score_audit']) assert.match(code, new RegExp(`alter table ${t} enable row level security`));
  assert.equal((code.match(/using \(public\.is_admin\(\)/g) ?? []).length, 3);
});

test('0005: audit tidak bisa ditulis, diubah, atau dihapus lewat API; ada trigger penjaga', () => {
  assert.doesNotMatch(code, /grant[^;]*(insert|update|delete|all)[^;]*assistant_score_audit/i);
  assert.match(code, /grant select on table public\.assistant_score_audit to authenticated;/);
  assert.doesNotMatch(code, /create policy[^;]*on assistant_score_audit for (insert|update|delete|all)/);
  assert.match(code, /before update or delete on assistant_score_audit/);
  assert.match(code, /before truncate on assistant_score_audit/);
  assert.match(code, /check \(source = 'ai_assistant'\)/);
  assert.doesNotMatch(code, /assistant_score_audit[^;]*references/i); // salinan mandiri, tidak terhapus berantai
});

test('0005: rencana tidak bisa diedit isinya lewat API (hanya status/error)', () => {
  assert.match(code, /grant select, insert on table public\.assistant_plans to authenticated;/);
  assert.match(code, /grant update \(status, error\) on table public\.assistant_plans to authenticated;/);
  assert.doesNotMatch(code, /grant[^;]*\bdelete\b[^;]*assistant_plans/);
  assert.match(code, /jsonb_array_length\(items\) between 1 and 100/);
});

test('0005: tidak ada GRANT ke anon; fungsi hanya untuk pengguna login', () => {
  assert.ok(!/to[^;]*\banon\b/.test(code.replace(/revoke[^;]*;/g, '')));
  assert.match(code, /grant execute on function public\.apply_assistant_plan\(uuid\) to authenticated;/);
  assert.match(code, /revoke execute on function public\.apply_assistant_plan\(uuid\) from public, anon;/);
});

test('apply_assistant_plan: pemeriksaan hak, pemilik, status, kedaluwarsa', () => {
  assert.match(body, /security definer set search_path = public, pg_temp/);
  assert.match(body, /if not public\.is_admin\(\) then[\s\S]*?errcode = '42501'/);
  assert.match(body, /where id = p_plan and user_id = auth\.uid\(\) for update/);
  assert.match(body, /v_plan\.status <> 'pending'/);
  assert.match(body, /v_plan\.expires_at < now\(\)/);
});

test('apply_assistant_plan: validasi ulang SEMUA item sebelum menulis apa pun', () => {
  const iVal = body.indexOf('v_cur is distinct from v_old');            // pemeriksaan terakhir di putaran validasi
  const iWrite = body.indexOf('insert into formative_scores');
  const iLoop2 = body.lastIndexOf('for v_item in select * from jsonb_array_elements');
  assert.ok(iVal > 0 && iWrite > 0, 'penanda harus ditemukan di kode (bukan di komentar)');
  assert.ok(iVal < iLoop2 && iLoop2 < iWrite, 'seluruh validasi harus selesai sebelum putaran penulisan dimulai');
  assert.match(body, /v_new < 0 or v_new > 100 or v_new <> round\(v_new, 2\)/);
  assert.match(body, /g\.class_subject_id = v_plan\.class_subject_id and g\.term_id = v_plan\.term_id/);
  assert.match(body, /cs\.id = v_plan\.class_subject_id and s\.is_active/);
  assert.match(body, /v_cur is distinct from v_old/);
  assert.match(body, /for update;/); // kunci baris nilai saat diperiksa
  assert.match(body, /select distinct i->>'enrollmentId', i->>'goalId'/); // tanpa item ganda
});

test('apply_assistant_plan: menulis ke tabel nilai yang sama dengan input manual, mencatat audit, tanpa SQL dinamis', () => {
  assert.match(body, /insert into formative_scores \(enrollment_id, learning_goal_id, nilai\)/);
  assert.match(body, /on conflict \(enrollment_id, learning_goal_id\) do update/);
  assert.match(body, /insert into assistant_score_audit/);
  assert.match(body, /old_value, new_value\)/);
  assert.match(body, /auth\.uid\(\), v_email, p_plan, v_plan\.command/);
  assert.doesNotMatch(body, /\bexecute\b\s+(format|'|\w+\s*\|\|)/i); // tidak menjalankan SQL rakitan
  assert.doesNotMatch(body, /\bdelete\b\s+from\s+formative_scores/i); // tidak pernah menghapus nilai
  assert.match(body, /update assistant_plans set status = 'applied'/);
});

test('apply_assistant_plan: kegagalan bisnis dikembalikan, bukan dilempar, supaya status rencana tersimpan', () => {
  assert.ok((body.match(/return jsonb_build_object\('ok', false/g) ?? []).length >= 8);
  assert.equal((body.match(/raise exception/g) ?? []).length, 1); // hanya pelanggaran hak yang melempar
});
