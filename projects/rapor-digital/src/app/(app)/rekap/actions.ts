'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isUuid } from '@/lib/scores/parse.ts';
import { refreshResults } from '@/lib/results/server/refresh';

async function requireUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  return supabase;
}

/** Hitung ulang semua hasil satu kelas dan semester. */
export async function recomputeAll(classId: string, termId: string) {
  const supabase = await requireUser();
  const ok = isUuid(classId) && isUuid(termId) && (await refreshResults(supabase, { classId, termId })).ok;
  revalidatePath('/rekap');
  redirect(`/rekap?${new URLSearchParams({ kelas: classId, smt: termId, hitung: ok ? 'ok' : 'gagal' })}`);
}

/** Pendidikan Agama siswa beda agama: simpan topik ketikan guru lalu bangun kalimat (K9). */
export async function saveManualTopics(ctx: { enrollmentId: string; classSubjectId: string; termId: string; classId: string }, fd: FormData) {
  const supabase = await requireUser();
  const { enrollmentId, classSubjectId, termId, classId } = ctx;
  const back = (q: string) => redirect(`/rekap/${enrollmentId}?${new URLSearchParams({ kelas: classId, smt: termId, simpan: q })}`);
  if (![enrollmentId, classSubjectId, termId, classId].every(isUuid)) return back('gagal');

  const clip = (v: FormDataEntryValue | null) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 200) || null;
  const { error } = await supabase.from('subject_results').upsert({
    enrollment_id: enrollmentId, class_subject_id: classSubjectId, term_id: termId, sumber_deskripsi: 'manual',
    manual_topik_tinggi: clip(fd.get('topik_tinggi')), manual_topik_rendah: clip(fd.get('topik_rendah')),
  }, { onConflict: 'enrollment_id,class_subject_id,term_id' });
  if (error) return back('gagal');
  const r = await refreshResults(supabase, { classId, termId, classSubjectId, enrollmentId });
  revalidatePath('/rekap');
  return back(r.ok ? 'ok' : 'gagal');
}

/** Edit deskripsi capaian kompetensi secara manual per siswa dan mapel. */
export async function saveManualDescriptions(ctx: { enrollmentId: string; classSubjectId: string; termId: string; classId: string }, fd: FormData) {
  const supabase = await requireUser();
  const { enrollmentId, classSubjectId, termId, classId } = ctx;
  const back = (q: string) => redirect(`/rekap/${enrollmentId}?${new URLSearchParams({ kelas: classId, smt: termId, simpan: q })}`);
  if (![enrollmentId, classSubjectId, termId, classId].every(isUuid)) return back('gagal');

  const clean = (v: FormDataEntryValue | null) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 1000) || null;
  const { error } = await supabase.from('subject_results').upsert({
    enrollment_id: enrollmentId,
    class_subject_id: classSubjectId,
    term_id: termId,
    sumber_deskripsi: 'manual',
    deskripsi_tinggi: clean(fd.get('deskripsi_tinggi')),
    deskripsi_rendah: clean(fd.get('deskripsi_rendah')),
    manual_topik_tinggi: null,
    manual_topik_rendah: null,
    computed_at: new Date().toISOString(),
  }, { onConflict: 'enrollment_id,class_subject_id,term_id' });
  if (error) return back('gagal');
  revalidatePath(`/rekap/${enrollmentId}`);
  revalidatePath(`/rekap/${enrollmentId}/rapor`);
  return back('ok');
}

/** Kembalikan deskripsi mapel ke mode otomatis berdasarkan nilai TP. */
export async function resetAutoDescriptions(ctx: { enrollmentId: string; classSubjectId: string; termId: string; classId: string }) {
  const supabase = await requireUser();
  const { enrollmentId, classSubjectId, termId, classId } = ctx;
  const back = (q: string) => redirect(`/rekap/${enrollmentId}?${new URLSearchParams({ kelas: classId, smt: termId, simpan: q })}`);
  if (![enrollmentId, classSubjectId, termId, classId].every(isUuid)) return back('gagal');

  const { error } = await supabase.from('subject_results')
    .update({ sumber_deskripsi: 'auto', manual_topik_tinggi: null, manual_topik_rendah: null })
    .eq('enrollment_id', enrollmentId)
    .eq('class_subject_id', classSubjectId)
    .eq('term_id', termId);
  if (error) return back('gagal');

  const r = await refreshResults(supabase, { classId, termId, classSubjectId, enrollmentId });
  revalidatePath(`/rekap/${enrollmentId}`);
  revalidatePath(`/rekap/${enrollmentId}/rapor`);
  return back(r.ok ? 'ok' : 'gagal');
}
