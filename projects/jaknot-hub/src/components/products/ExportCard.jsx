import { useState } from 'react';
import { Download, AlertTriangle } from 'lucide-react';
import Card from '../common/Card';
import Button from '../common/Button';
import { useToast } from '../common/Toast';
import { useSettings } from '../../hooks/useSettings';
import { api } from '../../services/apiClient';
import { calculatePricing, LISTING_PRICE_STEP } from '../../utils/pricing';
import { describeExport, MARKETPLACES } from '../../utils/tiktok';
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

/** One marketplace: what was put into the last file for this product, and how it differs from today. */
function MarketplaceBlock({ product, marketplace, settings }) {
  const toast = useToast();
  const [info, setInfo] = useState(product[marketplace]);
  const [busy, setBusy] = useState(false);
  const d = describeExport({ ...product, [marketplace]: info }, marketplace);
  if (d.status === 'not_exported') return null;
  const last = info.lastExport;
  const m = settings?.pricing?.[marketplace];
  const nowPrice = m ? calculatePricing({ supplierPrice: product.supplierPrice, packingFee: settings.pricing.packingFee, markupPct: m.markupPct, marketplaceFeePct: m.marketplaceFeePct, additionalCosts: 0, roundUpTo: LISTING_PRICE_STEP }).sellingPrice : null;

  const toggleLive = async () => {
    setBusy(true);
    try {
      setInfo(await api.markLive(product.id, marketplace, d.status !== 'live'));
    } catch (e) {
      toast.show({ tone: 'error', title: 'Could not update the status', body: e.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-label-sm text-[12px] font-semibold text-on-surface">{MARKETPLACES[marketplace]}</h4>
        <Button size="sm" variant="secondary" loading={busy} onClick={toggleLive}>{d.status === 'live' ? 'Unmark live' : 'Mark live'}</Button>
      </div>
      <dl>
        <Row label="Status">{d.label}</Row>
        <Row label="Last export">{when(last?.exportedAt)}</Row>
        <Row label="Category">{last?.category || '-'}</Row>
        <Row label="Selling price then / now">{formatRupiah(last?.sellingPrice)} / {nowPrice ? formatRupiah(nowPrice) : '-'}</Row>
        <Row label="Supplier cost then / now">{formatRupiah(last?.supplierPrice)} / {formatRupiah(product.supplierPrice)}</Row>
        <Row label="Times exported">{info.exportCount}</Row>
      </dl>
      {d.warnings.map((w) => (
        <p key={w.code} className="mt-1 flex items-start gap-1.5 text-[12px] text-amber-700">
          <AlertTriangle size={13} className="mt-0.5 shrink-0" />
          {w.code === 'SUPPLIER_OOS'
            ? `The supplier is out of stock. Pause or deactivate this product in ${MARKETPLACES[marketplace]} Seller Center.`
            : `Supplier cost ${formatRupiah(w.costChange, { signed: true })} since the export.${nowPrice ? ` With the same markup the ${MARKETPLACES[marketplace]} price should be ${formatRupiah(nowPrice)}.` : ''}`}
        </p>
      ))}
    </div>
  );
}

/** Export history of one live product on every marketplace it was exported to. */
export default function ExportCard({ product }) {
  const { settings } = useSettings();
  const exported = Object.keys(MARKETPLACES).filter((mp) => product[mp] && product[mp].status !== 'not_exported');
  if (!product.live || !exported.length) return null;
  return (
    <Card className="flex flex-col gap-3 p-4">
      <h3 className="flex items-center gap-1.5 font-title-sm text-title-sm font-semibold text-on-surface"><Download size={15} className="text-primary" /> Marketplace export</h3>
      {exported.map((mp) => <MarketplaceBlock key={mp} product={product} marketplace={mp} settings={settings} />)}
      <p className="text-[11px] text-outline">Exported means the file was generated here. Only you can confirm it went live, so use Mark live after the marketplace accepts it.</p>
    </Card>
  );
}
