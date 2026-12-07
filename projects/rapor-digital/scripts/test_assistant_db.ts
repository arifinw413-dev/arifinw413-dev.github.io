// Uji integrasi AI Assistant terhadap Supabase SUNGGUHAN (proyek Anda). Membuktikan bahwa perubahan nilai
// benar-benar tersimpan, tercatat di audit, dan bahwa pengamanan di database bekerja.
//
//   TEST_EMAIL=... TEST_PASSWORD=... node --env-file=.env.local --experimental-strip-types scripts/test_assistant_db.ts --yes
//
// PERINGATAN: skrip ini MENULIS data nyata sementara (mengubah satu nilai satu siswa pada satu TP lalu
// mengembalikannya). Catatan audit yang dibuatnya bersifat permanen (memang tidak bisa dihapus) dan akan
// tetap ada sebagai bukti uji. Jalankan hanya pada proyek Anda sendiri. Kata sandi tidak disimpan di berkas.
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const email = process.env.TEST_EMAIL, password = process.env.TEST_PASSWORD;
if (!url || !anon || !email || !password) {
  console.error('Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY (.env.local), serta TEST_EMAIL dan TEST_PASSWORD (variabel lingkungan, jangan disimpan).');
  process.exit(1);
}
if (!process.argv.includes('--yes')) {
  console.error('Skrip ini menulis data nyata sementara (lihat komentar di atas). Tambahkan --yes untuk melanjutkan.');
  process.exit(1);
}

const results: { name: string; ok: boolean; detail?: string }[] = [];
const check = (name: string, ok: boolean, detail?: string) => { results.push({ name, ok, detail }); console.log(`${ok ? 'LULUS ' : 'GAGAL '} ${name}${!ok && detail ? '  -> ' + detail : ''}`); };

const sb = createClient(url, anon, { auth: { persistSession: false } });
const signIn = await sb.auth.signInWithPassword({ email, password });
if (signIn.error) { console.error('Login gagal:', signIn.error.message); process.exit(1); }
const admin = (await sb.rpc('is_admin')).data === true;
check('akun yang dipakai adalah admin', admin);
if (!admin) process.exit(1);

// ---- pilih satu siswa, mapel, TP nyata
const { data: classes } = await sb.from('classes').select('id').order('created_at', { ascending: false }).limit(1);
const classId = classes?.[0]?.id as string | undefined;
const { data: terms } = await sb.from('terms').select('id,is_active').order('semester');
const termId = ((terms ?? []).find((t: { is_active: boolean }) => t.is_active) ?? (terms ?? [])[0])?.id as string | undefined;
const { data: subs } = await sb.from('class_subjects').select('id').eq('class_id', classId ?? '').eq('is_active', true).order('sort_order');
let target: { subjectId: string; goalId: string; enrollmentId: string } | null = null;
for (const s of (subs ?? []) as { id: string }[]) {
  const { data: g } = await sb.from('learning_goals').select('id').eq('class_subject_id', s.id).eq('term_id', termId ?? '').order('urutan').limit(1);
  const { data: e } = await sb.from('enrollments').select('id,students(is_active)').eq('class_id', classId ?? '').order('nomor_urut').limit(5);
  const en = ((e ?? []) as unknown as { id: string; students: { is_active: boolean } | null }[]).find((x) => x.students?.is_active);
  if (g?.[0] && en) { target = { subjectId: s.id, goalId: g[0].id, enrollmentId: en.id }; break; }
}
if (!classId || !termId || !target) { console.error('Butuh minimal satu kelas dengan mapel aktif, TP, dan siswa aktif (jalankan seed_dev.sql dan masukkan siswa ke kelas).'); process.exit(1); }
const T = target as NonNullable<typeof target>; // sudah dipastikan tidak null di atas

const readScore = async (): Promise<number | null> => {
  const { data } = await sb.from('formative_scores').select('nilai').eq('enrollment_id', T.enrollmentId).eq('learning_goal_id', T.goalId).maybeSingle();
  return data ? Number(data.nilai) : null;
};
const makePlan = async (items: object[], command: string): Promise<string> => {
  const { data, error } = await sb.from('assistant_plans').insert({
    class_id: classId, term_id: termId, class_subject_id: T.subjectId, kind: 'set_scores', command, summary: 'uji integrasi', items,
  }).select('id').single();
  if (error || !data) throw new Error('Gagal membuat rencana uji: ' + error?.message);
  return data.id as string;
};
const item = (oldValue: number | null, newValue: number) => ({ enrollmentId: T.enrollmentId, goalId: T.goalId, oldValue, newValue });
const apply = async (id: string) => (await sb.rpc('apply_assistant_plan', { p_plan: id })) as { data: { ok: boolean; changed?: number; error?: string } | null; error: { message: string } | null };

const original = await readScore();
const newVal: number = original === 77 ? 78 : 77; // selalu berbeda dari nilai sekarang

try {
  // 1. penerapan sah: tersimpan benar + audit lengkap
  const p1 = await makePlan([item(original, newVal)], 'uji integrasi: ubah satu nilai');
  const r1 = await apply(p1);
  check('penerapan sah berhasil (ok = true, changed = 1)', r1.data?.ok === true && r1.data.changed === 1, JSON.stringify(r1));
  check('nilai TERSIMPAN dengan benar di formative_scores', (await readScore()) === newVal, `diharapkan ${newVal}, ada ${await readScore()}`);
  const { data: aud } = await sb.from('assistant_score_audit').select('*').eq('plan_id', p1);
  const a = aud?.[0];
  check('audit tercatat: sumber AI Assistant, siswa, mapel, TP, nilai lama dan baru, pengguna, waktu',
    aud?.length === 1 && a.source === 'ai_assistant' && Number(a.new_value) === newVal && (original === null ? a.old_value === null : Number(a.old_value) === original)
    && a.student_name && a.subject_name && a.tp_urutan >= 1 && a.changed_by_email === email && !!a.changed_at, JSON.stringify(a));
  const { data: st1 } = await sb.from('assistant_plans').select('status,applied_at').eq('id', p1).single();
  check('status rencana menjadi applied', st1?.status === 'applied' && !!st1.applied_at);

  // 2. tidak bisa diterapkan dua kali
  const r2 = await apply(p1);
  check('rencana yang sudah diterapkan ditolak', r2.data?.ok === false);
  check('nilai tidak berubah oleh penerapan kedua', (await readScore()) === newVal);

  // 3. nilai berubah sejak pratinjau -> ditolak seluruhnya
  const stale = 5; // newVal selalu 77 atau 78, jadi 5 pasti berbeda dari nilai sekarang
  const p3 = await makePlan([item(stale, 90)], 'uji integrasi: pratinjau kedaluwarsa');
  const r3 = await apply(p3);
  check('pratinjau yang nilai lamanya sudah tidak cocok ditolak', r3.data?.ok === false && /berubah/i.test(r3.data.error ?? ''), JSON.stringify(r3));
  check('nilai tidak berubah oleh rencana yang ditolak', (await readScore()) === newVal);

  // 4. di luar rentang -> ditolak oleh database walau rencana dibuat dengan paksa
  const p4 = await makePlan([item(newVal, 101)], 'uji integrasi: di luar rentang');
  const r4 = await apply(p4);
  check('nilai 101 ditolak database', r4.data?.ok === false, JSON.stringify(r4));
  check('nilai tidak berubah oleh nilai di luar rentang', (await readScore()) === newVal);

  // 5. audit tidak bisa diubah, dihapus, atau dipalsukan lewat API
  const aid = a?.id as number;
  const upd = await sb.from('assistant_score_audit').update({ new_value: 1 }).eq('id', aid);
  const del = await sb.from('assistant_score_audit').delete().eq('id', aid);
  const ins = await sb.from('assistant_score_audit').insert({ changed_by: signIn.data.user.id, plan_id: p1, enrollment_id: T.enrollmentId, student_name: 'palsu', class_subject_id: T.subjectId, subject_name: 'palsu', goal_id: T.goalId, tp_urutan: 1, new_value: 1 });
  check('audit TIDAK bisa diubah lewat API', !!upd.error);
  check('audit TIDAK bisa dihapus lewat API', !!del.error);
  check('audit TIDAK bisa dipalsukan lewat API', !!ins.error);
  const { data: still } = await sb.from('assistant_score_audit').select('new_value').eq('id', aid).single();
  check('isi audit tetap utuh', Number(still?.new_value) === newVal);

  // 6. isi rencana tidak bisa diedit setelah dibuat (hanya status/error)
  const p6 = await makePlan([item(newVal, 60)], 'uji integrasi: edit rencana');
  const edit = await sb.from('assistant_plans').update({ items: [item(newVal, 99)] }).eq('id', p6);
  check('isi rencana TIDAK bisa diedit setelah dibuat', !!edit.error);
  await sb.from('assistant_plans').update({ status: 'cancelled' }).eq('id', p6);
  const r6 = await apply(p6);
  check('rencana yang dibatalkan tidak bisa diterapkan', r6.data?.ok === false && (await readScore()) === newVal);

  // 7. pengguna tanpa login tidak bisa memanggil fungsi penerapan
  const anonClient = createClient(url, anon, { auth: { persistSession: false } });
  const ra = await anonClient.rpc('apply_assistant_plan', { p_plan: p1 });
  check('tanpa login: fungsi penerapan ditolak', !!ra.error);
  const rt = await anonClient.from('assistant_plans').select('id').limit(1);
  check('tanpa login: rencana tidak bisa dibaca', !!rt.error || (rt.data ?? []).length === 0);
} finally {
  // kembalikan nilai asli
  if (original === null) await sb.from('formative_scores').delete().eq('enrollment_id', T.enrollmentId).eq('learning_goal_id', T.goalId);
  else await sb.from('formative_scores').upsert({ enrollment_id: T.enrollmentId, learning_goal_id: T.goalId, nilai: original }, { onConflict: 'enrollment_id,learning_goal_id' });
  console.log(`\nNilai dikembalikan ke ${original ?? '(kosong)'}. Catatan audit uji tetap ada (sengaja permanen). Buka Rekap > Hitung ulang semua bila ingin menyegarkan hasil mapel.`);
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} lulus${failed ? `, ${failed} GAGAL` : ''}.`);
process.exit(failed ? 2 : 0);
