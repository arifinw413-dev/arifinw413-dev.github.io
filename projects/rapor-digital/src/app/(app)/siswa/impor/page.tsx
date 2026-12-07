import Link from 'next/link';
import ImportClient from '@/components/ImportClient';
import { createClient } from '@/lib/supabase/server';

export default async function ImportPage() {
  const supabase = await createClient();
  const { data } = await supabase.from('students').select('nisn').not('nisn', 'is', null);
  const existing = (data ?? []).map((r: { nisn: string }) => r.nisn);
  return (
    <main>
      <header className="flex items-center gap-3 border-b border-stone-200 bg-white p-4">
        <Link href="/siswa" aria-label="Kembali" className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-stone-300">‹</Link>
        <h1 className="text-xl font-bold">Impor siswa dari Excel</h1>
      </header>
      <ImportClient existingNisn={existing} />
    </main>
  );
}
