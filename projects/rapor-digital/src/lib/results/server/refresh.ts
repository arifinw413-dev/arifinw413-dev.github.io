// Menghitung ulang dan menyimpan subject_results. Satu-satunya tempat yang menyentuh database untuk hasil nilai.
// Aturan hitung ada di plan.ts (murni, teruji); berkas ini hanya memuat data dan menyimpan hasil.
import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchAllPages, type ScoreRow } from '@/lib/scores/grid.ts';
import { buildResultRows, manualKey, type PlanInput } from '../plan.ts';

export type RefreshScope = { classId: string; termId: string; classSubjectId?: string; enrollmentId?: string };
export type RefreshResult = { ok: boolean; count: number; error?: string };

const fail = (error: string): RefreshResult => ({ ok: false, count: 0, error });

export async function refreshResults(supabase: SupabaseClient, scope: RefreshScope): Promise<RefreshResult> {
  const { data: cls, error: e1 } = await supabase.from('classes').select('pa_teacher_religion').eq('id', scope.classId).maybeSingle();
  if (e1 || !cls) return fail('Kelas tidak ditemukan');

  let subQ = supabase.from('class_subjects')
    .select('id,phrase_high,phrase_low,subjects(is_religion,phrase_high,phrase_low)')
    .eq('class_id', scope.classId).eq('is_active', true);
  if (scope.classSubjectId) subQ = subQ.eq('id', scope.classSubjectId);
  const { data: subs, error: e2 } = await subQ;
  if (e2) return fail('Gagal memuat mata pelajaran');
  type SubRow = { id: string; phrase_high: string | null; phrase_low: string | null; subjects: { is_religion: boolean; phrase_high: string; phrase_low: string } | null };
  const subjects = ((subs ?? []) as unknown as SubRow[]).filter((s) => s.subjects).map((s) => ({
    classSubjectId: s.id,
    isReligion: s.subjects!.is_religion,
    phraseHigh: s.phrase_high ?? s.subjects!.phrase_high,
    phraseLow: s.phrase_low ?? s.subjects!.phrase_low,
  }));
  if (subjects.length === 0) return { ok: true, count: 0 };

  let enrQ = supabase.from('enrollments').select('id,students(nama,agama,is_active)').eq('class_id', scope.classId);
  if (scope.enrollmentId) enrQ = enrQ.eq('id', scope.enrollmentId);
  const { data: enr, error: e3 } = await enrQ;
  if (e3) return fail('Gagal memuat siswa');
  const enrollments = ((enr ?? []) as unknown as { id: string; students: { nama: string; agama: string | null; is_active: boolean } | null }[])
    .filter((e) => e.students?.is_active).map((e) => ({ id: e.id, nama: e.students!.nama, agama: e.students!.agama }));
  if (enrollments.length === 0) return { ok: true, count: 0 };

  const { data: goals, error: e4 } = await supabase.from('learning_goals').select('id,class_subject_id,urutan,teks')
    .in('class_subject_id', subjects.map((s) => s.classSubjectId)).eq('term_id', scope.termId);
  if (e4) return fail('Gagal memuat TP');

  // Nilai dimuat per kelompok siswa (kueri tidak memuat ratusan id TP sekaligus).
  const goalSet = new Set(((goals ?? []) as { id: string }[]).map((g) => g.id));
  const scores: PlanInput['scores'] = [];
  for (let i = 0; i < enrollments.length; i += 25) {
    const ids = enrollments.slice(i, i + 25).map((e) => e.id);
    const { rows, ok } = await fetchAllPages<ScoreRow>((from, to) =>
      supabase.from('formative_scores').select('enrollment_id,learning_goal_id,nilai').in('enrollment_id', ids).range(from, to));
    if (!ok) return fail('Gagal memuat nilai secara lengkap; hasil tidak disimpan');
    for (const r of rows) if (goalSet.has(r.learning_goal_id)) scores.push({ enrollmentId: r.enrollment_id, goalId: r.learning_goal_id, nilai: Number(r.nilai) });
  }

  const { data: man, error: e5 } = await supabase.from('subject_results')
    .select('enrollment_id,class_subject_id,manual_topik_tinggi,manual_topik_rendah,deskripsi_tinggi,deskripsi_rendah')
    .eq('term_id', scope.termId).eq('sumber_deskripsi', 'manual').in('enrollment_id', enrollments.slice(0, 200).map((e) => e.id));
  if (e5) return fail('Gagal memuat topik manual');
  const manual: PlanInput['manual'] = {};
  for (const m of (man ?? []) as {
    enrollment_id: string; class_subject_id: string;
    manual_topik_tinggi: string | null; manual_topik_rendah: string | null;
    deskripsi_tinggi: string | null; deskripsi_rendah: string | null;
  }[]) {
    manual[manualKey(m.enrollment_id, m.class_subject_id)] = {
      tinggi: m.manual_topik_tinggi,
      rendah: m.manual_topik_rendah,
      deskripsiTinggi: m.deskripsi_tinggi,
      deskripsiRendah: m.deskripsi_rendah,
    };
  }

  const rows = buildResultRows({
    termId: scope.termId,
    teacherReligion: (cls as { pa_teacher_religion: string }).pa_teacher_religion,
    subjects,
    goals: ((goals ?? []) as { id: string; class_subject_id: string; urutan: number; teks: string }[])
      .map((g) => ({ id: g.id, classSubjectId: g.class_subject_id, urutan: g.urutan, teks: g.teks })),
    enrollments, scores, manual,
  }).map((r) => ({ ...r, computed_at: new Date().toISOString() }));

  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await supabase.from('subject_results').upsert(rows.slice(i, i + 200), { onConflict: 'enrollment_id,class_subject_id,term_id' });
    if (error) return { ok: false, count: i, error: 'Gagal menyimpan hasil' };
  }
  return { ok: true, count: rows.length };
}
