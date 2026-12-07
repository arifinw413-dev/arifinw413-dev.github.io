'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isUuid, parseScoreInput } from '@/lib/scores/parse.ts';
import { validateImage } from '@/lib/ocr/image.ts';
import { visionUserMessage } from '@/lib/ocr/vision.ts';
import { readQwenEnv, readScoreSheet } from '@/lib/ocr/qwen.ts';
import { buildReview } from '@/lib/ocr/review.ts';
import { gateOf, type GateRow } from '@/lib/ocr/gate.ts';
import { refreshResults } from '@/lib/results/server/refresh';

const BUCKET = 'ocr-uploads';
export type UploadState = { error?: string };
export type RowResult = { ok: true } | { ok: false; error: string };

async function requireUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  return supabase;
}

/** Membaca foto lalu menyimpannya sebagai BAHAN PEMERIKSAAN (ocr_rows). Tidak menyentuh formative_scores. */
export async function createOcrUpload(_prev: UploadState, fd: FormData): Promise<UploadState> {
  const supabase = await requireUser();
  const classSubjectId = String(fd.get('class_subject_id') ?? '');
  const termId = String(fd.get('term_id') ?? '');
  const goalId = String(fd.get('goal_id') ?? '');
  const file = fd.get('foto');
  if (![classSubjectId, termId, goalId].every(isUuid)) return { error: 'Data kelas, semester, atau TP tidak valid.' };
  if (!(file instanceof File)) return { error: 'Pilih foto lebih dulu.' };
  const v = validateImage(file.type, file.size);
  if (!v.ok) return { error: v.error };

  // Konfigurasi 9Router hanya dibaca di server.
  let qwen;
  try {
    qwen = readQwenEnv({
      baseUrl: process.env.NINE_ROUTER_BASE_URL,
      apiKey: process.env.NINE_ROUTER_API_KEY,
      model: process.env.NINE_ROUTER_OCR_MODEL,
    });
  } catch (e) {
    return { error: visionUserMessage(e) };
  }

  // TP harus milik mapel dan semester yang dipilih; ambil kelasnya.
  const { data: goal } = await supabase.from('learning_goals').select('id,urutan,teks,class_subject_id,term_id,class_subjects(class_id)').eq('id', goalId).maybeSingle();
  const classId = (goal?.class_subjects as unknown as { class_id: string } | null)?.class_id;
  if (!goal || goal.class_subject_id !== classSubjectId || goal.term_id !== termId || !classId) return { error: 'TP tidak cocok dengan mapel atau semester.' };

  const { data: enr } = await supabase.from('enrollments').select('id,students(nama,is_active)').eq('class_id', classId);
  const roster = ((enr ?? []) as unknown as { id: string; students: { nama: string; is_active: boolean } | null }[])
    .filter((e) => e.students?.is_active).map((e) => ({ id: e.id, nama: e.students!.nama }));
  if (roster.length === 0) return { error: 'Belum ada siswa aktif di kelas ini.' };

  const { data: up, error: upErr } = await supabase.from('ocr_uploads')
    .insert({ class_subject_id: classSubjectId, term_id: termId, learning_goal_id: goalId, file_path: 'pending', status: 'processing', provider: 'qwen' })
    .select('id').single();
  if (upErr || !up) return { error: 'Gagal membuat unggahan.' };
  const uploadId = up.id as string;
  const path = `${uploadId}.${v.type === 'image/png' ? 'png' : v.type === 'image/webp' ? 'webp' : 'jpg'}`;
  const fail = async (message: string, removeFile: boolean): Promise<UploadState> => {
    if (removeFile) await supabase.storage.from(BUCKET).remove([path]);
    await supabase.from('ocr_uploads').update({ status: 'failed', error_message: message.slice(0, 300) }).eq('id', uploadId);
    return { error: message };
  };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const { error: stErr } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: v.type, upsert: false });
  if (stErr) return fail('Foto gagal disimpan sementara.', false);
  await supabase.from('ocr_uploads').update({ file_path: path }).eq('id', uploadId);

  let vision;
  try {
    vision = await readScoreSheet({ ...qwen, mediaType: v.type, base64: Buffer.from(bytes).toString('base64') });
  } catch (e) {
    return fail(visionUserMessage(e), true);
  }

  const { data: ex } = await supabase.from('formative_scores').select('enrollment_id,nilai').eq('learning_goal_id', goalId).in('enrollment_id', roster.map((r) => r.id));
  const existing: Record<string, number> = {};
  for (const r of (ex ?? []) as { enrollment_id: string; nilai: number | string }[]) existing[r.enrollment_id] = Number(r.nilai);

  const review = buildReview(vision, roster, existing, { urutan: goal.urutan as number, teks: goal.teks as string });
  if (review.rows.length > 0) {
    const { error } = await supabase.from('ocr_rows').insert(review.rows.map((r) => ({
      upload_id: uploadId, row_no: r.rowNo, raw_name: r.rawName, raw_value: r.rawValue,
      matched_enrollment_id: r.studentId, nilai: r.nilai, confidence: r.confidence,
      needs_check: r.status === 'check', reasons: r.reasons, user_edited: false, skipped: false,
    })));
    if (error) return fail('Hasil baca gagal disimpan.', true);
  }
  await supabase.from('ocr_uploads').update({ status: 'needs_review', raw_response: { ...vision, warnings: review.warnings } }).eq('id', uploadId);
  redirect(`/nilai/foto/${uploadId}`);
}

/** Menyimpan keadaan satu baris dari layar pemeriksaan. Setiap pemanggilan = pengguna menyentuh/menyetujui baris itu. */
export async function updateOcrRow(rowId: string, state: { enrollmentId: string | null; nilaiText: string; skipped: boolean }): Promise<RowResult> {
  const supabase = await requireUser();
  if (!isUuid(rowId)) return { ok: false, error: 'Baris tidak valid.' };
  if (state.enrollmentId !== null && !isUuid(state.enrollmentId)) return { ok: false, error: 'Siswa tidak valid.' };

  const { data: row } = await supabase.from('ocr_rows').select('id,upload_id,ocr_uploads(status,class_subject_id)').eq('id', rowId).maybeSingle();
  const up = (row?.ocr_uploads as unknown as { status: string; class_subject_id: string } | null);
  if (!row || !up) return { ok: false, error: 'Baris tidak ditemukan.' };
  if (up.status !== 'needs_review') return { ok: false, error: 'Unggahan ini sudah selesai.' };

  const skipped = !!state.skipped;
  let nilai: number | null = null;
  if (!skipped) {
    const p = parseScoreInput(state.nilaiText);
    if (p.kind === 'error') return { ok: false, error: p.message };
    nilai = p.kind === 'value' ? p.value : null;
    if (state.enrollmentId) { // siswa harus sekelas dengan mapel ini
      const { data: cs } = await supabase.from('class_subjects').select('class_id').eq('id', up.class_subject_id).maybeSingle();
      const { data: en } = await supabase.from('enrollments').select('id').eq('id', state.enrollmentId).eq('class_id', (cs as { class_id: string } | null)?.class_id ?? '').maybeSingle();
      if (!en) return { ok: false, error: 'Siswa itu tidak ada di kelas ini.' };
    }
  }
  const { error } = await supabase.from('ocr_rows').update({
    matched_enrollment_id: skipped ? null : state.enrollmentId, nilai: skipped ? null : nilai, skipped, user_edited: true,
  }).eq('id', rowId);
  if (error) return { ok: false, error: error.code === '23505' ? 'Siswa itu sudah dipakai baris lain.' : 'Gagal menyimpan baris.' };
  return { ok: true };
}

/** Konfirmasi: gerbang diperiksa di sini, lalu ditegakkan lagi oleh fungsi database. */
export async function confirmOcrUpload(uploadId: string, checked: boolean) {
  const supabase = await requireUser();
  const back = (q: string) => redirect(`/nilai/foto/${uploadId}?${q}`);
  if (!isUuid(uploadId)) return redirect('/nilai');
  if (checked !== true) return back('error=centang'); // persetujuan eksplisit: "saya sudah memeriksa semua baris"

  const { data: up } = await supabase.from('ocr_uploads')
    .select('status,file_path,class_subject_id,term_id,learning_goal_id,class_subjects(class_id)').eq('id', uploadId).maybeSingle();
  const classId = (up?.class_subjects as unknown as { class_id: string } | null)?.class_id;
  if (!up || !classId || up.status !== 'needs_review') return back('error=status');

  const { data: rows } = await supabase.from('ocr_rows').select('skipped,matched_enrollment_id,nilai,needs_check,user_edited').eq('upload_id', uploadId);
  const gate = gateOf(((rows ?? []) as { skipped: boolean; matched_enrollment_id: string | null; nilai: number | null; needs_check: boolean; user_edited: boolean }[])
    .map((r): GateRow => ({ skipped: r.skipped, enrollmentId: r.matched_enrollment_id, nilaiText: r.nilai === null ? '' : String(r.nilai), needsCheck: r.needs_check, userEdited: r.user_edited })));
  if (!gate.canConfirm) return back('error=belum');

  const { data: n, error } = await supabase.rpc('confirm_ocr_upload', { p_upload: uploadId });
  if (error) return back('error=gagal');

  await refreshResults(supabase, { classId, termId: up.term_id, classSubjectId: up.class_subject_id }); // hasil mapel dihitung ulang
  await supabase.storage.from(BUCKET).remove([up.file_path]); // foto berisi data siswa: hapus setelah selesai
  revalidatePath('/nilai');
  redirect(`/nilai?${new URLSearchParams({ kelas: classId, smt: up.term_id, mapel: up.class_subject_id, tp: up.learning_goal_id, foto: String(n ?? gate.willSave) })}`);
}

export async function discardOcrUpload(uploadId: string) {
  const supabase = await requireUser();
  if (!isUuid(uploadId)) return redirect('/nilai');
  const { data: up } = await supabase.from('ocr_uploads').select('status,file_path').eq('id', uploadId).maybeSingle();
  if (up && up.status !== 'confirmed') {
    await supabase.storage.from(BUCKET).remove([up.file_path]);
    await supabase.from('ocr_uploads').update({ status: 'discarded' }).eq('id', uploadId);
  }
  redirect('/nilai');
}
