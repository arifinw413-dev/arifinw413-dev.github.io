'use client';

import { useActionState, useRef, useState, startTransition } from 'react';
import { fitWithin, MAX_UPLOAD_BYTES } from '@/lib/ocr/image.ts';
import { createOcrUpload, type UploadState } from '@/app/(app)/nilai/foto/actions';

/** Mengecilkan foto di perangkat (hemat data dan di bawah batas server). Mencoba beberapa ukuran dan mutu. */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  for (const edge of [1800, 1400, 1100]) {
    const { width, height } = fitWithin(bmp.width, bmp.height, edge);
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, width, height);
    for (const q of [0.85, 0.75, 0.65]) {
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', q));
      if (blob && blob.size <= MAX_UPLOAD_BYTES) return blob;
    }
  }
  throw new Error('too-big');
}

export default function PhotoUpload({ classSubjectId, termId, goalId }: { classSubjectId: string; termId: string; goalId: string }) {
  const [state, action, pending] = useActionState<UploadState, FormData>(createOcrUpload, {});
  const [preview, setPreview] = useState<string | null>(null);
  const [localError, setLocalError] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError('');
    const f = input.current?.files?.[0];
    if (!f) return setLocalError('Pilih atau ambil foto lebih dulu.');
    setBusy(true);
    try {
      const blob = await shrink(f);
      const fd = new FormData();
      fd.set('class_subject_id', classSubjectId); fd.set('term_id', termId); fd.set('goal_id', goalId);
      fd.set('foto', new File([blob], 'foto.jpg', { type: 'image/jpeg' }));
      startTransition(() => action(fd));
    } catch {
      setLocalError('Foto tidak dapat diproses. Gunakan foto JPG/PNG (bukan HEIC) atau ambil ulang dengan resolusi lebih rendah.');
    } finally {
      setBusy(false);
    }
  }

  const working = busy || pending;
  const error = localError || state.error;
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 p-4">
      <label className="flex min-h-14 cursor-pointer items-center justify-center rounded-2xl border-2 border-dashed border-stone-400 bg-white p-4 text-center text-sm font-semibold">
        {preview ? 'Ganti foto' : 'Ambil foto atau pilih dari galeri'}
        <input ref={input} type="file" accept="image/*" className="sr-only" aria-label="Foto daftar nilai"
          onChange={(e) => { const f = e.target.files?.[0]; setLocalError(''); setPreview(f ? URL.createObjectURL(f) : null); }} />
      </label>
      {preview && /* eslint-disable-next-line @next/next/no-img-element */ <img src={preview} alt="Pratinjau foto daftar nilai" className="max-h-72 w-full rounded-xl border border-stone-200 object-contain" />}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <button disabled={working || !preview} className="min-h-12 rounded-xl bg-teal-700 font-semibold text-white disabled:opacity-50">
        {working ? 'Membaca foto… (bisa sampai 5 menit)' : 'Baca foto'}
      </button>
      <p className="text-xs leading-relaxed text-stone-600">
        Foto diproses oleh model Qwen yang berjalan melalui Ollama di komputer server aplikasi. Foto tidak dikirim ke layanan AI cloud oleh fitur OCR ini. Foto dihapus dari penyimpanan aplikasi setelah selesai.
        Tidak ada nilai yang tersimpan sebelum Bapak/Ibu memeriksa dan menekan konfirmasi.
      </p>
    </form>
  );
}
