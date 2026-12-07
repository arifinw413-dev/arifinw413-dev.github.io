import Link from 'next/link';
import { notFound } from 'next/navigation';
import StudentForm from '@/components/StudentForm';
import { createClient } from '@/lib/supabase/server';
import { enrollStudent, saveStudent, setActive } from '../actions';

export default async function EditStudentPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const supabase = await createClient();

  const { data: s } = await supabase.from('students').select('*').eq('id', id).maybeSingle();
  if (!s) notFound();
  const { data: classes } = await supabase.from('classes').select('id,nama_tampil,academic_years(label)').order('created_at', { ascending: false });
  const { data: enr } = await supabase.from('enrollments').select('nomor_urut,class_id,classes(nama_tampil,academic_years(label))').eq('student_id', id);

  const initial: Record<string, string> = {};
  for (const [k, v] of Object.entries(s)) if (typeof v === 'string') initial[k] = v;
  const enrolledIds = new Set((enr ?? []).map((e: { class_id: string }) => e.class_id));
  const open = ((classes ?? []) as unknown as { id: string; nama_tampil: string; academic_years: { label: string } | null }[]).filter((c) => !enrolledIds.has(c.id));

  return (
    <main>
      <header className="flex items-center gap-3 border-b border-stone-200 bg-white p-4">
        <Link href="/siswa" aria-label="Kembali" className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-stone-300">‹</Link>
        <h1 className="flex-1 truncate text-xl font-bold">{s.nama}</h1>
        {!s.is_active && <span className="rounded-full bg-stone-200 px-2 py-1 text-xs">Nonaktif</span>}
      </header>

      <section className="m-4 flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4">
        <h2 className="font-semibold">Kelas</h2>
        {error === 'kelas' && <p role="alert" className="text-sm text-red-700">Gagal memasukkan ke kelas.</p>}
        {(enr ?? []).length === 0 && <p className="text-sm text-stone-600">Belum masuk kelas mana pun.</p>}
        <ul className="text-sm">
          {((enr ?? []) as unknown as { nomor_urut: number; classes: { nama_tampil: string; academic_years: { label: string } | null } | null }[]).map((e, i) => (
            <li key={i}>Kelas {e.classes?.nama_tampil} ({e.classes?.academic_years?.label}), no. urut {e.nomor_urut}</li>
          ))}
        </ul>
        {open.length > 0 && (
          <form action={enrollStudent.bind(null, id)} className="flex gap-2">
            <select name="class_id" aria-label="Pilih kelas" className="min-h-12 flex-1 rounded-xl border border-stone-300 bg-white px-3">
              <option value="">Pilih kelas…</option>
              {open.map((c) => <option key={c.id} value={c.id}>{c.nama_tampil} ({c.academic_years?.label})</option>)}
            </select>
            <button className="min-h-12 rounded-xl border border-teal-700 px-4 font-semibold text-teal-700">Masukkan</button>
          </form>
        )}
      </section>

      <StudentForm action={saveStudent} initial={initial} id={id} />

      <form action={setActive.bind(null, id, !s.is_active)} className="p-4 pt-0">
        <button className="min-h-12 w-full rounded-xl border border-stone-300 font-semibold">
          {s.is_active ? 'Nonaktifkan siswa' : 'Aktifkan kembali'}
        </button>
        <p className="mt-2 text-xs text-stone-600">Siswa tidak dihapus: nilai dan riwayat kelasnya tetap tersimpan.</p>
      </form>
    </main>
  );
}
