import { Bot } from 'lucide-react';
import { parseMarkdownLite } from '../../utils/markdownLite';
import { classNames } from '../../utils/format';

function Inline({ parts }) {
  return parts.map((p, i) => (p.bold ? <strong key={i}>{p.text}</strong> : p.code ? <code key={i} className="rounded bg-surface-container px-1 font-currency-tabular text-[12px]">{p.text}</code> : <span key={i}>{p.text}</span>));
}

/** Renders parsed markdown as plain React nodes (no HTML injection is possible). */
export function Rich({ text }) {
  return parseMarkdownLite(text).map((b, i) => {
    if (b.type === 'h') return <p key={i} className="font-title-sm text-title-sm font-semibold"><Inline parts={b.inline} /></p>;
    if (b.type === 'ul' || b.type === 'ol') {
      const List = b.type;
      return <List key={i} className={classNames('ml-5 flex flex-col gap-1', b.type === 'ul' ? 'list-disc' : 'list-decimal')}>{b.items.map((it, j) => <li key={j}><Inline parts={it} /></li>)}</List>;
    }
    return <p key={i}><Inline parts={b.inline} /></p>;
  });
}

function dataLine(ds) {
  if (!ds) return null;
  if (ds.empty) return 'Database produk masih kosong: tidak ada analisis produk.';
  return `Berdasarkan ${ds.productCount} produk di database${ds.sampleCount ? ` (${ds.sampleCount} contoh dikirim ke AI)` : ''}.`;
}

export default function ChatMessage({ m }) {
  if (m.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-body-sm text-on-primary">{m.content}</div>
      </div>
    );
  }
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-fixed text-primary"><Bot size={15} /></span>
      <div className="max-w-[90%] min-w-0">
        <div className="flex flex-col gap-2 break-words rounded-2xl rounded-tl-sm border border-outline-variant/50 bg-surface-container-lowest px-3.5 py-2.5 text-body-sm text-on-surface"><Rich text={m.content} /></div>
        {(m.dataStatus || m.elapsedMs) && (
          <p className="mt-1 px-1 font-label-sm text-[10px] text-outline">
            {dataLine(m.dataStatus)} {m.elapsedMs ? `· ${(m.elapsedMs / 1000).toFixed(0)} detik` : ''}
          </p>
        )}
      </div>
    </div>
  );
}
