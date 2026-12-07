// Implementasi AssistantRepo di atas Supabase. Berjalan di server dengan sesi pengguna yang login, jadi RLS
// (hanya admin) tetap berlaku untuk semua kueri. AI tidak pernah menyentuh berkas ini.
import type { SupabaseClient } from '@supabase/supabase-js';
import { describeQueryError } from '../../diagnose.ts';
import { fetchAllPages, indexScores, pickOrFirst, type ScoreRow } from '../../scores/grid.ts';
import { isUuid } from '../../scores/parse.ts';
import { refreshResults } from '../../results/server/refresh';
import type { AssistantRepo } from '../orchestrator.ts';
import type { GoalInfo, RosterStudent, ScoreIndex } from '../types.ts';

export function createRepo(supabase: SupabaseClient): AssistantRepo {
  return {
    async resolveContext(ids) {
      const { data: classes, error } = await supabase.from('classes')
        .select('id,nama_tampil,academic_year_id,academic_years(label)').order('created_at', { ascending: false });
      if (error) return { ok: false, error: `Gagal memuat kelas: ${describeQueryError(error)}` };
      const list = (classes ?? []) as unknown as { id: string; nama_tampil: string; academic_year_id: string; academic_years: { label: string } | null }[];
      if (list.length === 0) return { ok: false, error: 'Belum ada kelas.' };
      if (ids.classId && !list.some((c) => c.id === ids.classId)) return { ok: false, error: 'Kelas pada halaman ini tidak valid.' };
      const cls = pickOrFirst(list, ids.classId)!;

      const { data: terms, error: tErr } = await supabase.from('terms').select('id,semester,is_active').eq('academic_year_id', cls.academic_year_id).order('semester');
      if (tErr) return { ok: false, error: `Gagal memuat semester: ${describeQueryError(tErr)}` };
      const termList = (terms ?? []) as { id: string; semester: number; is_active: boolean }[];
      if (ids.termId && !termList.some((t) => t.id === ids.termId)) return { ok: false, error: 'Semester pada halaman ini tidak valid.' };
      const term = termList.find((t) => t.id === ids.termId) ?? termList.find((t) => t.is_active) ?? termList[0];
      if (!term) return { ok: false, error: 'Kelas ini belum punya semester.' };

      const { data: subs, error: sErr } = await supabase.from('class_subjects').select('id,nama_tampil').eq('class_id', cls.id).eq('is_active', true).order('sort_order');
      if (sErr) return { ok: false, error: `Gagal memuat mata pelajaran: ${describeQueryError(sErr)}` };
      return {
        ok: true,
        ctx: {
          classId: cls.id, className: cls.nama_tampil, yearLabel: cls.academic_years?.label ?? '',
          termId: term.id, semester: term.semester,
          subjects: ((subs ?? []) as { id: string; nama_tampil: string }[]).map((s) => ({ id: s.id, nama: s.nama_tampil })),
        },
      };
    },

    async loadGoals(classSubjectId, termId): Promise<GoalInfo[]> {
      const { data } = await supabase.from('learning_goals').select('id,urutan,teks').eq('class_subject_id', classSubjectId).eq('term_id', termId).order('urutan');
      return (data ?? []) as GoalInfo[];
    },

    async loadRoster(classId): Promise<RosterStudent[]> {
      const { data } = await supabase.from('enrollments').select('id,nomor_urut,students(nama,is_active)').eq('class_id', classId).order('nomor_urut');
      return ((data ?? []) as unknown as { id: string; nomor_urut: number; students: { nama: string; is_active: boolean } | null }[])
        .filter((e) => e.students?.is_active).map((e) => ({ id: e.id, nomor: e.nomor_urut, nama: e.students!.nama }));
    },

    async loadScores(enrollmentIds, goalIds): Promise<ScoreIndex> {
      const out: ScoreIndex = {};
      if (goalIds.length === 0) return out;
      for (let i = 0; i < enrollmentIds.length; i += 25) {
        const chunk = enrollmentIds.slice(i, i + 25);
        const { rows, ok } = await fetchAllPages<ScoreRow>((from, to) =>
          supabase.from('formative_scores').select('enrollment_id,learning_goal_id,nilai').in('enrollment_id', chunk).in('learning_goal_id', goalIds).range(from, to));
        // Jawaban dari data yang tidak lengkap lebih buruk daripada tidak menjawab: hentikan.
        if (!ok) throw new Error('Gagal memuat nilai secara lengkap');
        Object.assign(out, indexScores(rows));
      }
      return out;
    },

    async savePlan(p) {
      const { data, error } = await supabase.from('assistant_plans').insert({
        class_id: p.classId, term_id: p.termId, class_subject_id: p.classSubjectId, kind: p.kind,
        command: p.command.slice(0, 500), summary: p.summary, items: p.items,
      }).select('id,expires_at').single();
      if (error || !data) throw new Error(`Gagal menyimpan rencana perubahan: ${error ? `${error.code ?? ''} ${error.message}` : 'data kosong'}`);
      return { id: data.id as string, expiresAt: data.expires_at as string };
    },

    async applyPlan(planId) {
      if (!isUuid(planId)) return { ok: false, error: 'Rencana tidak valid.' };
      const { data: plan } = await supabase.from('assistant_plans').select('class_id,term_id,class_subject_id').eq('id', planId).maybeSingle();
      const { data, error } = await supabase.rpc('apply_assistant_plan', { p_plan: planId });
      if (error) {
        // Galat tak terduga membatalkan seluruh transaksi di database: tidak ada nilai yang berubah.
        if (error.code === '42501') return { ok: false, error: 'Hanya admin yang boleh menerapkan perubahan nilai.' };
        await supabase.from('assistant_plans').update({ status: 'failed', error: 'Galat database' }).eq('id', planId).eq('status', 'pending');
        return { ok: false, error: 'Terjadi kesalahan di database.' };
      }
      const r = data as { ok?: boolean; changed?: number; error?: string } | null;
      if (!r || r.ok !== true) return { ok: false, error: r?.error ?? 'Rencana tidak dapat diterapkan.' };
      if (plan) { // hasil mapel dihitung ulang seperti pada input manual; kegagalan di sini tidak membatalkan nilai
        try {
          const rr = await refreshResults(supabase, { classId: plan.class_id, termId: plan.term_id, classSubjectId: plan.class_subject_id });
          if (!rr.ok) console.error('refreshResults setelah AI Assistant gagal:', rr.error);
        } catch (e) { console.error('refreshResults error:', e); }
      }
      return { ok: true, changed: r.changed ?? 0 };
    },

    async cancelPlan(planId) {
      if (!isUuid(planId)) return { ok: false };
      const { data, error } = await supabase.from('assistant_plans').update({ status: 'cancelled' }).eq('id', planId).eq('status', 'pending').select('id');
      return { ok: !error && (data?.length ?? 0) === 1 };
    },
  };
}
