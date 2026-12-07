import Link from 'next/link';
import { notFound } from 'next/navigation';
import OcrReview, { type ReviewRowView } from '@/components/OcrReview';
import { createClient } from '@/lib/supabase/server';
import { isUuid } from '@/lib/scores/parse.ts';
import { confirmOcrUpload, discardOcrUpload } from '../actions';

type Row = {
  id: string; row_no: number; raw_name: string | null; raw_value: string | null; matched_enrollment_id: string | null;
  nilai: number | string | null; needs_check: boolean; user_edited: boolean; skipped: boolean; reasons: string[] | null;
};
const MESSAGES: Record<string, string> = {
  belum: 'Masih ada baris yang belum diperiksa. Selesaikan dulu baris bertanda “Cek”.',
  gagal: 'Penyimpanan ditolak. Periksa baris yang bermasalah lalu coba lagi.',
  status: 'Unggahan ini sudah selesai atau tidak bisa dikonfirmasi.',
  centang: 'Centang dulu pernyataan bahwa semua baris sudah Anda periksa.',
};

export default async function ReviewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  if (!isUuid(id)) return notFound();
  const supabase = await createClient();

  const { data: up } = await supabase.from('ocr_uploads')
    .select('id,status,file_path,error_message,raw_response,class_subject_id,term_id,learning_goal_id,class_subjects(class_id,nama_tampil),learning_goals(urutan,teks)')
    .eq('id', id).maybeSingle();
  if (!up) return notFound();
  const cs = up.class_subjects as unknown as { class_id: string; nama_tampil: string } | null;
  const goal = up.learning_goals as unknown as { urutan: number; teks: string } | null;
  const back = '/nilai?' + new URLSearchParams({ kelas: cs?.class_id ?? '', smt: up.term_id, mapel: up.class_subject_id, tp: up.learning_goal_id });

  const Head = () => (
    <header className="flex items-center gap-3 border-b border-stone-200 bg-white p-4">
      <Link href={back} aria-label="Kembali ke Nilai" className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-stone-300">‹</Link>
      <div className="min-w-0 flex-1"><h1 className="text-xl font-bold">Periksa hasil foto</h1>
        <p className="truncate text-xs text-stone-600">{cs?.nama_tampil} · TP {goal?.urutan}</p></div>
    </header>
  );
  if (up.status !== 'needs_review') {
    const text = up.status === 'confirmed' ? 'Hasil foto ini sudah disimpan.' : up.status === 'discarded' ? 'Hasil foto ini sudah dibuang.' : `Pembacaan foto gagal${up.error_message ? `: ${up.error_message}` : '.'}`;
    return <main><Head /><p className="m-4 rounded-2xl border border-stone-200 bg-white p-4 text-sm">{text}</p></main>;
  }

  const { data: rowData } = await supabase.from('ocr_rows')
    .select('id,row_no,raw_name,raw_value,matched_enrollment_id,nilai,needs_check,user_edited,skipped,reasons').eq('upload_id', id).order('row_no');
  const rows: ReviewRowView[] = ((rowData ?? []) as Row[]).map((r) => ({
    id: r.id, rowNo: r.row_no, rawName: r.raw_name ?? '', rawValue: r.raw_value ?? '', enrollmentId: r.matched_enrollment_id,
    nilaiText: r.nilai === null ? '' : String(r.nilai).replace('.', ','), needsCheck: r.needs_check, userEdited: r.user_edited,
    skipped: r.skipped, reasons: r.reasons ?? [],
  }));

  const { data: enr } = await supabase.from('enrollments').select('id,nomor_urut,students(nama,is_active)').eq('class_id', cs?.class_id ?? '').order('nomor_urut');
  const roster = ((enr ?? []) as unknown as { id: string; nomor_urut: number; students: { nama: string; is_active: boolean } | null }[])
    .filter((e) => e.students?.is_active).map((e) => ({ id: e.id, nomor: e.nomor_urut, nama: e.students!.nama }));
  const { data: ex } = await supabase.from('formative_scores').select('enrollment_id,nilai').eq('learning_goal_id', up.learning_goal_id);
  const existing: Record<string, number> = {};
  for (const r of (ex ?? []) as { enrollment_id: string; nilai: number | string }[]) existing[r.enrollment_id] = Number(r.nilai);

  const { data: signed } = await supabase.storage.from('ocr-uploads').createSignedUrl(up.file_path, 600);
  const raw = (up.raw_response as { warnings?: string[]; tujuanPembelajaran?: string | null } | null);
  const warnings = raw?.warnings ?? [];
  const tpRead = raw?.tujuanPembelajaran ?? null;
  const seen = new Set(rows.filter((r) => !r.skipped && r.enrollmentId).map((r) => r.enrollmentId));
  const missing = roster.filter((s) => !seen.has(s.id));

  return (
    <main>
      <Head />
      <div className="m-4 flex flex-col gap-2">
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Belum ada nilai yang tersimpan. Periksa setiap baris; yang bertanda “Cek” harus dibetulkan atau ditekan “Sudah benar”.</p>
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{MESSAGES[error] ?? 'Terjadi kesalahan.'}</p>}
        {tpRead && <p className="rounded-xl border border-stone-200 bg-white p-3 text-xs text-stone-700">TP yang terbaca dari foto: {tpRead}</p>}
        {warnings.map((w, i) => <p key={i} className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{w}</p>)}
        {signed?.signedUrl && (
          <details className="rounded-xl border border-stone-200 bg-white">
            <summary className="min-h-12 cursor-pointer list-none px-4 py-3 text-sm font-semibold">Lihat foto asli</summary>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={signed.signedUrl} alt="Foto daftar nilai yang diunggah" className="max-h-96 w-full object-contain p-2" />
          </details>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="m-4 text-sm">Tidak ada baris yang terbaca dari foto. Buang dan coba foto lain.</p>
      ) : (
        <OcrReview rows={rows} roster={roster} existing={existing}
          confirmAction={confirmOcrUpload.bind(null, id)} discardAction={discardOcrUpload.bind(null, id)} />
      )}
      {rows.length === 0 && (
        <form action={discardOcrUpload.bind(null, id)} className="px-4"><button className="min-h-12 w-full rounded-xl border border-stone-300 font-semibold">Buang</button></form>
      )}
      {missing.length > 0 && rows.length > 0 && (
        <p className="m-4 text-xs leading-relaxed text-stone-600">Siswa yang tidak muncul di foto (nilainya tidak berubah): {missing.map((m) => m.nama).join(', ')}.</p>
      )}
    </main>
  );
}
