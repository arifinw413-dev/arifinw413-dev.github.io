'use server';

import { createClient } from '@/lib/supabase/server';
import { isUuid, parseScoreInput } from '@/lib/scores/parse.ts';
import { refreshResults } from '@/lib/results/server/refresh';

export type SaveResult = { ok: true; value: number | null } | { ok: false; error: string };

/**
 * Menyimpan satu nilai TP. Kosong = menghapus nilai. Nilai diperiksa ulang di server;
 * database (RLS, CHECK, dan pemeriksaan kelas) adalah lapis pengaman terakhir.
 */
/** Menyegarkan hasil mapel siswa ini. Kegagalan tidak membatalkan nilai; tombol Hitung ulang di Rekap memperbaikinya. */
async function refreshAfterSave(supabase: Awaited<ReturnType<typeof createClient>>, enrollmentId: string, goalId: string) {
  try {
    const { data: g } = await supabase.from('learning_goals')
      .select('class_subject_id,term_id,class_subjects(class_id)').eq('id', goalId).maybeSingle();
    const cs = g?.class_subjects as unknown as { class_id: string } | null;
    if (!g || !cs) return;
    const r = await refreshResults(supabase, { classId: cs.class_id, termId: g.term_id, classSubjectId: g.class_subject_id, enrollmentId });
    if (!r.ok) console.error('refreshResults gagal:', r.error);
  } catch (err) {
    console.error('refreshResults error:', err);
  }
}

export async function saveScore(enrollmentId: string, goalId: string, raw: string): Promise<SaveResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Sesi berakhir. Masuk kembali.' };
  if (!isUuid(enrollmentId) || !isUuid(goalId)) return { ok: false, error: 'Data siswa atau TP tidak valid.' };

  const parsed = parseScoreInput(raw);
  if (parsed.kind === 'error') return { ok: false, error: parsed.message };

  if (parsed.kind === 'empty') {
    const { error } = await supabase.from('formative_scores').delete()
      .eq('enrollment_id', enrollmentId).eq('learning_goal_id', goalId);
    if (error) return { ok: false, error: 'Gagal menghapus nilai.' };
    await refreshAfterSave(supabase, enrollmentId, goalId);
    return { ok: true, value: null };
  }

  const { data, error } = await supabase.from('formative_scores')
    .upsert({ enrollment_id: enrollmentId, learning_goal_id: goalId, nilai: parsed.value },
      { onConflict: 'enrollment_id,learning_goal_id' })
    .select('nilai');
  if (error) {
    if (error.code === '23514') return { ok: false, error: 'Nilai harus antara 0 dan 100.' };
    if (error.message?.includes('berbeda kelas')) return { ok: false, error: 'Siswa dan TP ini tidak sekelas.' };
    return { ok: false, error: 'Gagal menyimpan. Coba lagi.' };
  }
  if (!data || data.length === 0) return { ok: false, error: 'Tidak diizinkan menyimpan nilai.' };
  await refreshAfterSave(supabase, enrollmentId, goalId);
  return { ok: true, value: parsed.value };
}
