import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isUuid } from '@/lib/scores/parse.ts';
import { needsManualDescription, religionSubjectName } from '@/lib/results/religion.ts';
import { resetAutoDescriptions, saveManualDescriptions, saveManualTopics } from '../actions';

type SP = { kelas?: string; smt?: string; simpan?: string };
type Res = {
  class_subject_id: string; nilai_akhir: number | null; deskripsi_tinggi: string | null; deskripsi_rendah: string | null;
  manual_topik_tinggi: string | null; manual_topik_rendah: string | null; sumber_deskripsi: 'auto' | 'manual';
};

export default async function SiswaRekapPage({ params, searchParams }: { params: Promise<{ enrollmentId: string }>; searchParams: Promise<SP> }) {
  const { enrollmentId } = await params;
  const sp = await searchParams;
  if (!isUuid(enrollmentId) || !isUuid(sp.kelas) || !isUuid(sp.smt)) return notFound();
  const classId = sp.kelas, termId = sp.smt;
  const supabase = await createClient();

  const [
    { data: enr },
    { data: cls },
    { data: subs },
    { data: res },
  ] = await Promise.all([
    supabase.from('enrollments').select('id,students(nama,agama)').eq('id', enrollmentId).eq('class_id', classId).maybeSingle(),
    supabase.from('classes').select('pa_teacher_religion').eq('id', classId).maybeSingle(),
    supabase.from('class_subjects').select('id,nama_tampil,subjects(is_religion)').eq('class_id', classId).eq('is_active', true).order('sort_order'),
    supabase.from('subject_results')
      .select('class_subject_id,nilai_akhir,deskripsi_tinggi,deskripsi_rendah,manual_topik_tinggi,manual_topik_rendah,sumber_deskripsi')
      .eq('enrollment_id', enrollmentId).eq('term_id', termId),
  ]);
  const st = (enr as unknown as { students: { nama: string; agama: string | null } | null } | null)?.students;
  if (!enr || !st) return notFound();
  const teacherReligion = (cls as { pa_teacher_religion: string } | null)?.pa_teacher_religion ?? 'Islam';
  const subjects = (subs ?? []) as unknown as { id: string; nama_tampil: string; subjects: { is_religion: boolean } | null }[];
  const byId = new Map(((res ?? []) as Res[]).map((r) => [r.class_subject_id, r]));
  const back = `/rekap?${new URLSearchParams({ kelas: classId, smt: termId })}`;

  return (
    <main>
      <header className="flex items-center gap-3 border-b border-stone-200 bg-white p-4">
        <Link href={back} aria-label="Kembali ke rekap" className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-stone-300">‹</Link>
        <h1 className="flex-1 truncate text-xl font-bold">{st.nama}</h1>
        <Link href={`/rekap/${enrollmentId}/rapor?${new URLSearchParams({ kelas: classId, smt: termId })}`}
          className="flex min-h-10 shrink-0 items-center rounded-xl bg-teal-700 px-3 text-sm font-semibold text-white hover:bg-teal-800">
          Print Rapor
        </Link>
      </header>
      {sp.simpan === 'ok' && <p role="status" className="m-4 rounded-xl bg-teal-50 p-3 text-sm text-teal-900">Topik tersimpan dan kalimat diperbarui.</p>}
      {sp.simpan === 'gagal' && <p role="alert" className="m-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">Gagal menyimpan. Coba lagi.</p>}
      <ul className="flex flex-col gap-3 p-4">
        {subjects.map((s) => {
          const r = byId.get(s.id);
          const isReligion = !!s.subjects?.is_religion;
          const manual = isReligion && needsManualDescription(st.agama, teacherReligion);
          return (
            <li key={s.id} className="rounded-2xl border border-stone-200 bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-semibold">{isReligion ? religionSubjectName(st.agama) : s.nama_tampil}</h2>
                <span className="text-2xl font-bold">{r?.nilai_akhir ?? <span className="text-stone-500">–</span>}</span>
              </div>
              {manual && !st.agama && <p className="mt-1 text-xs text-amber-900">Agama siswa belum diisi di data siswa.</p>}
              <p className="mt-2 text-sm leading-snug">{r?.deskripsi_tinggi ?? <span className="text-stone-600">{manual ? 'Isi topik di bawah.' : 'Belum ada nilai.'}</span>}</p>
              <p className="mt-2 text-sm leading-snug">{r?.deskripsi_rendah ?? <span className="text-stone-600">{manual ? 'Isi topik di bawah.' : 'Belum ada nilai.'}</span>}</p>
              {manual && (
                <form action={saveManualTopics.bind(null, { enrollmentId, classSubjectId: s.id, termId, classId })} className="mt-3 flex flex-col gap-2 border-t border-stone-200 pt-3">
                  <p className="text-xs text-stone-600">Agama siswa ({st.agama ?? 'kosong'}) berbeda dari agama guru ({teacherReligion}); ketik topiknya.</p>
                  <label className="flex flex-col gap-1 text-sm">Topik yang dikuasai
                    <input name="topik_tinggi" defaultValue={r?.manual_topik_tinggi ?? ''} maxLength={200} className="min-h-12 rounded-xl border border-stone-300 px-3 text-base" />
                  </label>
                  <label className="flex flex-col gap-1 text-sm">Topik yang perlu bimbingan
                    <input name="topik_rendah" defaultValue={r?.manual_topik_rendah ?? ''} maxLength={200} className="min-h-12 rounded-xl border border-stone-300 px-3 text-base" />
                  </label>
                  <button className="min-h-12 rounded-xl bg-teal-700 font-semibold text-white">Simpan topik</button>
                </form>
              )}
              {!manual && (
                <details className="mt-3 border-t border-stone-200 pt-2 text-sm text-stone-700">
                  <summary className="cursor-pointer font-medium text-teal-800 hover:underline">
                    {r?.sumber_deskripsi === 'manual' ? 'Edit Deskripsi Manual (Aktif)' : 'Edit Deskripsi Manual'}
                  </summary>
                  <form action={saveManualDescriptions.bind(null, { enrollmentId, classSubjectId: s.id, termId, classId })} className="mt-3 flex flex-col gap-2">
                    <label className="flex flex-col gap-1 text-xs font-medium text-stone-600">
                      Capaian Tertinggi
                      <textarea
                        name="deskripsi_tinggi"
                        defaultValue={r?.deskripsi_tinggi ?? ''}
                        rows={2}
                        className="rounded-xl border border-stone-300 p-2 text-sm text-stone-900"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-medium text-stone-600">
                      Capaian Terendah (Perlu Bimbingan)
                      <textarea
                        name="deskripsi_rendah"
                        defaultValue={r?.deskripsi_rendah ?? ''}
                        rows={2}
                        className="rounded-xl border border-stone-300 p-2 text-sm text-stone-900"
                      />
                    </label>
                    <div className="flex gap-2">
                      <button type="submit" className="min-h-10 flex-1 rounded-xl bg-teal-700 text-xs font-semibold text-white hover:bg-teal-800">
                        Simpan Perubahan
                      </button>
                      {r?.sumber_deskripsi === 'manual' && (
                        <button
                          type="submit"
                          formAction={resetAutoDescriptions.bind(null, { enrollmentId, classSubjectId: s.id, termId, classId })}
                          className="min-h-10 rounded-xl border border-stone-300 px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                        >
                          Reset Otomatis
                        </button>
                      )}
                    </div>
                  </form>
                </details>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
