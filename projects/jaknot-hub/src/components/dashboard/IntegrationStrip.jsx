import { useState } from 'react';
import { BadgeCheck, Zap, ShieldCheck, RefreshCw } from 'lucide-react';
import Card from '../common/Card';
import Badge from '../common/Badge';
import StatusPip from '../common/StatusPip';
import { useSyncStatus } from '../../hooks/useSyncStatus';
import { useToast } from '../common/Toast';
import { supplierService, shopeeService } from '../../services';
import { PRICING_DEFAULTS } from '../../utils/pricing';

export default function IntegrationStrip() {
  const { supplier, shopee, markSynced } = useSyncStatus();
  const toast = useToast();
  const [syncing, setSyncing] = useState(false);

  const syncSupplier = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const res = await supplierService.syncNow();
      markSynced(['supplier']);
      toast.show({ tone: 'info', title: 'Supplier sync (demo)', body: res.message });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <section className="flex flex-col gap-2" aria-label="Integration status">
      <div className="grid grid-cols-2 gap-2">
        <Card className="flex flex-col justify-between gap-1 p-3">
          <div className="flex items-center justify-between">
            <div className="flex min-w-0 items-center gap-1.5">
              <StatusPip state={supplier.state} pulse />
              <span className="truncate font-label-sm text-label-sm font-semibold text-on-surface">{supplier.shortName}</span>
            </div>
            <Badge tone="demo">Demo</Badge>
          </div>
          <div className="flex items-baseline justify-between pt-1">
            <span className="font-currency-tabular text-[11px] text-on-surface-variant">{supplier.syncedAgo}</span>
            <button
              type="button"
              onClick={syncSupplier}
              disabled={syncing}
              className="flex items-center gap-1 font-label-sm text-[11px] font-semibold text-primary underline underline-offset-2 disabled:opacity-60"
            >
              {syncing && <RefreshCw size={10} className="animate-spin" />}
              Sync
            </button>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-1 p-3">
          <div className="flex items-center justify-between">
            <div className="flex min-w-0 items-center gap-1.5">
              <StatusPip state={shopee.state} />
              <span className="truncate font-label-sm text-label-sm font-semibold text-on-surface">{shopee.name}</span>
            </div>
            <BadgeCheck size={14} className="text-outline" aria-label="Not verified (demo)" />
          </div>
          <div className="flex items-baseline justify-between pt-1">
            <span className="truncate font-label-sm text-[11px] text-on-surface-variant">JaknotStore.id</span>
            <span className="font-currency-tabular text-[11px] text-on-surface-variant">{shopee.syncedAgo}</span>
          </div>
        </Card>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto rounded-lg bg-surface-container-low px-3 py-2 text-on-surface-variant no-scrollbar">
        <div className="flex shrink-0 items-center gap-1">
          <Zap size={14} className="text-primary" />
          <span className="font-label-sm text-label-sm font-medium text-on-surface">Auto-Adjust:</span>
          <span className="font-currency-tabular text-[11px] font-semibold text-primary">+{PRICING_DEFAULTS.markupPct}%</span>
        </div>
        <span className="h-1 w-1 shrink-0 rounded-full bg-outline-variant" />
        <div className="flex shrink-0 items-center gap-1">
          <ShieldCheck size={14} className="text-tertiary" />
          <span className="font-label-sm text-label-sm font-medium text-on-surface">Stock Guard:</span>
          <span className="font-currency-tabular text-[11px] font-semibold text-tertiary">5m pulse</span>
        </div>
        <span className="h-1 w-1 shrink-0 rounded-full bg-outline-variant" />
        <div className="flex shrink-0 items-center gap-1">
          <RefreshCw size={14} className="text-secondary" />
          <span className="font-label-sm text-label-sm font-medium text-on-surface">Auto Fulfillment</span>
        </div>
      </div>
    </section>
  );
}
