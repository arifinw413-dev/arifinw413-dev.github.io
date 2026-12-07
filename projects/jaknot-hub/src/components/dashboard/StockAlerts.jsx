import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Zap } from 'lucide-react';
import Card from '../common/Card';
import Button from '../common/Button';
import Skeleton from '../common/Skeleton';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../common/Toast';
import { inventoryService } from '../../services';
import { formatRupiah, classNames } from '../../utils/format';

export default function StockAlerts() {
  const { data, loading } = useAsync(() => inventoryService.getLowStockAlerts(), []);
  const [paused, setPaused] = useState({});
  const toast = useToast();
  const navigate = useNavigate();

  const pause = (p) => {
    setPaused((s) => ({ ...s, [p.sku]: true }));
    toast.show({ tone: 'warning', title: `Listing paused (demo): ${p.sku}`, body: 'Simulated only. Shopee was not contacted.' });
  };

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <AlertTriangle size={17} className="text-error" />
          <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">Supplier Stock Alerts</h2>
        </div>
        {data && <span className="rounded bg-error-container/40 px-2 py-0.5 font-label-sm text-label-sm font-semibold text-error">{data.length} at risk</span>}
      </div>
      <p className="font-body-sm text-body-sm text-on-surface-variant">Products with critically low inventory at the JakartaNotebook warehouse.</p>

      <div className="mt-1 flex flex-col gap-2">
        {loading && <Skeleton className="h-24" />}
        {data?.map((p) => {
          const out = p.stock === 0;
          return (
            <Card key={p.sku} className={classNames('flex flex-col gap-2 p-3', out && 'bg-error-container/10')}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link to={`/catalog/${p.sku}`} className="block truncate font-title-sm text-title-sm font-semibold text-on-surface hover:text-primary">
                    {p.name}
                  </Link>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-label-sm text-[11px] text-on-surface-variant">SKU: {p.sku}</span>
                    <span className="h-1 w-1 rounded-full bg-outline-variant" />
                    {out ? (
                      <span className="rounded bg-error px-1.5 py-0.5 font-label-sm text-[11px] font-semibold uppercase text-on-error">Out of Stock</span>
                    ) : (
                      <span className="rounded bg-error-container px-1.5 py-0.5 font-label-sm text-[11px] font-semibold text-on-error-container">Stock: {p.stock} left</span>
                    )}
                  </div>
                </div>
                <span className="shrink-0 font-currency-tabular text-currency-tabular font-semibold text-on-surface">{formatRupiah(p.supplierPrice)}</span>
              </div>

              {out ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1 font-label-sm text-[11px] font-medium text-error">
                    <Zap size={13} /> Shopee delisted automatically
                  </span>
                  <Button size="xs" variant="softPrimary" onClick={() => toast.show({ tone: 'info', title: 'Map New SKU (demo)', body: 'SKU mapping is not wired to a backend yet.' })}>
                    Map New SKU
                  </Button>
                </div>
              ) : (
                <div className="flex items-center justify-end gap-2">
                  <Button size="xs" variant="soft" onClick={() => navigate(`/catalog?category=${encodeURIComponent(p.category)}`)}>
                    Find Alternative
                  </Button>
                  <Button size="xs" variant="dangerSoft" disabled={paused[p.sku]} onClick={() => pause(p)}>
                    {paused[p.sku] ? 'Paused (demo)' : 'Pause Shopee'}
                  </Button>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </section>
  );
}
