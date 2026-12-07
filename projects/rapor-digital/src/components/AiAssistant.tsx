'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { ChatMessageView, ContextSummaryView } from '@/lib/ai/server/service';

const fmt = (n: number | null | undefined) =>
  n === null || n === undefined ? '–' : String(n).replace('.', ',');

function RichText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1 text-[13px] leading-relaxed">
      {lines.map((line, li) => {
        const parts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <p key={li} className={line === '' ? 'h-1' : undefined}>
            {parts.map((part, pi) =>
              part.startsWith('**') && part.endsWith('**') ? (
                <strong key={pi} className="font-semibold">
                  {part.slice(2, -2)}
                </strong>
              ) : (
                <span key={pi}>{part}</span>
              ),
            )}
          </p>
        );
      })}
    </div>
  );
}

function RobotIcon({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 3v3" />
      <circle cx="12" cy="2.5" r="1" fill="currentColor" stroke="none" />
      <rect x="4" y="6" width="16" height="12" rx="4" />
      <circle cx="9.2" cy="11.5" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="14.8" cy="11.5" r="1.1" fill="currentColor" stroke="none" />
      <path d="M9 15h6" />
      <path d="M2 11v2M22 11v2" />
    </svg>
  );
}

const QUICK_PROMPTS = [
  'Tampilkan siswa yang nilainya di bawah 75.',
  'Tampilkan rata-rata nilai seluruh siswa pada mata pelajaran yang sedang dipilih.',
  'Siapa siswa dengan nilai tertinggi?',
  'Tampilkan rekap nilai berdasarkan TP.',
];

export default function AiAssistant() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [panelState, setPanelState] = useState<'closed' | 'open' | 'minimized'>('closed');
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [context, setContext] = useState<ContextSummaryView | null>(null);
  const [messages, setMessages] = useState<ChatMessageView[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const listEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const loadedOnceRef = useRef(false);

  const kelas = searchParams.get('kelas');
  const smt = searchParams.get('smt');
  const mapel = searchParams.get('mapel');
  const tp = searchParams.get('tp');

  const fetchContextAndHistory = useCallback(async (showSpinner: boolean) => {
    if (showSpinner) setLoadingHistory(true);
    try {
      const q = new URLSearchParams({ pathname });
      if (kelas) q.set('kelas', kelas);
      if (smt) q.set('smt', smt);
      if (mapel) q.set('mapel', mapel);
      if (tp) q.set('tp', tp);

      const res = await fetch(`/api/ai/context?${q.toString()}`, { cache: 'no-store' });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          const data = (await res.json().catch(() => null)) as { error?: string } | null;
          setErrorMsg(data?.error ?? 'Akses AI Assistant memerlukan login admin.');
        }
        return;
      }
      const data = (await res.json()) as {
        context: ContextSummaryView;
        conversationId: string | null;
        messages: ChatMessageView[];
      };
      setContext(data.context);
      if (!loadedOnceRef.current) {
        loadedOnceRef.current = true;
        if (data.conversationId) setConversationId(data.conversationId);
        if (data.messages.length > 0) setMessages(data.messages);
      }
    } catch {
      // Abaikan jika gagal memuat konteks latar belakang
    } finally {
      if (showSpinner) setLoadingHistory(false);
    }
  }, [pathname, kelas, smt, mapel, tp]);

  useEffect(() => {
    if (panelState !== 'closed') {
      void fetchContextAndHistory(!loadedOnceRef.current);
    }
  }, [panelState, fetchContextAndHistory]);

  useEffect(() => {
    if (panelState === 'open') {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, panelState]);

  async function sendPrompt(textToSend?: string) {
    const text = (textToSend ?? input).trim();
    if (!text || loading) return;

    setErrorMsg(null);
    if (!textToSend) setInput('');
    const optimisticId = `tmp-${Date.now()}`;
    const optimisticUser: ChatMessageView = {
      id: optimisticId,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          message: text,
          conversationId,
          page: { pathname, kelas, smt, mapel, tp },
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        conversationId?: string | null;
        context?: ContextSummaryView;
        userMessage?: ChatMessageView;
        assistantMessage?: ChatMessageView;
      } | null;

      if (!res.ok || !data?.assistantMessage) {
        setErrorMsg(data?.error ?? 'Gagal menghubungi AI Assistant. Coba lagi.');
        return;
      }

      if (data.conversationId) setConversationId(data.conversationId);
      if (data.context) setContext(data.context);
      setMessages((prev) => [
        ...prev.map((m) => (m.id === optimisticId && data.userMessage ? data.userMessage : m)),
        data.assistantMessage!,
      ]);
    } catch {
      setErrorMsg('Koneksi ke server terputus. Periksa jaringan lalu coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmProposal(
    messageId: string,
    proposalId: string,
    action: 'apply' | 'cancel',
    fallbackToken?: string,
  ) {
    if (confirmingId) return;
    setErrorMsg(null);
    setConfirmingId(proposalId);

    try {
      const res = await fetch('/api/ai/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ proposalId, action, fallbackToken }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        status?: 'applied' | 'cancelled';
        message?: string;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok) {
        setErrorMsg(data?.error ?? 'Gagal memproses konfirmasi perubahan nilai.');
        return;
      }

      const nextStatus: 'applied' | 'cancelled' = data.status === 'applied' ? 'applied' : 'cancelled';
      setMessages((prev) => [
        ...prev.map((m) =>
          m.id === messageId && m.proposal
            ? { ...m, proposal: { ...m.proposal, status: nextStatus } }
            : m,
        ),
        {
          id: `confirm-${Date.now()}`,
          role: 'assistant',
          content: data.message ?? (nextStatus === 'applied' ? 'Perubahan nilai berhasil disimpan.' : 'Perubahan nilai dibatalkan.'),
          createdAt: new Date().toISOString(),
          kind: 'answer',
        },
      ]);

      if (nextStatus === 'applied') {
        router.refresh();
      }
    } catch {
      setErrorMsg('Koneksi terputus saat menyimpan perubahan nilai.');
    } finally {
      setConfirmingId(null);
    }
  }

  const contextLabel = context
    ? [
        context.classLabel ? `Kelas ${context.classLabel}` : null,
        context.semester ? `Smt ${context.semester}` : null,
        context.subjectName,
        context.activeTpUrutan ? `TP ${context.activeTpUrutan}` : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : 'Memuat konteks halaman…';

  // Tombol bulat mengambang saat tertutup
  if (panelState === 'closed') {
    return (
      <button
        type="button"
        onClick={() => {
          setPanelState('open');
          setTimeout(() => inputRef.current?.focus(), 60);
        }}
        aria-label="Buka AI Assistant Rapor"
        title="AI Assistant Rapor"
        className="group fixed right-4 bottom-[4.75rem] z-40 flex h-13 w-13 items-center justify-center rounded-full bg-teal-700 text-white shadow-lg shadow-teal-900/25 ring-2 ring-white transition-all duration-200 hover:scale-105 hover:bg-teal-800 active:scale-95 sm:right-6 sm:bottom-20"
      >
        <RobotIcon className="h-6 w-6 transition-transform duration-200 group-hover:-rotate-6" />
        <span className="sr-only">AI Assistant Rapor</span>
      </button>
    );
  }

  // Bilah ringkas saat diperkecil
  if (panelState === 'minimized') {
    return (
      <div
        role="region"
        aria-label="AI Assistant Rapor diperkecil"
        className="fixed right-4 bottom-[4.75rem] z-40 flex items-center gap-2 rounded-full border border-teal-700/20 bg-white py-1.5 pr-2 pl-3 shadow-lg sm:right-6 sm:bottom-20"
      >
        <button
          type="button"
          onClick={() => setPanelState('open')}
          className="flex items-center gap-2 text-left"
          aria-label="Perbesar AI Assistant Rapor"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-700 text-white">
            <RobotIcon className="h-4 w-4" />
          </span>
          <span className="text-xs font-semibold text-stone-800">
            AI Assistant Rapor
            {loading && <span className="ml-1.5 text-teal-700">· Memproses…</span>}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setPanelState('open')}
          aria-label="Buka kembali"
          title="Perbesar"
          className="flex h-8 w-8 items-center justify-center rounded-full text-stone-600 hover:bg-stone-100"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
            <path fillRule="evenodd" d="M14.77 12.79a.75.75 0 01-1.06-.02L10 8.832 6.29 12.77a.75.75 0 11-1.08-1.04l4.25-4.5a.75.75 0 011.08 0l4.25 4.5a.75.75 0 01-.02 1.06z" clipRule="evenodd" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => setPanelState('closed')}
          aria-label="Tutup"
          title="Tutup"
          className="flex h-8 w-8 items-center justify-center rounded-full text-stone-600 hover:bg-stone-100"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
            <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
          </svg>
        </button>
      </div>
    );
  }

  // Panel percakapan terbuka
  return (
    <section
      role="dialog"
      aria-label="AI Assistant Rapor"
      className="fixed inset-x-3 bottom-[4.75rem] z-40 flex h-[min(74dvh,560px)] flex-col overflow-hidden rounded-2xl border border-stone-200 bg-[#f6f7f5] shadow-2xl transition-all duration-200 sm:inset-x-auto sm:right-6 sm:bottom-20 sm:w-[410px]"
    >
      {/* Header */}
      <header className="flex items-center justify-between gap-2 bg-teal-700 px-3.5 py-3 text-white">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15">
            <RobotIcon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold leading-tight">AI Assistant Rapor</h2>
            <p className="truncate text-[11px] text-teal-100" title={contextLabel}>
              {contextLabel || 'Siap membantu'}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setPanelState('minimized')}
            aria-label="Perkecil"
            title="Perkecil"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-white/90 transition hover:bg-white/15"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
              <path fillRule="evenodd" d="M4 10a.75.75 0 01.75-.75h10.5a.75.75 0 010 1.5H4.75A.75.75 0 014 10z" clipRule="evenodd" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setPanelState('closed')}
            aria-label="Tutup"
            title="Tutup"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-white/90 transition hover:bg-white/15"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
              <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
            </svg>
          </button>
        </div>
      </header>

      {/* Riwayat percakapan */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {loadingHistory && (
          <p className="text-center text-xs text-stone-500">Memuat riwayat percakapan…</p>
        )}

        {!loadingHistory && messages.length === 0 && (
          <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-3.5 text-xs text-stone-700">
            <p className="font-semibold text-stone-900">Halo! Ada yang bisa dibantu?</p>
            <p className="leading-relaxed text-stone-600">
              Anda dapat menanyakan rekap nilai siswa atau memberi perintah ubah nilai. Setiap perubahan akan ditampilkan dalam tabel pratinjau untuk Anda konfirmasi terlebih dahulu.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendPrompt(q)}
                  className="rounded-xl border border-teal-700/25 bg-teal-50/70 px-2.5 py-1.5 text-left text-[11px] font-medium text-teal-900 transition hover:bg-teal-100"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => (
          <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div
              className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 shadow-xs ${
                m.role === 'user'
                  ? 'bg-teal-700 text-white'
                  : m.kind === 'error'
                    ? 'border border-red-200 bg-red-50 text-red-900'
                    : 'border border-stone-200 bg-white text-stone-800'
              }`}
            >
              <RichText text={m.content} />

              {/* Tabel hasil pertanyaan */}
              {m.table && m.table.rows.length > 0 && (
                <div className="mt-2.5 overflow-x-auto rounded-xl border border-stone-200">
                  <table className="min-w-full border-collapse text-xs">
                    <thead className="bg-stone-100 text-left text-stone-700">
                      <tr>
                        {m.table.headers.map((h, i) => (
                          <th key={i} className="px-2.5 py-1.5 font-semibold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {m.table.rows.map((row, ri) => (
                        <tr key={ri} className="border-t border-stone-200 bg-white">
                          {row.map((cell, ci) => (
                            <td key={ci} className="px-2.5 py-1.5">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Tombol pilihan disambiguasi (nama ganda / pilih TP) */}
              {m.choices && m.choices.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {m.choices.map((c, ci) => (
                    <button
                      key={ci}
                      type="button"
                      disabled={loading}
                      onClick={() => void sendPrompt(c.command)}
                      className="rounded-xl border border-teal-700 bg-white px-2.5 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-50 disabled:opacity-50"
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Pratinjau perubahan nilai + Konfirmasi wajib */}
              {m.proposal && (
                <div className="mt-3 space-y-2.5 rounded-xl border border-stone-200 bg-stone-50 p-2.5">
                  <p className="text-[11px] font-medium text-stone-600">
                    Kelas {m.proposal.classLabel} · Smt {m.proposal.semester} · {m.proposal.subjectName} · TP {m.proposal.tpUrutan}
                  </p>

                  <div className="max-h-48 overflow-auto rounded-lg border border-stone-200 bg-white">
                    <table className="min-w-full border-collapse text-xs">
                      <thead className="sticky top-0 bg-stone-100 text-stone-700">
                        <tr>
                          <th className="px-2.5 py-1.5 text-left font-semibold">Nama siswa</th>
                          <th className="px-2.5 py-1.5 text-right font-semibold">Nilai lama</th>
                          <th className="px-2.5 py-1.5 text-right font-semibold">Nilai baru</th>
                        </tr>
                      </thead>
                      <tbody>
                        {m.proposal.items.map((it) => (
                          <tr key={it.enrollmentId} className="border-t border-stone-200">
                            <td className="px-2.5 py-1.5 font-medium text-stone-800">{it.studentName}</td>
                            <td className="px-2.5 py-1.5 text-right text-stone-500">{fmt(it.oldScore)}</td>
                            <td className="px-2.5 py-1.5 text-right font-semibold text-teal-800">
                              {it.newScore === null ? '(hapus)' : fmt(it.newScore)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {m.proposal.skippedNotes.length > 0 && (
                    <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-amber-800">
                      {m.proposal.skippedNotes.slice(0, 4).map((note, ni) => (
                        <li key={ni}>{note}</li>
                      ))}
                      {m.proposal.skippedNotes.length > 4 && (
                        <li>…dan {m.proposal.skippedNotes.length - 4} siswa lain belum bernilai (dilewati).</li>
                      )}
                    </ul>
                  )}

                  {m.proposal.status === 'pending' && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        disabled={confirmingId === m.proposal.proposalId || loading}
                        onClick={() =>
                          void handleConfirmProposal(
                            m.id,
                            m.proposal!.proposalId,
                            'apply',
                            m.proposal!.fallbackToken,
                          )
                        }
                        className="min-h-10 flex-1 rounded-xl bg-teal-700 px-3 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50"
                      >
                        {confirmingId === m.proposal.proposalId ? 'Menyimpan…' : 'Terapkan Perubahan'}
                      </button>
                      <button
                        type="button"
                        disabled={confirmingId === m.proposal.proposalId || loading}
                        onClick={() =>
                          void handleConfirmProposal(
                            m.id,
                            m.proposal!.proposalId,
                            'cancel',
                            m.proposal!.fallbackToken,
                          )
                        }
                        className="min-h-10 rounded-xl border border-stone-300 bg-white px-3 text-xs font-semibold text-stone-700 transition hover:bg-stone-100 disabled:opacity-50"
                      >
                        Batalkan
                      </button>
                    </div>
                  )}

                  {m.proposal.status === 'applied' && (
                    <p className="rounded-lg bg-teal-50 px-2.5 py-1.5 text-[11px] font-semibold text-teal-900">
                      Perubahan sudah diterapkan ke database.
                    </p>
                  )}

                  {m.proposal.status === 'cancelled' && (
                    <p className="rounded-lg bg-stone-200/80 px-2.5 py-1.5 text-[11px] font-medium text-stone-700">
                      Dibatalkan — tidak ada nilai yang berubah.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-start">
            <div className="flex items-center gap-2 rounded-2xl border border-stone-200 bg-white px-3.5 py-2.5 text-xs text-stone-600 shadow-xs">
              <span className="flex gap-1" aria-hidden="true">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-700 [animation-delay:0ms]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-700 [animation-delay:150ms]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-700 [animation-delay:300ms]" />
              </span>
              <span>AI sedang memproses…</span>
            </div>
          </div>
        )}

        {errorMsg && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {errorMsg}
          </div>
        )}

        <div ref={listEndRef} />
      </div>

      {/* Kolom ketik perintah & tombol kirim */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendPrompt();
        }}
        className="flex items-end gap-2 border-t border-stone-200 bg-white p-2.5"
      >
        <textarea
          ref={inputRef}
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void sendPrompt();
            }
          }}
          placeholder="Ketik pertanyaan atau perintah nilai…"
          aria-label="Perintah untuk AI Assistant"
          disabled={loading}
          className="max-h-24 min-h-11 flex-1 resize-none rounded-xl border border-stone-300 bg-stone-50 px-3 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-700 focus:bg-white focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={loading || input.trim() === ''}
          className="min-h-11 shrink-0 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 active:scale-95 disabled:opacity-45"
        >
          Kirim
        </button>
      </form>
    </section>
  );
}
