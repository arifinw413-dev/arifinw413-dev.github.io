// Menyusun baris subject_results untuk satu kelas dan semester. Murni: tanpa database, mudah diuji.
import { computeAuto, sentence, type GoalScore } from './describe.ts';
import { needsManualDescription } from './religion.ts';

export type PlanInput = {
  termId: string;
  teacherReligion: string; // classes.pa_teacher_religion
  subjects: { classSubjectId: string; isReligion: boolean; phraseHigh: string; phraseLow: string }[];
  goals: { id: string; classSubjectId: string; urutan: number; teks: string }[];
  enrollments: { id: string; nama: string; agama: string | null }[];
  scores: { enrollmentId: string; goalId: string; nilai: number }[];
  /** topik/deskripsi manual yang sudah tersimpan: kunci "enrollmentId|classSubjectId" */
  manual: Record<string, { tinggi: string | null; rendah: string | null; deskripsiTinggi?: string | null; deskripsiRendah?: string | null }>;
};

export type ResultRow = {
  enrollment_id: string;
  class_subject_id: string;
  term_id: string;
  nilai_mentah: number | null;
  nilai_akhir: number | null;
  tp_tertinggi_id: string | null;
  tp_terendah_id: string | null;
  deskripsi_tinggi: string | null;
  deskripsi_rendah: string | null;
  sumber_deskripsi: 'auto' | 'manual';
  manual_topik_tinggi: string | null;
  manual_topik_rendah: string | null;
};

export const manualKey = (enrollmentId: string, classSubjectId: string) => `${enrollmentId}|${classSubjectId}`;

export function buildResultRows(p: PlanInput): ResultRow[] {
  const goalsBySubject = new Map<string, PlanInput['goals']>();
  for (const g of p.goals) goalsBySubject.set(g.classSubjectId, [...(goalsBySubject.get(g.classSubjectId) ?? []), g]);
  const score = new Map<string, number>();
  for (const s of p.scores) score.set(`${s.enrollmentId}|${s.goalId}`, s.nilai);

  const rows: ResultRow[] = [];
  for (const e of p.enrollments) {
    for (const sub of p.subjects) {
      const goals: GoalScore[] = (goalsBySubject.get(sub.classSubjectId) ?? []).map((g) => ({
        goalId: g.id, urutan: g.urutan, teks: g.teks, nilai: score.get(`${e.id}|${g.id}`) ?? null,
      }));
      const auto = computeAuto({ nama: e.nama, goals, phraseHigh: sub.phraseHigh, phraseLow: sub.phraseLow });
      const religionManual = sub.isReligion && needsManualDescription(e.agama, p.teacherReligion);
      const saved = p.manual[manualKey(e.id, sub.classSubjectId)];
      const customTextManual = !religionManual && !!saved && (saved.deskripsiTinggi !== undefined || saved.deskripsiRendah !== undefined);
      const manual = religionManual || customTextManual;
      rows.push({
        enrollment_id: e.id,
        class_subject_id: sub.classSubjectId,
        term_id: p.termId,
        nilai_mentah: auto.nilaiMentah,
        nilai_akhir: auto.nilaiAkhir,
        tp_tertinggi_id: manual ? null : auto.tpTertinggiId,
        tp_terendah_id: manual ? null : auto.tpTerendahId,
        deskripsi_tinggi: religionManual ? sentence(e.nama, sub.phraseHigh, saved?.tinggi) : customTextManual ? (saved?.deskripsiTinggi ?? null) : auto.deskripsiTinggi,
        deskripsi_rendah: religionManual ? sentence(e.nama, sub.phraseLow, saved?.rendah) : customTextManual ? (saved?.deskripsiRendah ?? null) : auto.deskripsiRendah,
        sumber_deskripsi: manual ? 'manual' : 'auto',
        manual_topik_tinggi: religionManual ? saved?.tinggi?.trim() || null : null,
        manual_topik_rendah: religionManual ? saved?.rendah?.trim() || null : null,
      });
    }
  }
  return rows;
}
