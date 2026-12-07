import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { describeQueryError, diagnose, type TableCount } from '@/lib/diagnose.ts';

const TABLES = ['subjects', 'academic_years', 'terms', 'classes', 'class_subjects', 'learning_goals', 'students', 'enrollments'] as const;
const badge = { masalah: 'bg-red-100 text-red-900', info: 'bg-amber-100 text-amber-900', ok: 'bg-teal-100 text-teal-900' } as const;

export default async function DiagnosaPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: isAdmin } = await supabase.rpc('is_admin');

  const counts: Record<string, TableCount> = {};
  for (const t of TABLES) {
    // GET (bukan HEAD): permintaan HEAD tidak membawa isi galat sehingga penyebab sebenarnya hilang.
    const { count, error } = await supabase.from(t).select('id', { count: 'exact' }).limit(1);
    counts[t] = { count: error ? null : count ?? 0, error: error ? describeQueryError(error) : null };
  }
  let host = '(tidak terbaca)';
  try { host = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').hostname; } catch { /* biarkan */ }
  const findings = diagnose({ isAdmin: isAdmin === true ? true : isAdmin === false ? false : null, counts });

  return (
    <main>
      <header className="flex items-center gap-3 border-b border-stone-200 bg-white p-4">
        <Link href="/nilai" aria-label="Kembali" className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-stone-300">‹</Link>
        <h1 className="text-xl font-bold">Diagnosa data</h1>
      </header>
      <div className="flex flex-col gap-3 p-4 text-sm">
        <section className="rounded-2xl border border-stone-200 bg-white p-4">
          <p><strong>Proyek Supabase yang dipakai aplikasi:</strong> <code className="break-all">{host}</code></p>
          <p className="mt-1 text-xs text-stone-600">SQL (migrasi dan seed) harus dijalankan di proyek yang SAMA dengan alamat ini.</p>
          <p className="mt-2"><strong>Akun:</strong> {user?.email ?? '(tidak ada)'} · admin: {isAdmin === true ? 'ya' : isAdmin === false ? 'TIDAK' : 'tidak diketahui'}</p>
        </section>
        <section className="rounded-2xl border border-stone-200 bg-white p-4">
          <h2 className="font-semibold">Jumlah data yang terlihat oleh aplikasi</h2>
          <ul className="mt-2 flex flex-col gap-1">
            {TABLES.map((t) => (
              <li key={t} className="flex justify-between gap-3"><code>{t}</code>
                <span>{counts[t].error ? <span className="text-red-800">galat</span> : counts[t].count}</span></li>
            ))}
          </ul>
        </section>
        <section className="flex flex-col gap-2">
          {findings.map((x, i) => <p key={i} className={`rounded-xl p-3 leading-relaxed ${badge[x.level]}`}>{x.text}</p>)}
        </section>
      </div>
    </main>
  );
}
