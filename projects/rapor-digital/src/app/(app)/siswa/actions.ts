'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { formToStudent } from '@/lib/students/form.ts';
import { validateStudent } from '@/lib/students/validate.ts';
import { reviewBatch } from '@/lib/students/import.ts';
import { describeDbError, toDbRow } from '@/lib/students/db.ts';

export type FormState = { errors?: Record<string, string>; message?: string; values?: Record<string, string> };

async function requireUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  return supabase;
}

export async function saveStudent(_prev: FormState, fd: FormData): Promise<FormState> {
  const supabase = await requireUser();
  const values: Record<string, string> = {};
  fd.forEach((v, k) => { if (typeof v === 'string') values[k] = v; });

  const { input, formErrors } = formToStudent(fd);
  const errors = { ...formErrors, ...validateStudent(input).errors };
  if (Object.keys(errors).length) return { errors, values, message: 'Periksa isian yang bertanda merah.' };

  const id = typeof fd.get('id') === 'string' && fd.get('id') ? String(fd.get('id')) : null;
  const res = id
    ? await supabase.from('students').update(toDbRow(input, { includeExtra: false })).eq('id', id)
    : await supabase.from('students').insert(toDbRow(input, { includeExtra: true }));
  const msg = describeDbError(res.error);
  if (msg) return { errors: res.error?.code === '23505' ? { nisn: msg } : {}, values, message: msg };

  revalidatePath('/siswa');
  redirect('/siswa');
}

export async function setActive(id: string, active: boolean) {
  const supabase = await requireUser();
  await supabase.from('students').update({ is_active: active }).eq('id', id);
  revalidatePath('/siswa');
  redirect('/siswa');
}

/** Memasukkan siswa ke kelas; nomor urut = nomor terbesar + 1 (ulang sekali bila bentrok). */
export async function enrollStudent(studentId: string, fd: FormData) {
  const supabase = await requireUser();
  const classId = String(fd.get('class_id') ?? '');
  if (!classId) redirect(`/siswa/${studentId}?error=kelas`);
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data } = await supabase.from('enrollments').select('nomor_urut').eq('class_id', classId)
      .order('nomor_urut', { ascending: false }).limit(1);
    const next = (data?.[0]?.nomor_urut ?? 0) + 1;
    const { error } = await supabase.from('enrollments').insert({ class_id: classId, student_id: studentId, nomor_urut: next });
    if (!error) break;
    if (error.code === '23505' && attempt === 0) continue; // bentrok nomor urut: coba lagi
    redirect(`/siswa/${studentId}?error=kelas`);
  }
  revalidatePath('/siswa');
  redirect(`/siswa/${studentId}`);
}

export type ImportResult = {
  ok: boolean;
  message?: string;
  inserted?: number;
  rejected?: { index: number; nama: string; reasons: string[] }[];
};

/** Impor massal. Data kiriman klien diperiksa ulang di sini; tidak ada yang dipercaya begitu saja. */
export async function importStudents(rows: unknown[]): Promise<ImportResult> {
  const supabase = await requireUser();
  if (!Array.isArray(rows) || rows.length === 0) return { ok: false, message: 'Tidak ada data untuk diimpor.' };
  if (rows.length > 500) return { ok: false, message: 'Maksimal 500 siswa sekali impor.' };

  const { data: ex, error: exErr } = await supabase.from('students').select('nisn').not('nisn', 'is', null);
  if (exErr) return { ok: false, message: 'Gagal memeriksa data yang sudah ada.' };
  const existing = new Set<string>((ex ?? []).map((r: { nisn: string }) => r.nisn));

  const { valid, rejected } = reviewBatch(rows, existing);
  let inserted = 0;
  for (let i = 0; i < valid.length; i += 100) {
    const chunk = valid.slice(i, i + 100).map((s) => toDbRow(s, { includeExtra: true }));
    const { error } = await supabase.from('students').insert(chunk);
    if (error) {
      return { ok: false, inserted, rejected, message: `Berhenti di tengah jalan: ${describeDbError(error)} (${inserted} siswa sudah tersimpan).` };
    }
    inserted += chunk.length;
  }
  revalidatePath('/siswa');
  return { ok: true, inserted, rejected };
}
