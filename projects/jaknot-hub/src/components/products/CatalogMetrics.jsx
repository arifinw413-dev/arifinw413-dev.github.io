import { Boxes, CheckCircle2, AlertTriangle, Sparkles, Zap } from 'lucide-react';
import Card from '../common/Card';
import Skeleton from '../common/Skeleton';
import { formatCount, formatPercent } from '../../utils/format';

function Tile({ label, icon: Icon, iconClass, value, valueClass, unit, foot, footClass }) {
  return (
    <Card className="flex flex-col gap-1 p-3.5">
      <div className="flex items-center justify-between">
        <span className="font-label-sm text-label-sm uppercase text-on-surface-variant">{label}</span>
        <Icon size={15} className={iconClass} />
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className={`font-currency-tabular text-[24px] font-semibold leading-8 ${valueClass}`}>{value}</span>
        {unit && <span className="font-label-sm text-label-sm text-on-surface-variant">{unit}</span>}
      </div>
      <span className={`flex items-center gap-1 font-label-sm text-[11px] ${footClass}`}>{foot}</span>
    </Card>
  );
}

/** Supplier-wide metrics (all 14,820 JakartaNotebook SKUs; not your own products). */
export default function CatalogMetrics({ metrics }) {
  if (!metrics) {
    return (
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[102px]" />)}
      </div>
    );
  }
  if (metrics.live) {
    return (
      <section aria-label="Catalog metrics" className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">Imported Catalog</h2>
          <span className="rounded bg-tertiary-fixed/60 px-2 py-0.5 font-label-sm text-label-sm text-on-tertiary-fixed-variant">LIVE · local database</span>
        </div>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          <Tile label="Imported Products" icon={Boxes} iconClass="text-secondary" value={formatCount(metrics.totalSkus)} valueClass="text-on-surface" unit="SKUs" foot="From JakartaNotebook" footClass="text-primary" />
          <Tile label="In Stock" icon={CheckCircle2} iconClass="text-tertiary" value={formatCount(metrics.availableStock)} valueClass="text-tertiary" unit={metrics.totalSkus ? formatPercent((metrics.availableStock / metrics.totalSkus) * 100) : '-'} foot="Quantity not published" footClass="text-on-surface-variant" />
          <Tile label="Out of Stock" icon={AlertTriangle} iconClass="text-error" value={formatCount(metrics.outOfStock)} valueClass="text-error" unit="items" foot="Do not list" footClass="text-error" />
          <Tile label="Added Today" icon={Sparkles} iconClass="text-primary" value={`+${formatCount(metrics.newToday)}`} valueClass="text-primary" unit="SKUs" foot="Ready for evaluation" footClass="text-on-surface-variant" />
        </div>
      </section>
    );
  }
  const availPct = (metrics.availableStock / metrics.totalSkus) * 100;
  return (
    <section aria-label="Catalog metrics" className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">Catalog Metric Stream</h2>
        <span className="rounded bg-primary-fixed px-2 py-0.5 font-label-sm text-label-sm text-on-primary-fixed">Auto-Sync: 120s (demo)</span>
      </div>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Tile label="Total Products" icon={Boxes} iconClass="text-secondary" value={formatCount(metrics.totalSkus)} valueClass="text-on-surface" unit="SKUs"
          foot={<><Zap size={11} /> Supplier-wide</>} footClass="text-primary" />
        <Tile label="Available Stock" icon={CheckCircle2} iconClass="text-tertiary" value={formatCount(metrics.availableStock)} valueClass="text-tertiary" unit={formatPercent(availPct)}
          foot="Jakarta Hub prime" footClass="text-on-surface-variant" />
        <Tile label="Out of Stock" icon={AlertTriangle} iconClass="text-error" value={formatCount(metrics.outOfStock)} valueClass="text-error" unit="items"
          foot="Auto-unlisted on Shopee" footClass="text-error" />
        <Tile label="New Today" icon={Sparkles} iconClass="text-primary" value={`+${formatCount(metrics.newToday)}`} valueClass="text-primary" unit="SKUs"
          foot="Ready for evaluation" footClass="text-on-surface-variant" />
      </div>
    </section>
  );
}
