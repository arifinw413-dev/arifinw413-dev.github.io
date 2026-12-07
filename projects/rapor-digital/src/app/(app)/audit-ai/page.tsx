import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { describeQueryError } from '@/lib/diagnose.ts';
import { fmt } from '@/lib/assistant/plan.ts';

type Row = {
  id: number; changed_at: string; changed_by_email: string | null; source: string; student_name: string; subject_name: string;
  tp_urutan: number; old_value: number | string | null; new_value: number | string; command: string | null;
};

/** Riwayat perubahan nilai oleh AI Assistant. Hanya baca: tabelnya tidak bisa ditulis atau diubah lewat aplikasi. */
export default async function AuditAiPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.from('assistant_score_audit')
    .select('id,changed_at,changed_by_email,source,student_name,subject_name,tp_urutan,old_value,new_value,command')
    .order('changed_at', { ascending: false }).limit(200);
  const rows = (data ?? []) as Row[];
  const num = (v: number | string | null) => (v === null ? null : Number(v));
  return (
    <main>
      <header className="flex items-center gap-3 border-b border-stone-200 bg-white p-4">
        <Link href="/nilai" aria-label="Kembali" className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-stone-300">‹</Link>
        <h1 className="text-xl font-bold">Riwayat perubahan oleh AI</h1>
      </header>
      {error && <p role="alert" className="m-4 rounded-xl bg-red-50 p-3 text-sm text-red-900">Gagal memuat: {describeQueryError(error)}</p>}
      {!error && rows.length === 0 && <p className="m-4 text-sm text-stone-700">Belum ada perubahan nilai yang dilakukan lewat AI Assistant.</p>}
      <ul className="flex flex-col gap-2 p-4">
        {rows.map((r) => (
          <li key={r.id} className="rounded-2xl border border-stone-200 bg-white p-3 text-sm">
            <div className="flex justify-between gap-2"><span className="font-semibold">{r.student_name}</span><span className="text-stone-700">{fmt(num(r.old_value))} → <strong>{fmt(num(r.new_value))}</strong></span></div>
            <p className="text-xs text-stone-600">{r.subject_name} · TP {r.tp_urutan}</p>
            <p className="text-xs text-stone-600">{new Date(r.changed_at).toLocaleString('id-ID')} · {r.changed_by_email ?? 'pengguna'} · sumber: {r.source === 'ai_assistant' ? 'AI Assistant' : r.source}</p>
            {r.command && <p className="mt-1 text-xs italic text-stone-600">“{r.command}”</p>}
          </li>
        ))}
      </ul>
    </main>
  );
}
