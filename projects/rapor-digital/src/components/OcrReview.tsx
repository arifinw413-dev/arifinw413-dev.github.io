'use client';

import { startTransition, useRef, useState } from 'react';
import { gateOf, type GateRow } from '@/lib/ocr/gate.ts';
import { updateOcrRow } from '@/app/(app)/nilai/foto/actions';

export type ReviewRowView = {
  id: string; rowNo: number; rawName: string; rawValue: string; enrollmentId: string | null; nilaiText: string;
  needsCheck: boolean; userEdited: boolean; skipped: boolean; reasons: string[];
};
type Local = ReviewRowView & { saving: boolean; error: string | null; dirty: boolean };

export default function OcrReview({
  rows, roster, existing, confirmAction, discardAction,
}: {
  rows: ReviewRowView[];
  roster: { id: string; nomor: number; nama: string }[];
  existing: Record<string, number>;
  confirmAction: (checked: boolean) => Promise<void>;
  discardAction: () => Promise<void>;
}) {
  const [list, setList] = useState<Local[]>(() => rows.map((r) => ({ ...r, saving: false, error: null, dirty: false })));
  const patch = (id: string, p: Partial<Local>) => setList((l) => l.map((r) => (r.id === id ? { ...r, ...p } : r)));

  const [reviewed, setReviewed] = useState(false);
  const inflight = useRef(new Set<Promise<void>>());

  function save(id: string, next: Partial<Pick<Local, 'enrollmentId' | 'nilaiText' | 'skipped'>>) {
    const cur = list.find((r) => r.id === id)!;
    const s = { enrollmentId: cur.enrollmentId, nilaiText: cur.nilaiText, skipped: cur.skipped, ...next };
    setReviewed(false); // perubahan baru: pernyataan pemeriksaan harus diberikan lagi
    patch(id, { ...s, saving: true, error: null });
    const job = updateOcrRow(id, s)
      .catch(() => ({ ok: false as const, error: 'Tidak ada koneksi.' }))
      .then((res) => patch(id, res.ok ? { saving: false, dirty: false, userEdited: true } : { saving: false, error: res.error }))
      .finally(() => inflight.current.delete(job));
    inflight.current.add(job);
    return job;
  }

  // Konfirmasi menunggu semua simpanan selesai, supaya server membaca persis apa yang tampil di layar.
  async function onConfirm(e: React.FormEvent) {
    e.preventDefault();
    await Promise.all([...inflight.current]);
    if (list.some((r) => r.dirty)) return; // ada isian yang belum tersimpan: tombol tetap menunggu
    if (!reviewed) return;
    startTransition(() => { void confirmAction(reviewed); });
  }

  const gate = gateOf(list.map((r): GateRow => ({ skipped: r.skipped, enrollmentId: r.enrollmentId, nilaiText: r.nilaiText, needsCheck: r.needsCheck, userEdited: r.userEdited && !r.error && !r.dirty })));
  const anySaving = list.some((r) => r.saving || r.dirty);
  const usedBy = new Map<string, number>();
  for (const r of list) if (!r.skipped && r.enrollmentId) usedBy.set(r.enrollmentId, r.rowNo);

  return (
    <div className="flex flex-col gap-3 p-4">
      <ul className="flex flex-col gap-2">
        {list.map((r) => {
          const resolved = gateOf([{ skipped: r.skipped, enrollmentId: r.enrollmentId, nilaiText: r.nilaiText, needsCheck: r.needsCheck, userEdited: r.userEdited && !r.error && !r.dirty }]).unresolved === 0;
          const old = r.enrollmentId ? existing[r.enrollmentId] : undefined;
          const flagged = r.needsCheck && !resolved && !r.skipped;
          return (
            <li key={r.id} className={`rounded-2xl border bg-white p-3 ${r.error ? 'border-red-600' : flagged ? 'border-amber-600 bg-amber-50' : 'border-stone-200'} ${r.skipped ? 'opacity-60' : ''}`}>
              <div className="flex items-center justify-between gap-2 text-xs text-stone-600">
                <span>Terbaca: “{r.rawName}” · “{r.rawValue || '–'}”</span>
                <span className={`rounded-full px-2 py-0.5 font-semibold ${r.skipped ? 'bg-stone-200 text-stone-800' : resolved ? 'bg-teal-100 text-teal-900' : 'bg-amber-200 text-amber-900'}`}>
                  {r.skipped ? 'Diabaikan' : resolved ? 'Beres' : 'Cek'}
                </span>
              </div>
              {!r.skipped && (
                <div className="mt-2 flex items-center gap-2">
                  <select aria-label={`Siswa untuk baris ${r.rowNo}`} value={r.enrollmentId ?? ''} className="min-h-12 min-w-0 flex-1 rounded-xl border border-stone-300 bg-white px-2 text-base"
                    onChange={(e) => save(r.id, { enrollmentId: e.target.value || null })}>
                    <option value="">Pilih siswa…</option>
                    {roster.map((s) => {
                      const taken = usedBy.get(s.id);
                      return <option key={s.id} value={s.id} disabled={taken !== undefined && taken !== r.rowNo}>{s.nomor}. {s.nama}{taken !== undefined && taken !== r.rowNo ? ` (dipakai baris ${taken})` : ''}</option>;
                    })}
                  </select>
                  <input aria-label={`Nilai baris ${r.rowNo}`} inputMode="decimal" value={r.nilaiText} placeholder="–" className="min-h-12 w-16 rounded-xl border border-stone-300 text-center text-base"
                    onChange={(e) => patch(r.id, { nilaiText: e.target.value, dirty: true })} onBlur={(e) => { if (r.dirty) void save(r.id, { nilaiText: e.target.value }); }} />
                </div>
              )}
              {!r.skipped && old !== undefined && r.nilaiText.trim() !== '' && Number(r.nilaiText.replace(',', '.')) !== old && (
                <p className="mt-1 text-xs text-amber-900">Akan menimpa nilai lama: {old}</p>
              )}
              {r.reasons.length > 0 && !r.skipped && <ul className="mt-1 list-disc pl-5 text-xs text-amber-900">{r.reasons.map((x, i) => <li key={i}>{x}</li>)}</ul>}
              {r.error && <p role="alert" className="mt-1 text-xs text-red-800">{r.error}</p>}
              <div className="mt-2 flex gap-2">
                {!r.skipped && flagged && r.enrollmentId && r.nilaiText.trim() !== '' && (
                  <button type="button" disabled={r.saving} onClick={() => save(r.id, {})} className="min-h-11 rounded-xl border border-teal-700 px-3 text-sm font-semibold text-teal-700">Sudah benar</button>
                )}
                <button type="button" disabled={r.saving} onClick={() => save(r.id, { skipped: !r.skipped })} className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm">
                  {r.skipped ? 'Pakai lagi' : 'Abaikan baris'}
                </button>
                {r.saving && <span className="self-center text-xs text-stone-600">Menyimpan…</span>}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="sticky bottom-16 flex flex-col gap-2 rounded-2xl border border-stone-200 bg-white p-3 shadow-sm">
        <p className="text-center text-xs text-stone-700" aria-live="polite">
          {gate.willSave} siap disimpan · {gate.willSkip} diabaikan · {gate.unresolved} belum diperiksa
        </p>
        <form onSubmit={onConfirm} className="flex flex-col gap-2">
          <label className="flex min-h-11 items-start gap-3 text-sm">
            <input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} className="mt-1 h-5 w-5" />
            <span>Saya sudah memeriksa semua baris di atas, dan nilai yang tampil sudah benar.</span>
          </label>
          <button disabled={!gate.canConfirm || anySaving || !reviewed} className="min-h-12 w-full rounded-xl bg-teal-700 font-semibold text-white disabled:opacity-45">
            Konfirmasi dan simpan {gate.willSave} nilai
          </button>
        </form>
        <form action={discardAction}>
          <button className="min-h-12 w-full rounded-xl border border-stone-300 font-semibold">Buang hasil foto</button>
        </form>
      </div>
    </div>
  );
}
