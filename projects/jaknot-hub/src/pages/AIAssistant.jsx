import { useEffect, useRef, useState } from 'react';
import { Bot, Send, AlertTriangle, X } from 'lucide-react';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import AiStatusCard from '../components/ai/AiStatusCard';
import ChatMessage, { Rich } from '../components/ai/ChatMessage';
import { useAiChat, MAX_MESSAGE_CHARS } from '../hooks/useAiChat';
import { classNames } from '../utils/format';

const SUGGESTIONS = [
  'Bagaimana cara memulai bisnis dropship?',
  'Bagaimana menentukan harga jual di Shopee?',
  'Apa strategi memilih produk yang potensial?',
  'Analisis katalog produk saya.',
];

function welcomeText(stats, phase) {
  const intro = 'Halo! Saya **Analis Bisnis JAKNOT HUB**. Saya bisa membantu memilih produk, memahami harga dan fee marketplace, menyusun listing Shopee/TikTok Shop, dan menjelaskan cara memakai JAKNOT HUB.';
  if (phase === 'backend_offline' || !stats) return intro;
  if (stats.total === 0) return `${intro}\n\n**Database produk Anda masih kosong**, jadi analisis produk belum bisa dilakukan. Impor produk dari supplier di menu Supplier Catalog, lalu tanyakan lagi.`;
  return `${intro}\n\nSaat ini ada **${stats.total} produk** di database Anda. Saya tidak punya data penjualan atau pesanan, jadi saran saya berdasarkan data katalog.`;
}

export default function AIAssistant() {
  const chat = useAiChat();
  const [text, setText] = useState('');
  const scroller = useRef(null);
  const canSend = chat.ready && !chat.loading && text.trim().length > 0 && text.length <= MAX_MESSAGE_CHARS;
  const noUserYet = !chat.messages.some((m) => m.role === 'user');

  useEffect(() => { if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight; }, [chat.messages, chat.loading, chat.error]);

  const submit = (e) => {
    e?.preventDefault();
    if (!canSend) return;
    chat.ask(text);
    setText('');
  };
  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div>
        <h2 className="font-headline-lg-mobile text-headline-lg-mobile tracking-tight text-on-surface md:font-headline-lg md:text-headline-lg">AI Assistant</h2>
        <p className="font-body-sm text-body-sm text-on-surface-variant">Analis bisnis dropship yang berjalan lokal di komputer Anda.</p>
      </div>

      <AiStatusCard status={chat.status} onRecheck={chat.checkStatus} />

      <Card className="flex flex-col">
        <div ref={scroller} role="log" aria-live="polite" aria-label="Percakapan" className="flex max-h-[55vh] min-h-[16rem] flex-col gap-3 overflow-y-auto p-4">
          <div className="flex items-start gap-2" data-testid="welcome">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-fixed text-primary"><Bot size={15} /></span>
            <div className="flex max-w-[90%] flex-col gap-2 rounded-2xl rounded-tl-sm border border-outline-variant/50 bg-surface-container-lowest px-3.5 py-2.5 text-body-sm"><Rich text={welcomeText(chat.stats, chat.status.phase)} /></div>
          </div>

          {noUserYet && (
            <div className="flex flex-wrap gap-2 pl-9" aria-label="Pertanyaan yang disarankan">
              {SUGGESTIONS.map((q) => (
                <button key={q} type="button" disabled={!chat.ready || chat.loading} onClick={() => chat.ask(q)}
                  className="rounded-full border border-outline-variant/70 bg-surface-container-low px-3 py-1.5 text-left font-label-sm text-label-sm text-on-surface hover:bg-primary-fixed/50 disabled:cursor-not-allowed disabled:opacity-50">{q}</button>
              ))}
            </div>
          )}

          {chat.messages.map((m) => <ChatMessage key={m.id} m={m} />)}

          {chat.loading && (
            <div className="flex items-start gap-2" role="status" data-testid="loading">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-fixed text-primary"><Bot size={15} /></span>
              <div className="rounded-2xl rounded-tl-sm border border-outline-variant/50 bg-surface-container-lowest px-3.5 py-2.5">
                <span className="flex gap-1" aria-hidden="true">{[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-outline" style={{ animationDelay: `${i * 150}ms` }} />)}</span>
                <p className="mt-1 font-label-sm text-[11px] text-on-surface-variant">AI sedang menyusun jawaban... model lokal bisa memerlukan 30-90 detik di komputer tanpa GPU.</p>
              </div>
            </div>
          )}
        </div>

        {chat.error && (
          <div role="alert" className="mx-4 mb-3 flex items-start justify-between gap-2 rounded-lg bg-error-container/40 p-2.5 text-body-sm text-on-error-container">
            <span className="flex items-start gap-1.5"><AlertTriangle size={15} className="mt-0.5 shrink-0" /><span>{chat.error.message}</span></span>
            <span className="flex shrink-0 items-center gap-2">
              {chat.error.retryable && <button type="button" onClick={chat.retry} className="font-label-sm text-label-sm font-semibold underline">Coba lagi</button>}
              <button type="button" aria-label="Tutup pesan error" onClick={chat.dismissError}><X size={14} /></button>
            </span>
          </div>
        )}

        <form onSubmit={submit} className="flex items-end gap-2 border-t border-outline-variant/40 p-3">
          <div className="min-w-0 flex-1">
            <textarea aria-label="Pesan untuk AI" rows={2} value={text} maxLength={MAX_MESSAGE_CHARS} disabled={!chat.ready}
              onChange={(e) => setText(e.target.value)} onKeyDown={onKeyDown}
              placeholder={chat.ready ? 'Tulis pertanyaan Anda... (Enter kirim, Shift+Enter baris baru)' : 'Asisten belum siap. Lihat status di atas.'}
              className="w-full resize-none rounded-lg border border-outline-variant bg-white px-3 py-2 text-body-sm outline-none focus:border-primary-container disabled:bg-surface-container-low disabled:text-outline" />
            <p className={classNames('text-right font-label-sm text-[10px]', text.length > MAX_MESSAGE_CHARS * 0.9 ? 'text-error' : 'text-outline')}><span data-testid="char-count">{text.length}</span>/{MAX_MESSAGE_CHARS}</p>
          </div>
          <Button type="submit" icon={Send} disabled={!canSend} loading={chat.loading} aria-label="Kirim pesan">Kirim</Button>
        </form>
      </Card>

      <p className="font-label-sm text-[11px] text-on-surface-variant">
        AI hanya membaca data katalog Anda dan tidak mengubah apa pun. Tidak ada data penjualan atau pesanan, dan Shopee/TikTok Shop belum terhubung lewat API. Jawaban model kecil bisa keliru: periksa kembali sebelum memutuskan.
      </p>
    </div>
  );
}
