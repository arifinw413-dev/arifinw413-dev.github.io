import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { safeSearch } from '@/lib/students/search.ts';

type Row = {
  id: string; nama: string; nis: string | null; nisn: string | null; is_active: boolean;
  enrollments: { nomor_urut: number; classes: { nama_tampil: string; academic_years: { label: string } | null } | null }[];
};

export default async function SiswaPage({ searchParams }: { searchParams: Promise<{ q?: string; tampil?: string }> }) {
  const { q, tampil } = await searchParams;
  const term = safeSearch(q);
  const showInactive = tampil === 'nonaktif';
  const supabase = await createClient();

  let query = supabase.from('students')
    .select('id,nama,nis,nisn,is_active,enrollments(nomor_urut,classes(nama_tampil,academic_years(label)))')
    .eq('is_active', !showInactive).order('nama').limit(300);
  if (term) query = query.or(`nama.ilike.%${term}%,nisn.ilike.%${term}%,nis.ilike.%${term}%`);
  const { data, error } = await query;
  const rows = (data ?? []) as unknown as Row[];

  return (
    <main>
      <header className="sticky top-0 z-10 flex flex-col gap-3 border-b border-stone-200 bg-white p-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold">Siswa</h1>
          <div className="flex gap-2">
            <Link href="/siswa/impor" className="flex min-h-11 items-center rounded-xl border border-teal-700 px-3 text-sm font-semibold text-teal-700">Impor</Link>
            <Link href="/siswa/baru" className="flex min-h-11 items-center rounded-xl bg-teal-700 px-3 text-sm font-semibold text-white">Tambah</Link>
          </div>
        </div>
        <form className="flex gap-2" role="search">
          <input name="q" defaultValue={term} placeholder="Cari nama, NISN, atau NIS" aria-label="Cari siswa"
            className="min-h-11 flex-1 rounded-xl border border-stone-300 px-3 text-base" />
          {showInactive && <input type="hidden" name="tampil" value="nonaktif" />}
          <button className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm">Cari</button>
        </form>
        <div className="flex gap-2 text-sm">
          <Link href="/siswa" className={`rounded-full px-3 py-2 ${!showInactive ? 'bg-teal-700 text-white' : 'border border-stone-300'}`}>Aktif</Link>
          <Link href="/siswa?tampil=nonaktif" className={`rounded-full px-3 py-2 ${showInactive ? 'bg-teal-700 text-white' : 'border border-stone-300'}`}>Nonaktif</Link>
        </div>
      </header>

      {error && <p role="alert" className="m-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">Gagal memuat data siswa.</p>}
      <ul className="flex flex-col gap-2 p-4">
        {rows.map((r) => {
          const e = r.enrollments?.[0];
          return (
            <li key={r.id}>
              <Link href={`/siswa/${r.id}`} className="flex min-h-14 flex-col justify-center rounded-2xl border border-stone-200 bg-white px-4 py-2">
                <span className="font-semibold">{r.nama}</span>
                <span className="text-xs text-stone-600">
                  NISN {r.nisn ?? '–'} · NIS {r.nis ?? '–'}
                  {e?.classes ? ` · Kelas ${e.classes.nama_tampil} (${e.classes.academic_years?.label ?? ''}) no. ${e.nomor_urut}` : ' · Belum masuk kelas'}
                </span>
              </Link>
            </li>
          );
        })}
        {!error && rows.length === 0 && <li className="p-6 text-center text-sm text-stone-600">{term ? 'Tidak ada siswa yang cocok.' : 'Belum ada siswa. Tambah satu atau impor dari Excel.'}</li>}
      </ul>
    </main>
  );
}
