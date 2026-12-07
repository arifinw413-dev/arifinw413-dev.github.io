// Memuat konteks halaman aktif (kelas, tahun ajaran, semester, mapel, TP, daftar siswa, nilai)
// dari Supabase untuk dipakai AI Assistant di server.

import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchAllPages, indexScores, pickOrFirst, type ScoreRow } from '@/lib/scores/grid.ts';
import type { AiResolvedContext, GoalInfo, SubjectInfo } from '@/lib/ai/engine.ts';
import type { ClassRosterStudent } from '@/lib/ai/students.ts';

export type PageContextInput = {
  pathname?: string;
  kelas?: string | null;
  smt?: string | null;
  mapel?: string | null;
  tp?: string | null;
};

export async function resolveAiContext(
  supabase: SupabaseClient,
  input: PageContextInput,
): Promise<AiResolvedContext> {
  const pathname = input.pathname ?? '/';
  const empty: AiResolvedContext = {
    pathname,
    classId: null,
    classLabel: '',
    academicYearLabel: '',
    termId: null,
    semester: null,
    classSubjectId: null,
    subjectName: null,
    activeGoal: null,
    goals: [],
    subjects: [],
    roster: [],
    scores: {},
  };

  const { data: classes, error: classesErr } = await supabase
    .from('classes')
    .select('id,nama_tampil,academic_year_id,academic_years(label)')
    .order('created_at', { ascending: false });

  if (classesErr || !classes || classes.length === 0) return empty;

  type ClassRow = {
    id: string;
    nama_tampil: string;
    academic_year_id: string;
    academic_years: { label: string } | null;
  };
  const cls = pickOrFirst(classes as unknown as ClassRow[], input.kelas);
  if (!cls) return empty;

  const { data: termsData } = await supabase
    .from('terms')
    .select('id,semester,is_active')
    .eq('academic_year_id', cls.academic_year_id)
    .order('semester');
  const terms = (termsData ?? []) as { id: string; semester: number; is_active: boolean }[];
  const term = terms.find((t) => t.id === input.smt) ?? terms.find((t) => t.is_active) ?? terms[0] ?? null;

  const { data: subsData } = await supabase
    .from('class_subjects')
    .select('id,nama_tampil')
    .eq('class_id', cls.id)
    .eq('is_active', true)
    .order('sort_order');
  const subjects: SubjectInfo[] = ((subsData ?? []) as { id: string; nama_tampil: string }[]).map((s) => ({
    id: s.id,
    namaTampil: s.nama_tampil,
  }));
  const activeSub = pickOrFirst(subjects, input.mapel) ?? null;

  let goals: GoalInfo[] = [];
  if (activeSub && term) {
    const { data: goalData } = await supabase
      .from('learning_goals')
      .select('id,urutan,teks')
      .eq('class_subject_id', activeSub.id)
      .eq('term_id', term.id)
      .order('urutan');
    goals = (goalData ?? []) as GoalInfo[];
  }

  // Pada halaman Nilai (/nilai), TP pertama dipilih otomatis bila param tp kosong.
  // Pada halaman lain (/rekap, /siswa), TP aktif hanya ada bila disebut eksplisit di URL.
  const isNilaiPage = pathname.startsWith('/nilai');
  const activeGoal = isNilaiPage
    ? (pickOrFirst(goals, input.tp) ?? null)
    : (goals.find((g) => g.id === input.tp) ?? null);

  const { data: enrData } = await supabase
    .from('enrollments')
    .select('id,nomor_urut,students(nama,is_active)')
    .eq('class_id', cls.id)
    .order('nomor_urut');

  const roster: ClassRosterStudent[] = ((enrData ?? []) as unknown as {
    id: string;
    nomor_urut: number;
    students: { nama: string; is_active: boolean } | null;
  }[])
    .filter((e) => e.students?.is_active)
    .map((e) => ({
      enrollmentId: e.id,
      nomorUrut: e.nomor_urut,
      nama: e.students!.nama,
    }));

  let scores: Record<string, Record<string, number>> = {};
  if (goals.length > 0 && roster.length > 0) {
    const goalIds = goals.map((g) => g.id);
    const { rows } = await fetchAllPages<ScoreRow>((from, to) =>
      supabase
        .from('formative_scores')
        .select('enrollment_id,learning_goal_id,nilai')
        .in('learning_goal_id', goalIds)
        .range(from, to),
    );
    scores = indexScores(rows);
  }

  return {
    pathname,
    classId: cls.id,
    classLabel: cls.nama_tampil,
    academicYearLabel: cls.academic_years?.label ?? '',
    termId: term?.id ?? null,
    semester: term?.semester ?? null,
    classSubjectId: activeSub?.id ?? null,
    subjectName: activeSub?.namaTampil ?? null,
    activeGoal,
    goals,
    subjects,
    roster,
    scores,
  };
}
