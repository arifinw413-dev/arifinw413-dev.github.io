import Link from 'next/link';
import NilaiPickers from '@/components/NilaiPickers';
import ScoreGrid, { type GridRow } from '@/components/ScoreGrid';
import { createClient } from '@/lib/supabase/server';
import { fetchAllPages, indexScores, pickOrFirst, type ScoreRow } from '@/lib/scores/grid.ts';
import { describeQueryError } from '@/lib/diagnose.ts';

type SP = { kelas?: string; smt?: string; mapel?: string; tp?: string; foto?: string };
const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="m-4 rounded-2xl border border-stone-200 bg-white p-4 text-sm leading-relaxed text-stone-700">{children}</p>
);

export default async function NilaiPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const supabase = await createClient();

  const [
    { data: classes, error: classesError },
    { data: authUser },
  ] = await Promise.all([
    supabase.from('classes').select('id,nama_tampil,academic_year_id,academic_years(label)').order('created_at', { ascending: false }),
    supabase.auth.getUser(),
  ]);
  const cls = pickOrFirst(classes as unknown as { id: string; nama_tampil: string; academic_year_id: string; academic_years: { label: string } | null }[], sp.kelas);
  if (classesError) return (
    <main><h1 className="p-4 text-xl font-bold">Input nilai</h1>
      <p role="alert" className="m-4 rounded-2xl bg-red-50 p-4 text-sm leading-relaxed text-red-900">Gagal memuat kelas: {describeQueryError(classesError)} <Link href="/diagnosa" className="font-semibold underline">Buka diagnosa data</Link></p></main>
  );
  if (!cls) return <main><h1 className="p-4 text-xl font-bold">Input nilai</h1><Empty>Belum ada kelas. Buat kelas lebih dulu (modul kelas menyusul; untuk uji coba pakai <code>supabase/seed_dev.sql</code>). Sudah menjalankan seed tetapi tetap kosong? <Link href="/diagnosa" className="font-semibold underline">Buka diagnosa data</Link>.</Empty></main>;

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
  const sub = pickOrFirst(subs as { id: string; nama_tampil: string }[] | null, sp.mapel);

  const pickers = (
    <NilaiPickers
      classes={((classes ?? []) as unknown as { id: string; nama_tampil: string; academic_years: { label: string } | null }[]).map((c) => ({ id: c.id, label: `Kelas ${c.nama_tampil} (${c.academic_years?.label ?? ''})` }))}
      terms={termList.map((t) => ({ id: t.id, label: `Semester ${t.semester}` }))}
      subjects={((subs ?? []) as { id: string; nama_tampil: string }[]).map((s) => ({ id: s.id, label: s.nama_tampil }))}
      classId={cls.id} termId={term?.id} subjectId={sub?.id}
    />
  );
  const head = (
    <header className="sticky top-0 z-10 flex flex-col gap-3 border-b border-stone-200 bg-white p-4">
      <h1 className="text-xl font-bold">Input nilai</h1>
      {pickers}
    </header>
  );
  if (!term) return <main>{head}<Empty>Kelas ini belum punya semester.</Empty></main>;
  if (!sub) return <main>{head}<Empty>Belum ada mata pelajaran aktif di kelas ini.</Empty></main>;

  const { data: goalData } = await supabase.from('learning_goals').select('id,urutan,teks')
    .eq('class_subject_id', sub.id).eq('term_id', term.id).order('urutan');
  const goals = (goalData ?? []) as { id: string; urutan: number; teks: string }[];
  const goal = pickOrFirst(goals, sp.tp);
  if (!goal) return <main>{head}<Empty>Belum ada Tujuan Pembelajaran untuk mata pelajaran dan semester ini. Nilai diisi per TP, jadi TP harus ada dulu (modul TP menyusul).</Empty></main>;

  const students = ((enr ?? []) as unknown as { id: string; nomor_urut: number; students: { nama: string; is_active: boolean } | null }[])
    .filter((e) => e.students?.is_active);
  if (students.length === 0) return <main>{head}<Empty>Belum ada siswa aktif di kelas ini. Masukkan siswa ke kelas dari menu Siswa.</Empty></main>;

  const goalIds = goals.map((g) => g.id);
  const { rows: scoreRows, ok } = await fetchAllPages<ScoreRow>((from, to) =>
    supabase.from('formative_scores').select('enrollment_id,learning_goal_id,nilai').in('learning_goal_id', goalIds).range(from, to));
  const idx = indexScores(scoreRows);
  const rows: GridRow[] = students.map((e) => ({ enrollmentId: e.id, nomor: e.nomor_urut, nama: e.students!.nama, scores: idx[e.id] ?? {} }));

  const q = (tp: string) => `/nilai?${new URLSearchParams({ kelas: cls.id, smt: term.id, mapel: sub.id, tp })}`;
  return (
    <main>
      {head}
      <nav aria-label="Pilih TP" className="flex gap-2 overflow-x-auto px-4 pt-3">
        {goals.map((g) => (
          <Link key={g.id} href={q(g.id)} aria-current={g.id === goal.id ? 'page' : undefined}
            className={`flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm ${g.id === goal.id ? 'border-teal-700 bg-teal-700 text-white' : 'border-stone-300 bg-white'}`}>
            TP {g.urutan}
          </Link>
        ))}
      </nav>
      <div className="flex items-start gap-3 px-4 pt-2">
        <p className="flex-1 text-xs leading-snug text-stone-600">TP {goal.urutan}: {goal.teks}</p>
        <Link href={`/nilai/foto?${new URLSearchParams({ kelas: cls.id, smt: term.id, mapel: sub.id, tp: goal.id })}`}
          className="flex min-h-11 shrink-0 items-center rounded-xl border border-teal-700 px-3 text-sm font-semibold text-teal-700">Foto nilai</Link>
      </div>
      {sp.foto && <p role="status" className="mx-4 mt-3 rounded-xl bg-teal-50 p-3 text-sm text-teal-900">{sp.foto} nilai dari foto berhasil disimpan.</p>}
      {!ok && <p role="alert" className="mx-4 mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Sebagian nilai tidak berhasil dimuat, jadi nilai akhir yang tampil bisa kurang tepat. Muat ulang halaman sebelum mengisi.</p>}
      <div className="p-4">
        <p className="mb-2 text-xs text-stone-600">Tersimpan otomatis. Kolom kanan: nilai akhir mapel (rata-rata semua TP, dibulatkan). Kosongkan kolom untuk menghapus nilai.</p>
        <ScoreGrid key={goal.id} rows={rows} goalId={goal.id} />
      </div>
    </main>
  );
}
