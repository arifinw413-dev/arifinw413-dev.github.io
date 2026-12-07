'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  applyAssistantPlan, cancelAssistantPlan, chooseAssistantOption, clearAssistantHistory,
  loadAssistantHistory, sendAssistantMessage, type PlanStatus,
} from '@/app/(app)/assistant/actions';
import { fmt } from '@/lib/assistant/plan.ts';
import type { AssistantReply, ClarifyOption, Draft } from '@/lib/assistant/types.ts';

type Msg = { key: string; role: 'user' | 'assistant'; text: string; reply?: AssistantReply };
type Status = PlanStatus | 'applying';
type Pending = { draft: Draft; options: ClarifyOption[] } | null;

const WELCOME: Msg = {
  key: 'welcome', role: 'assistant',
  text: 'Halo! Saya bisa menjawab pertanyaan tentang nilai dan membantu mengubah nilai TP. Setiap perubahan selalu saya tampilkan dulu sebagai pratinjau, dan baru disimpan setelah Anda menekan “Terapkan Perubahan”.',
  reply: { kind: 'text', text: '', suggestions: ['Tampilkan siswa yang nilainya di bawah 75', 'Berapa rata-rata nilai kelas?', 'Siapa nilai tertinggi?', 'Ubah nilai Aditya menjadi 85 pada TP 1'] },
};
const STATUS_TEXT: Record<string, string> = { applied: 'Sudah diterapkan', cancelled: 'Dibatalkan', expired: 'Pratinjau kedaluwarsa', failed: 'Gagal diterapkan' };

let counter = 0;
const nextKey = () => `m${Date.now()}-${counter++}`;

function RobotIcon({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="8" width="16" height="11" rx="3" /><path d="M12 8V5" /><circle cx="12" cy="4" r="1" />
      <circle cx="9" cy="13" r="1" fill="currentColor" /><circle cx="15" cy="13" r="1" fill="currentColor" />
      <path d="M9.5 16.5h5" /><path d="M2 12v3M22 12v3" />
    </svg>
  );
}

export default function AssistantWidget() {
  const pathname = usePathname();
  const sp = useSearchParams();
  const context = { classId: sp.get('kelas') ?? undefined, termId: sp.get('smt') ?? undefined, classSubjectId: sp.get('mapel') ?? undefined, goalId: sp.get('tp') ?? undefined };

  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([WELCOME]);
  const [loaded, setLoaded] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [pending, setPending] = useState<Pending>(null);
  const [plans, setPlans] = useState<Record<string, Status>>({});
  const bottom = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const push = useCallback((m: Omit<Msg, 'key'>) => setMsgs((p) => [...p, { ...m, key: nextKey() }]), []);

  // Muat riwayat sekali, saat panel pertama dibuka.
  useEffect(() => {
    if (!open || loaded) return;
    setLoaded(true);
    loadAssistantHistory().then((h) => {
      if (h.items.length > 0) {
        setMsgs([WELCOME, ...h.items.map((i) => ({ key: i.id, role: i.role, text: i.text, reply: i.reply }))]);
        setPlans((p) => ({ ...p, ...h.planStatus }));
        const last = h.items[h.items.length - 1];
        if (last?.reply?.kind === 'clarify') setPending({ draft: last.reply.draft, options: last.reply.options });
      }
    }).catch(() => { /* riwayat tidak wajib */ });
  }, [open, loaded]);

  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [msgs, busy, open, minimized]);
  useEffect(() => { if (open && !minimized) inputRef.current?.focus(); }, [open, minimized]);
  useEffect(() => {
    if (!busy) { setElapsed(0); return; }
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [busy]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  function handleReply(reply: AssistantReply) {
    push({ role: 'assistant', text: reply.text, reply });
    setPending(reply.kind === 'clarify' ? { draft: reply.draft, options: reply.options } : null);
    if (reply.kind === 'preview') setPlans((p) => ({ ...p, [reply.planId]: 'pending' }));
  }

  async function send(raw: string) {
    const text = raw.trim();
    if (!text || busy) return;
    push({ role: 'user', text });
    setInput('');
    setBusy(true);
    const reply = await sendAssistantMessage({ message: text, context, pending }).catch((): AssistantReply => ({ kind: 'error', text: 'Koneksi ke server terputus. Coba lagi.' }));
    handleReply(reply);
    setBusy(false);
  }

  async function choose(o: ClarifyOption) {
    if (!pending || busy) return;
    push({ role: 'user', text: o.label });
    setBusy(true);
    const reply = await chooseAssistantOption({ draft: pending.draft, patch: o.patch, label: o.label }).catch((): AssistantReply => ({ kind: 'error', text: 'Koneksi ke server terputus. Coba lagi.' }));
    handleReply(reply);
    setBusy(false);
  }

  async function apply(planId: string) {
    setPlans((p) => ({ ...p, [planId]: 'applying' }));
    const r = await applyAssistantPlan(planId).catch(() => ({ ok: false, text: 'Koneksi ke server terputus. Tidak ada nilai yang berubah.' }));
    setPlans((p) => ({ ...p, [planId]: r.ok ? 'applied' : 'failed' }));
    push({ role: 'assistant', text: r.text, reply: r.ok ? { kind: 'text', text: r.text } : { kind: 'error', text: r.text } });
  }

  async function cancel(planId: string) {
    const r = await cancelAssistantPlan(planId).catch(() => ({ ok: false, text: 'Pembatalan gagal. Coba lagi.' }));
    setPlans((p) => ({ ...p, [planId]: r.ok ? 'cancelled' : (p[planId] ?? 'pending') }));
    push({ role: 'assistant', text: r.text, reply: { kind: 'text', text: r.text } });
  }

  async function clearHistory() {
    const r = await clearAssistantHistory().catch(() => ({ ok: false }));
    if (r.ok) { setMsgs([WELCOME]); setPending(null); }
  }

  // Di halaman pemeriksaan OCR ada bilah konfirmasi di bawah; tombol dinaikkan agar tidak menutupinya.
  const raised = /^\/nilai\/foto\/[^/]+/.test(pathname ?? '');
  const spot = raised ? 'bottom-80' : 'bottom-[4.75rem]';
  const lastKey = msgs[msgs.length - 1]?.key;

  if (!open) {
    return (
      <button type="button" onClick={() => { setOpen(true); setMinimized(false); }} aria-label="Buka AI Assistant Rapor" aria-expanded="false"
        className={`fixed right-3 ${spot} z-40 flex h-12 w-12 items-center justify-center rounded-full bg-teal-700 text-white shadow-lg ring-2 ring-white transition duration-150 hover:scale-110 hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 active:scale-95 motion-reduce:transition-none motion-reduce:hover:scale-100`}>
        <RobotIcon />
      </button>
    );
  }

  if (minimized) {
    return (
      <div role="region" aria-label="AI Assistant Rapor (diperkecil)" className={`fixed right-3 ${spot} z-40 flex h-12 w-64 items-center gap-2 rounded-full bg-teal-700 px-3 text-white shadow-lg`}>
        <RobotIcon className="h-5 w-5" />
        <span className="flex-1 truncate text-sm font-semibold">AI Assistant Rapor{busy ? ' · memproses…' : ''}</span>
        <button type="button" onClick={() => setMinimized(false)} aria-label="Perbesar" className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-teal-600">▲</button>
        <button type="button" onClick={() => setOpen(false)} aria-label="Tutup" className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-teal-600">✕</button>
      </div>
    );
  }

  return (
    <section role="dialog" aria-label="AI Assistant Rapor"
      className="fixed inset-x-3 bottom-[4.75rem] z-50 flex h-[min(34rem,calc(100dvh-7.5rem))] flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl sm:inset-x-auto sm:right-3 sm:w-[26rem]">
      <header className="flex items-center gap-2 bg-teal-700 px-3 py-2 text-white">
        <RobotIcon className="h-5 w-5" />
        <h2 className="flex-1 text-sm font-semibold">AI Assistant Rapor</h2>
        <Link href="/audit-ai" className="flex min-h-8 items-center rounded px-2 text-xs hover:bg-teal-600" title="Riwayat perubahan nilai oleh AI">Audit</Link>
        <button type="button" onClick={clearHistory} className="min-h-8 rounded px-2 text-xs hover:bg-teal-600" title="Hapus riwayat percakapan">Bersihkan</button>
        <button type="button" onClick={() => setMinimized(true)} aria-label="Perkecil" className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-teal-600">▼</button>
        <button type="button" onClick={() => setOpen(false)} aria-label="Tutup" className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-teal-600">✕</button>
      </header>

      <div role="log" aria-live="polite" className="flex flex-1 flex-col gap-3 overflow-y-auto bg-stone-50 p-3">
        {msgs.map((m) => (
          <Bubble key={m.key} msg={m} isLast={m.key === lastKey} pendingOn={!!pending && !busy} plans={plans}
            onSuggest={send} onChoose={choose} onApply={apply} onCancel={cancel} />
        ))}
        {busy && (
          <div role="status" className="flex items-center gap-2 self-start rounded-2xl bg-white px-3 py-2 text-sm text-stone-700 shadow-sm">
            <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-teal-700 border-t-transparent motion-reduce:animate-none" aria-hidden="true" />
            AI sedang memproses…{elapsed >= 5 ? ` (${elapsed} dtk)` : ''}
          </div>
        )}
        <div ref={bottom} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="flex items-center gap-2 border-t border-stone-200 bg-white p-2">
        <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} maxLength={500} disabled={busy}
          placeholder="Ketik perintah atau pertanyaan…" aria-label="Pesan untuk AI Assistant"
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-stone-300 px-3 text-base disabled:bg-stone-100" />
        <button type="submit" disabled={busy || input.trim() === ''} className="min-h-11 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white disabled:opacity-50">Kirim</button>
      </form>
    </section>
  );
}

function Bubble({ msg, isLast, pendingOn, plans, onSuggest, onChoose, onApply, onCancel }: {
  msg: Msg; isLast: boolean; pendingOn: boolean; plans: Record<string, Status>;
  onSuggest: (t: string) => void; onChoose: (o: ClarifyOption) => void; onApply: (id: string) => void; onCancel: (id: string) => void;
}) {
  if (msg.role === 'user') {
    return <div className="max-w-[85%] self-end rounded-2xl rounded-br-sm bg-teal-700 px-3 py-2 text-sm text-white">{msg.text}</div>;
  }
  const r = msg.reply;
  const chip = 'min-h-10 rounded-full border border-teal-700 bg-white px-3 py-1 text-left text-sm text-teal-800 hover:bg-teal-50 disabled:opacity-50';
  return (
    <div className="flex max-w-[95%] flex-col gap-2 self-start">
      {(!r || r.kind !== 'preview') && msg.text !== '' && (
        <p className={`whitespace-pre-line rounded-2xl rounded-bl-sm px-3 py-2 text-sm shadow-sm ${r?.kind === 'error' ? 'bg-red-50 text-red-900' : 'bg-white text-stone-900'}`} role={r?.kind === 'error' ? 'alert' : undefined}>{msg.text}</p>
      )}
      {r?.kind === 'text' && r.suggestions && (
        <div className="flex flex-wrap gap-2">{r.suggestions.map((s) => <button key={s} type="button" className={chip} onClick={() => onSuggest(s)}>{s}</button>)}</div>
      )}
      {r?.kind === 'table' && (
        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
          <table className="min-w-full text-xs">
            <thead><tr className="bg-stone-100 text-left">{r.columns.map((c) => <th key={c} className="px-2 py-1.5 font-semibold">{c}</th>)}</tr></thead>
            <tbody>{r.rows.map((row, i) => <tr key={i} className="border-t border-stone-100">{row.map((c, j) => <td key={j} className="px-2 py-1.5">{c}</td>)}</tr>)}</tbody>
          </table>
          {r.note && <p className="border-t border-stone-100 px-2 py-1.5 text-xs text-stone-600">{r.note}</p>}
        </div>
      )}
      {r?.kind === 'clarify' && (
        <div className="flex flex-wrap gap-2">
          {r.options.map((o) => <button key={o.label} type="button" disabled={!(isLast && pendingOn)} className={chip} onClick={() => onChoose(o)}>{o.label}</button>)}
        </div>
      )}
      {r?.kind === 'preview' && (() => {
        const st = plans[r.planId] ?? 'pending';
        return (
          <div className="flex flex-col gap-2 rounded-2xl border border-teal-200 bg-white p-3 shadow-sm">
            <p className="text-sm">{r.text}</p>
            <p className="text-sm font-semibold">{r.summary}</p>
            <div className="overflow-x-auto rounded-lg border border-stone-200">
              <table className="min-w-full text-xs">
                <thead><tr className="bg-stone-100 text-left"><th className="px-2 py-1.5">No</th><th className="px-2 py-1.5">Nama siswa</th><th className="px-2 py-1.5 text-right">Nilai lama</th><th className="px-2 py-1.5 text-right">Nilai baru</th></tr></thead>
                <tbody>{r.items.map((it) => (
                  <tr key={it.enrollmentId} className="border-t border-stone-100">
                    <td className="px-2 py-1.5">{it.nomor}</td><td className="px-2 py-1.5">{it.nama}</td>
                    <td className="px-2 py-1.5 text-right">{fmt(it.oldValue)}</td><td className="px-2 py-1.5 text-right font-semibold">{fmt(it.newValue)}</td>
                  </tr>))}</tbody>
              </table>
            </div>
            {r.notes.map((n, i) => <p key={i} className="text-xs text-amber-900">{n}</p>)}
            {st === 'pending' || st === 'applying' ? (
              <div className="flex gap-2">
                <button type="button" disabled={st === 'applying'} onClick={() => onApply(r.planId)} className="min-h-11 flex-1 rounded-xl bg-teal-700 text-sm font-semibold text-white disabled:opacity-60">{st === 'applying' ? 'Menyimpan…' : 'Terapkan Perubahan'}</button>
                <button type="button" disabled={st === 'applying'} onClick={() => onCancel(r.planId)} className="min-h-11 rounded-xl border border-stone-300 px-4 text-sm font-semibold disabled:opacity-60">Batalkan</button>
              </div>
            ) : (
              <p className={`rounded-lg px-3 py-2 text-sm font-semibold ${st === 'applied' ? 'bg-teal-50 text-teal-900' : 'bg-stone-100 text-stone-700'}`}>{STATUS_TEXT[st] ?? st}</p>
            )}
          </div>
        );
      })()}
    </div>
  );
}
