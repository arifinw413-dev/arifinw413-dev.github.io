'use client';

import { useState, useTransition } from 'react';
import { parseCsv } from '@/lib/students/csv.ts';
import { buildPreview, importable, type ImportPreview } from '@/lib/students/import.ts';
import { importStudents, type ImportResult } from '@/app/(app)/siswa/actions';

const badge = { ok: 'bg-teal-100 text-teal-900', warn: 'bg-amber-100 text-amber-900', error: 'bg-red-100 text-red-900' } as const;
const label = { ok: 'Siap', warn: 'Periksa', error: 'Ditolak' } as const;

export default function ImportClient({ existingNisn }: { existingNisn: string[] }) {
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [fileName, setFileName] = useState('');
  const [readError, setReadError] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pending, start] = useTransition();

  async function onFile(f: File | undefined) {
    setResult(null); setReadError(''); setPreview(null);
    if (!f) return;
    setFileName(f.name);
    try {
      const table = parseCsv(await f.text());
      if (table.length < 2) return setReadError('Berkas kosong atau hanya berisi judul kolom.');
      setPreview(buildPreview(table, new Set(existingNisn)));
    } catch {
      setReadError('Berkas tidak dapat dibaca. Pastikan formatnya CSV.');
    }
  }

  const ready = preview ? importable(preview) : [];
  function confirm() {
    if (!preview || ready.length === 0) return;
    start(async () => setResult(await importStudents(ready)));
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="rounded-2xl border border-stone-200 bg-white p-4 text-sm leading-relaxed">
        <p className="font-semibold">Cara mengimpor dari Excel</p>
        <p>Jalankan <code>scripts/excel_to_students_csv.py</code> pada file rapor Excel, lalu pilih CSV hasilnya di sini. Tidak ada yang tersimpan sebelum Bapak menekan tombol konfirmasi.</p>
      </div>
      <input type="file" accept=".csv,text/csv" onChange={(e) => onFile(e.target.files?.[0])} aria-label="Pilih berkas CSV"
        className="min-h-12 rounded-xl border border-stone-300 bg-white p-2 text-sm" />
      {readError && <p role="alert" className="text-sm text-red-700">{readError}</p>}

      {preview && !result && (
        <>
          {preview.missingNamaColumn && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">Kolom “nama” tidak ditemukan. Tidak ada yang bisa diimpor.</p>}
          <p className="text-sm">
            <strong>{fileName}</strong>: {preview.counts.total} baris · <span className="text-teal-800">{preview.counts.ok} siap</span> ·{' '}
            <span className="text-amber-800">{preview.counts.warn} perlu diperiksa</span> · <span className="text-red-800">{preview.counts.error} ditolak</span>
          </p>
          {preview.deferredColumns.length > 0 && <p className="text-xs text-stone-600">Kolom {preview.deferredColumns.join(', ')} dilewati (diimpor di modul kehadiran).</p>}
          {preview.unknownColumns.length > 0 && <p className="text-xs text-stone-600">Kolom tidak dikenal diabaikan: {preview.unknownColumns.join(', ')}.</p>}

          <ul className="max-h-[50dvh] overflow-y-auto rounded-2xl border border-stone-200 bg-white">
            {preview.rows.map((r) => (
              <li key={r.rowNo} className="flex flex-col gap-1 border-b border-stone-100 p-3 last:border-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{r.input.nama || '(tanpa nama)'}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badge[r.status]}`}>{label[r.status]}</span>
                </div>
                <span className="text-xs text-stone-600">Baris {r.rowNo} · NISN {r.input.nisn ?? '–'}</span>
                {[...r.errors, ...r.warnings].map((m, i) => <span key={i} className={`text-xs ${r.errors.includes(m) ? 'text-red-800' : 'text-amber-800'}`}>{m}</span>)}
              </li>
            ))}
          </ul>

          <button onClick={confirm} disabled={pending || ready.length === 0}
            className="min-h-12 rounded-xl bg-teal-700 font-semibold text-white disabled:opacity-50">
            {pending ? 'Menyimpan…' : `Konfirmasi dan impor ${ready.length} siswa`}
          </button>
          {preview.counts.error > 0 && <p className="text-xs text-stone-600">Baris yang ditolak tidak ikut diimpor. Perbaiki di Excel lalu impor ulang, atau tambahkan manual.</p>}
        </>
      )}

      {result && (
        <div role="status" className={`rounded-2xl p-4 text-sm ${result.ok ? 'bg-teal-50 text-teal-900' : 'bg-red-50 text-red-900'}`}>
          {result.ok ? `${result.inserted} siswa berhasil diimpor.` : result.message}
          {result.rejected && result.rejected.length > 0 && (
            <ul className="mt-2 list-disc pl-5">
              {result.rejected.map((x) => <li key={x.index}>{x.nama || '(tanpa nama)'}: {x.reasons.join('; ')}</li>)}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
