import { ArrowRight, Tags } from 'lucide-react';
import { Link } from 'react-router-dom';
import Card from '../common/Card';
import Badge from '../common/Badge';
import Skeleton from '../common/Skeleton';
import { useAsync } from '../../hooks/useAsync';
import { dashboardService } from '../../services';
import { formatRupiah, formatNumber, formatPercent } from '../../utils/format';
import { PRICING_DEFAULTS } from '../../utils/pricing';

export default function PriceChanges() {
  const { data, loading } = useAsync(() => dashboardService.getPriceChanges(), []);

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Tags size={17} className="text-primary" />
          <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">Margin Guard Adjustments</h2>
        </div>
        <span className="font-label-sm text-label-sm font-semibold text-tertiary">+{PRICING_DEFAULTS.markupPct}% Target</span>
      </div>

      <div className="mt-1 flex flex-col gap-2">
        {loading && <Skeleton className="h-28" />}
        {data?.map((c) => {
          const up = c.delta > 0;
          return (
            <Card key={c.sku} className="flex flex-col gap-2 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link to={`/catalog/${c.sku}`} className="block truncate font-title-sm text-title-sm font-semibold text-on-surface hover:text-primary">
                    {c.product.name}
                  </Link>
                  <span className={`mt-0.5 block font-label-sm text-[11px] ${up ? 'text-on-surface-variant' : 'text-tertiary'}`}>
                    Supplier cost {up ? 'increased' : 'decreased'} by {formatRupiah(Math.abs(c.delta))}
                    {!up && ' - margin improved'}
                  </span>
                </div>
                <Badge tone={up ? 'neutral' : 'success'}>{up ? 'Auto-Synced' : 'Protected'}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-2 rounded bg-surface-container-low p-2">
                <div>
                  <span className="block font-label-sm text-[10px] uppercase text-on-surface-variant">JakartaNotebook Cost</span>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1">
                    <span className="font-currency-tabular text-[11px] text-outline line-through">{formatNumber(c.oldCost)}</span>
                    <ArrowRight size={12} className={up ? 'text-error' : 'text-tertiary'} />
                    <span className="font-currency-tabular text-currency-tabular font-bold text-on-surface">{formatRupiah(c.newCost)}</span>
                  </div>
                </div>
                <div>
                  <span className="block font-label-sm text-[10px] uppercase text-on-surface-variant">{up ? 'New Shopee Price' : 'Shopee Price Updated'}</span>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1">
                    <span className="font-currency-tabular text-currency-tabular font-bold text-primary">{formatRupiah(c.pricing.sellingPrice)}</span>
                    <span className="font-label-sm text-[10px] font-semibold text-tertiary">({formatPercent(c.pricing.netMargin)} margin)</span>
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
