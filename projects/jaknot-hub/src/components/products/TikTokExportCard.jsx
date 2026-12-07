import { useState } from 'react';
import { Download, AlertTriangle } from 'lucide-react';
import Card from '../common/Card';
import Button from '../common/Button';
import { useToast } from '../common/Toast';
import { api } from '../../services/apiClient';
import { describeTikTok } from '../../utils/tiktok';
import { formatRupiah } from '../../utils/format';

const when = (iso) => (iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-');

function Row({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-outline-variant/30 py-1.5 last:border-0">
      <dt className="font-label-sm text-[11px] uppercase text-on-surface-variant">{label}</dt>
      <dd className="min-w-0 truncate text-right font-body-sm text-body-sm text-on-surface">{children}</dd>
    </div>
  );
}

/** What was put into the last TikTok Shop file for this product, and how it differs from today. Live products only. */
export default function TikTokExportCard({ product, currentSellingPrice }) {
  const toast = useToast();
  const [tiktok, setTiktok] = useState(product.tiktok);
  const [busy, setBusy] = useState(false);
  const d = describeTikTok({ ...product, tiktok });
  if (!product.live || d.status === 'not_exported') return null;
  const last = tiktok.lastExport;

  const toggleLive = async () => {
    setBusy(true);
    try {
      setTiktok(await api.tiktok.markLive(product.id, d.status !== 'live'));
    } catch (e) {
      toast.show({ tone: 'error', title: 'Could not update the status', body: e.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 font-title-sm text-title-sm font-semibold text-on-surface"><Download size={15} className="text-primary" /> TikTok Shop export</h3>
        <Button size="sm" variant="secondary" loading={busy} onClick={toggleLive}>{d.status === 'live' ? 'Unmark live' : 'Mark live'}</Button>
      </div>
      <dl>
        <Row label="Status">{d.label}</Row>
        <Row label="Last export">{when(last?.exportedAt)}</Row>
        <Row label="Category">{last?.category || '-'}</Row>
        <Row label="Selling price then / now">{formatRupiah(last?.sellingPrice)} / {formatRupiah(currentSellingPrice)}</Row>
        <Row label="Supplier cost then / now">{formatRupiah(last?.supplierPrice)} / {formatRupiah(product.supplierPrice)}</Row>
        <Row label="Times exported">{tiktok.exportCount}</Row>
      </dl>
      {d.warnings.map((w) => (
        <p key={w.code} className="mt-2 flex items-start gap-1.5 text-[12px] text-amber-700">
          <AlertTriangle size={13} className="mt-0.5 shrink-0" />
          {w.code === 'SUPPLIER_OOS'
            ? 'The supplier is out of stock. Pause or deactivate this product in TikTok Seller Center.'
            : `Supplier cost ${formatRupiah(w.costChange, { signed: true })} since the export. If you keep the same markup, the TikTok price should be ${formatRupiah(currentSellingPrice)}.`}
        </p>
      ))}
      <p className="mt-2 text-[11px] text-outline">Exported means the file was generated here. Only you can confirm it went live on TikTok, so use Mark live after Seller Center accepts it.</p>
    </Card>
  );
}
