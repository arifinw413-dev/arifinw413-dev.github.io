import { Store, Warehouse, CheckCircle2 } from 'lucide-react';
import Card from '../common/Card';
import { useAsync } from '../../hooks/useAsync';
import { shippingService } from '../../services';

export default function ChannelRouting() {
  const { data } = useAsync(() => shippingService.getRouting(), []);
  if (!data) return null;
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-center gap-1.5">
        <Store size={17} className="text-primary" />
        <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">Channel &amp; Logistics Routing</h2>
      </div>
      <div className="flex items-center gap-3 rounded-lg bg-surface-container-low p-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-container font-label-sm text-[12px] font-bold text-white">S</span>
        <div className="min-w-0 flex-1">
          <p className="text-body-sm font-semibold">{data.store.name}</p>
          <p className="truncate font-label-sm text-[11px] text-on-surface-variant">{data.store.url}</p>
        </div>
        <CheckCircle2 size={16} className="text-outline" aria-label="Not connected (demo)" />
      </div>
      <div>
        <div className="flex items-center justify-between">
          <span className="font-label-sm text-[10px] font-semibold uppercase text-on-surface-variant">Assigned Origin Node</span>
          <span className="font-label-sm text-[10px] text-tertiary">{data.transit}</span>
        </div>
        <p className="mt-1 flex items-center gap-1.5 text-body-sm font-medium"><Warehouse size={14} className="text-secondary" /> {data.originNode}</p>
      </div>
      <div>
        <span className="font-label-sm text-[10px] font-semibold uppercase text-on-surface-variant">Couriers Enabled for Fulfillment</span>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {data.couriers.map((c) => (
            <span key={c} className="rounded-lg border border-outline-variant/60 px-3 py-1 text-body-sm font-medium">{c}</span>
          ))}
        </div>
      </div>
    </Card>
  );
}
