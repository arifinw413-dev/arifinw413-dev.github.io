import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { fetchAllPages, pickOrFirst } from '@/lib/scores/grid.ts';
import { rankDescending, totalOf } from '@/lib/results/rank.ts';
import { describeQueryError } from '@/lib/diagnose.ts';
import { recomputeAll } from './actions';

type SP = { kelas?: string; smt?: string; hitung?: string };

export default async function RekapPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const [
    { data: classes, error: classesError },
    { data: authUser },
  ] = await Promise.all([
    supabase.from('classes').select('id,nama_tampil,academic_year_id,academic_years(label)').order('created_at', { ascending: false }),
    supabase.auth.getUser(),
  ]);
  const classList = (classes ?? []) as unknown as { id: string; nama_tampil: string; academic_year_id: string; academic_years: { label: string } | null }[];
  const cls = pickOrFirst(classList, sp.kelas);
  if (classesError) return <main><h1 className="p-4 text-xl font-bold">Rekap nilai</h1><p role="alert" className="m-4 rounded-2xl bg-red-50 p-4 text-sm leading-relaxed text-red-900">Gagal memuat kelas: {describeQueryError(classesError)} <Link href="/diagnosa" className="font-semibold underline">Buka diagnosa data</Link></p></main>;
  if (!cls) return <main><h1 className="p-4 text-xl font-bold">Rekap nilai</h1><p className="m-4 text-sm">Belum ada kelas. <Link href="/diagnosa" className="font-semibold underline">Buka diagnosa data</Link>.</p></main>;

  const [
    { data: terms },
    { data: subs },
    { data: enr },
  ] = await Promise.all([
    supabase.from('terms').select('id,semester,is_active').eq('academic_year_id', cls.academic_year_id).order('semester'),
    supabase.from('class_subjects').select('id,nama_tampil').eq('class_id', cls.id).eq('is_active', true).order('sort_order'),
    supabase.from('enrollments').select('id,nomor_urut,students(nama,is_active)').eq('class_id', cls.id).order('nomor_urut'),
  ]);
  const termList = (terms ?? []) as { id: string; semester: number; is_active: boolean }[];
  const term = termList.find((t) => t.id === sp.smt) ?? termList.find((t) => t.is_active) ?? termList[0];

  const head = (
    <header className="sticky top-0 z-10 flex flex-col gap-3 border-b border-stone-200 bg-white p-4">
      <h1 className="text-xl font-bold">Rekap nilai</h1>
      <form className="flex gap-2" role="search">
        <select name="kelas" defaultValue={cls.id} aria-label="Kelas" className="min-h-12 flex-1 rounded-xl border border-stone-300 bg-white px-3">
          {classList.map((c) => <option key={c.id} value={c.id}>Kelas {c.nama_tampil} ({c.academic_years?.label})</option>)}
        </select>
        <select name="smt" defaultValue={term?.id} aria-label="Semester" className="min-h-12 rounded-xl border border-stone-300 bg-white px-3">
          {termList.map((t) => <option key={t.id} value={t.id}>Smt {t.semester}</option>)}
        </select>
        <button className="min-h-12 rounded-xl border border-stone-300 px-3 text-sm">Tampilkan</button>
      </form>
    </header>
  );
  if (!term) return <main>{head}<p className="m-4 text-sm">Kelas ini belum punya semester.</p></main>;

  const subjects = (subs ?? []) as { id: string; nama_tampil: string }[];
  const students = ((enr ?? []) as unknown as { id: string; nomor_urut: number; students: { nama: string; is_active: boolean } | null }[]).filter((e) => e.students?.is_active);

  const ids = students.map((s) => s.id);
  const results = new Map<string, number | null>();
  let loadedOk = true;
  for (let i = 0; i < ids.length; i += 25) {
    const chunk = ids.slice(i, i + 25);
    const { rows, ok } = await fetchAllPages<{ enrollment_id: string; class_subject_id: string; nilai_akhir: number | null }>((from, to) =>
      supabase.from('subject_results').select('enrollment_id,class_subject_id,nilai_akhir').eq('term_id', term.id).in('enrollment_id', chunk).range(from, to));
    if (!ok) loadedOk = false;
    for (const r of rows) results.set(`${r.enrollment_id}|${r.class_subject_id}`, r.nilai_akhir);
  }

  const activeIds = new Set(subjects.map((s) => s.id));
  const totals = students.map((s) => totalOf(subjects.map((sub) => results.get(`${s.id}|${sub.id}`) ?? null)));
  const ranks = rankDescending(totals);
  const anyResult = [...results.keys()].some((k) => activeIds.has(k.split('|')[1]));
  const q = (e: string) => `/rekap/${e}?${new URLSearchParams({ kelas: cls.id, smt: term.id })}`;
  const qRapor = (e: string) => `/rekap/${e}/rapor?${new URLSearchParams({ kelas: cls.id, smt: term.id })}`;

  return (
    <main>
      {head}
      <div className="flex flex-col gap-2 p-4">
        {sp.hitung === 'ok' && <p role="status" className="rounded-xl bg-teal-50 p-3 text-sm text-teal-900">Hasil berhasil dihitung ulang.</p>}
        {sp.hitung === 'gagal' && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">Penghitungan ulang gagal. Coba lagi.</p>}
        {!loadedOk && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Sebagian hasil tidak berhasil dimuat. Jumlah dan peringkat bisa kurang tepat; muat ulang halaman.</p>}
        {!anyResult && students.length > 0 && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Belum ada hasil tersimpan. Tekan “Hitung ulang semua” untuk memproses nilai yang sudah diisi.</p>}
        <form action={recomputeAll.bind(null, cls.id, term.id)}>
          <button className="min-h-12 w-full rounded-xl border border-teal-700 font-semibold text-teal-700">Hitung ulang semua</button>
        </form>
        <p className="text-xs text-stone-600">Nilai akhir tiap mapel = rata-rata semua TP, dibulatkan. Jumlah = jumlah nilai akhir mapel aktif. Peringkat: nilai sama = peringkat sama.</p>
      </div>
      {students.length === 0 ? <p className="m-4 text-sm">Belum ada siswa aktif di kelas ini.</p> : (
        <div className="overflow-x-auto px-4 pb-4">
          <table className="min-w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-left text-xs text-stone-600">
                <th className="sticky left-0 bg-[#f6f7f5] p-2">Siswa</th>
                {subjects.map((s) => <th key={s.id} className="max-w-24 p-2 align-bottom font-medium">{s.nama_tampil}</th>)}
                <th className="p-2 font-semibold">Jumlah</th><th className="p-2 font-semibold">Peringkat</th><th className="p-2 font-semibold">Rapor</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s, i) => (
                <tr key={s.id} className="bg-white">
                  <td className="sticky left-0 border-t border-stone-200 bg-white p-2">
                    <div className="flex items-center justify-between gap-2">
                      <Link href={q(s.id)} className="flex min-h-11 items-center underline-offset-2 hover:underline">{s.nomor_urut}. {s.students!.nama}</Link>
                      <Link href={qRapor(s.id)} className="shrink-0 rounded-lg border border-teal-700 px-2 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-50">
                        Rapor
                      </Link>
                    </div>
                  </td>
                  {subjects.map((sub) => {
                    const v = results.get(`${s.id}|${sub.id}`);
                    return <td key={sub.id} className="border-t border-stone-200 p-2 text-center">{v ?? <span className="text-stone-500">–</span>}</td>;
                  })}
                  <td className="border-t border-stone-200 p-2 text-center font-semibold">{totals[i] ?? '–'}</td>
                  <td className="border-t border-stone-200 p-2 text-center font-semibold">{ranks[i] ?? '–'}</td>
                  <td className="border-t border-stone-200 p-2 text-center">
                    <Link href={qRapor(s.id)} className="inline-flex min-h-9 items-center rounded-lg border border-teal-700 px-2.5 text-xs font-semibold text-teal-700 hover:bg-teal-50">
                      Print Rapor
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
