'use client';

import { useRef, useState } from 'react';
import { parseScoreInput } from '@/lib/scores/parse.ts';
import { gradeOf } from '@/lib/scores/calc.ts';
import { saveScore } from '@/app/(app)/nilai/actions';

export type GridRow = { enrollmentId: string; nomor: number; nama: string; scores: Record<string, number> };
type Status = { s: 'idle' | 'saving' | 'saved' | 'error'; msg?: string };

const show = (n: number | undefined) => (n === undefined ? '' : String(n).replace('.', ','));

/** Satu TP, semua siswa. Tersimpan otomatis saat kolom ditinggalkan (blur) atau Enter. */
export default function ScoreGrid({ rows, goalId }: { rows: GridRow[]; goalId: string }) {
  const [saved, setSaved] = useState<Record<string, Record<string, number>>>(
    () => Object.fromEntries(rows.map((r) => [r.enrollmentId, r.scores])));
  const [draft, setDraft] = useState<Record<string, string>>(
    () => Object.fromEntries(rows.map((r) => [r.enrollmentId, show(r.scores[goalId])])));
  const [status, setStatus] = useState<Record<string, Status>>({});
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  const mark = (id: string, st: Status) => setStatus((p) => ({ ...p, [id]: st }));

  async function commit(id: string, text: string) {
    const parsed = parseScoreInput(text);
    if (parsed.kind === 'error') return mark(id, { s: 'error', msg: parsed.message });
    const next = parsed.kind === 'value' ? parsed.value : undefined;
    if (saved[id]?.[goalId] === next) return mark(id, { s: 'idle' });

    mark(id, { s: 'saving' });
    let res;
    try {
      res = await saveScore(id, goalId, text);
    } catch {
      return mark(id, { s: 'error', msg: 'Tidak ada koneksi. Nilai belum tersimpan.' });
    }
    if (!res.ok) return mark(id, { s: 'error', msg: res.error });
    setSaved((p) => {
      const mine = { ...p[id] };
      if (res.value === null) delete mine[goalId]; else mine[goalId] = res.value;
      return { ...p, [id]: mine };
    });
    setDraft((p) => ({ ...p, [id]: show(res.value ?? undefined) }));
    mark(id, { s: 'saved' });
  }

  return (
    <ul className="flex flex-col gap-2">
      {rows.map((r, i) => {
        const st = status[r.enrollmentId]?.s ?? 'idle';
        const g = gradeOf(Object.values(saved[r.enrollmentId] ?? {}));
        const errId = `err-${r.enrollmentId}`;
        return (
          <li key={r.enrollmentId} className={`rounded-2xl border bg-white px-3 py-2 ${st === 'error' ? 'border-red-600' : 'border-stone-200'}`}>
            <div className="flex items-center gap-3">
              <span className="w-6 text-xs text-stone-600">{r.nomor}</span>
              <span className="min-w-0 flex-1 truncate text-[15px]">{r.nama}</span>
              <input
                ref={(el) => { inputs.current[i] = el; }}
                value={draft[r.enrollmentId] ?? ''}
                inputMode="decimal"
                autoComplete="off"
                placeholder="–"
                aria-label={`Nilai ${r.nama}`}
                aria-invalid={st === 'error'}
                aria-describedby={st === 'error' ? errId : undefined}
                onChange={(e) => { setDraft((p) => ({ ...p, [r.enrollmentId]: e.target.value })); if (st !== 'idle') mark(r.enrollmentId, { s: 'idle' }); }}
                onBlur={(e) => commit(r.enrollmentId, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { e.preventDefault(); (inputs.current[i + 1] ?? e.currentTarget).focus(); if (!inputs.current[i + 1]) e.currentTarget.blur(); }
                }}
                className="min-h-11 w-16 rounded-xl border border-stone-300 text-center text-base"
              />
              <span className="w-10 text-right font-semibold" title="Nilai akhir mapel (rata-rata semua TP, dibulatkan)">
                {g.final ?? <span className="font-normal text-stone-500">–</span>}
              </span>
            </div>
            <div className="min-h-4 pl-9 text-xs" aria-live="polite">
              {st === 'saving' && <span className="text-stone-600">Menyimpan…</span>}
              {st === 'saved' && <span className="text-teal-800">Tersimpan</span>}
              {st === 'error' && (
                <span id={errId} className="text-red-800">
                  {status[r.enrollmentId]?.msg}{' '}
                  <button type="button" className="underline" onClick={() => commit(r.enrollmentId, draft[r.enrollmentId] ?? '')}>Coba lagi</button>
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
