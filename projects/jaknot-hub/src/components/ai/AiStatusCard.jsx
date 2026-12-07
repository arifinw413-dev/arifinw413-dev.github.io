import { Bot, RefreshCw } from 'lucide-react';
import Card from '../common/Card';
import Badge from '../common/Badge';
import Button from '../common/Button';

const PHASE = {
  checking: { tone: 'neutral', label: 'Memeriksa...' },
  ready: { tone: 'success', label: 'Siap' },
  model_missing: { tone: 'warning', label: 'Model belum terpasang' },
  ollama_unreachable: { tone: 'error', label: 'Ollama tidak berjalan' },
  backend_offline: { tone: 'error', label: 'Backend belum berjalan' },
  error: { tone: 'error', label: 'Gangguan' },
};
const Cmd = ({ children }) => <code className="rounded bg-surface-container px-1 font-currency-tabular text-[12px]">{children}</code>;

export default function AiStatusCard({ status, onRecheck }) {
  const p = PHASE[status.phase] || PHASE.error;
  return (
    <Card className="flex flex-col gap-2 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bot size={17} className="text-primary" />
          <span className="font-title-sm text-title-sm font-semibold">Model lokal</span>
          {status.model && <span className="font-currency-tabular text-[12px] text-on-surface-variant">{status.model}</span>}
          <Badge tone={p.tone}>{p.label}</Badge>
        </div>
        <Button size="xs" variant="secondary" icon={RefreshCw} loading={status.phase === 'checking'} onClick={onRecheck}>Cek ulang</Button>
      </div>
      {status.phase === 'ready' && <p className="font-label-sm text-[11px] text-on-surface-variant">Berjalan di komputer ini lewat Ollama. Tidak ada data yang dikirim ke internet.</p>}
      {status.phase === 'ollama_unreachable' && <p className="text-body-sm text-on-surface-variant">Buka aplikasi Ollama (atau jalankan <Cmd>ollama serve</Cmd> di terminal), lalu klik "Cek ulang". JAKNOT HUB tidak menjalankan Ollama otomatis.</p>}
      {status.phase === 'model_missing' && <p className="text-body-sm text-on-surface-variant">Ollama berjalan, tetapi modelnya belum ada. Jalankan <Cmd>ollama pull {status.model}</Cmd> di terminal, lalu klik "Cek ulang".</p>}
      {status.phase === 'backend_offline' && <p className="text-body-sm text-on-surface-variant">Jalankan backend dengan <Cmd>npm run dev</Cmd> di folder <Cmd>server</Cmd>, lalu klik "Cek ulang".</p>}
      {status.phase === 'error' && <p className="text-body-sm text-on-surface-variant">{status.message}</p>}
    </Card>
  );
}
