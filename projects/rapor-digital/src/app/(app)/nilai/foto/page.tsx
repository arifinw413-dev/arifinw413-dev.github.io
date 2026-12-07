import Link from 'next/link';
import PhotoUpload from '@/components/PhotoUpload';
import { createClient } from '@/lib/supabase/server';
import { isUuid } from '@/lib/scores/parse.ts';

export const maxDuration = 300; // Qwen lokal pada laptop dapat memerlukan beberapa menit

type SP = { kelas?: string; smt?: string; mapel?: string; tp?: string };

export default async function FotoPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const back = '/nilai?' + new URLSearchParams(Object.entries(sp).filter(([, v]) => !!v) as [string, string][]);
  const Head = () => (
    <header className="flex items-center gap-3 border-b border-stone-200 bg-white p-4">
      <Link href={back} aria-label="Kembali" className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-stone-300">‹</Link>
      <h1 className="text-xl font-bold">Foto nilai</h1>
    </header>
  );
  if (!isUuid(sp.mapel) || !isUuid(sp.smt) || !isUuid(sp.tp)) {
    return <main><Head /><p className="m-4 text-sm">Pilih kelas, mapel, semester, dan TP di halaman Nilai, lalu tekan “Foto nilai”.</p></main>;
  }
  const { data: g } = await supabase.from('learning_goals')
    .select('id,urutan,teks,class_subject_id,term_id,class_subjects(nama_tampil)').eq('id', sp.tp).eq('class_subject_id', sp.mapel).eq('term_id', sp.smt).maybeSingle();
  if (!g) return <main><Head /><p className="m-4 text-sm">TP tidak ditemukan.</p></main>;
  const mapel = (g.class_subjects as unknown as { nama_tampil: string } | null)?.nama_tampil ?? '';

  return (
    <main>
      <Head />
      <section className="m-4 rounded-2xl border border-stone-200 bg-white p-4 text-sm">
        <p className="font-semibold">{mapel} · TP {g.urutan}</p>
        <p className="mt-1 text-xs leading-snug text-stone-600">{g.teks}</p>
        <p className="mt-3 text-xs leading-relaxed text-stone-700">Foto daftar yang berisi <strong>nama siswa dan satu kolom nilai</strong> untuk TP ini. Pastikan foto lurus, terang, dan tulisan tidak terpotong.</p>
      </section>
      <PhotoUpload classSubjectId={g.class_subject_id} termId={g.term_id} goalId={g.id} />
    </main>
  );
}
