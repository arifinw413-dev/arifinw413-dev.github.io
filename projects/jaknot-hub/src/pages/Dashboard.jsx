import { useState } from 'react';
import { ArrowUp, Calendar, Boxes, DollarSign, Package, RefreshCw, ShoppingCart, Store, Wallet, TrendingUp } from 'lucide-react';
import KpiCard from '../components/dashboard/KpiCard';
import IntegrationStrip from '../components/dashboard/IntegrationStrip';
import RevenueChart from '../components/dashboard/RevenueChart';
import StockAlerts from '../components/dashboard/StockAlerts';
import PriceChanges from '../components/dashboard/PriceChanges';
import RecentOrders from '../components/dashboard/RecentOrders';
import Segmented from '../components/common/Segmented';
import Button from '../components/common/Button';
import Skeleton from '../components/common/Skeleton';
import DemoBanner from '../components/common/DemoBanner';
import { useAsync } from '../hooks/useAsync';
import { useSyncStatus } from '../hooks/useSyncStatus';
import { useToast } from '../components/common/Toast';
import { dashboardService, supplierService, shopeeService, inventoryService } from '../services';
import { formatRupiah, formatPercent, formatCount, getGreeting } from '../utils/format';

const RANGE_OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7D' },
  { value: '30d', label: '30D' },
];

export default function Dashboard() {
  const [range, setRange] = useState('today');
  const [syncingAll, setSyncingAll] = useState(false);
  const { data: s, loading } = useAsync(() => dashboardService.getSummary(range), [range]);
  const { markSynced } = useSyncStatus();
  const toast = useToast();

  const syncAll = async () => {
    if (syncingAll) return;
    setSyncingAll(true);
    try {
      await Promise.all([supplierService.syncNow(), shopeeService.syncNow(), inventoryService.syncInventory()]);
      markSynced();
      toast.show({ tone: 'info', title: 'DEMO: sync finished', body: 'Mock sync only. No request was sent to JakartaNotebook or Shopee.' });
    } finally {
      setSyncingAll(false);
    }
  };

  const margin = s ? (s.netProfit / s.revenue) * 100 : 0;

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="font-headline-lg-mobile text-headline-lg-mobile tracking-tight text-on-surface md:font-headline-lg md:text-headline-lg">
                {getGreeting()}, Admin
              </h2>
              <span className="h-2 w-2 rounded-full bg-amber-500" title="Demo mode" />
            </div>
            <p className="truncate font-body-sm text-body-sm text-on-surface-variant">Monitor your dropshipping business performance.</p>
          </div>
          <Button icon={RefreshCw} loading={syncingAll} onClick={syncAll} className="shrink-0">
            Sync All
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-container-low p-1">
          <Segmented options={RANGE_OPTIONS} value={range} onChange={setRange} ariaLabel="Date range" className="!bg-transparent !p-0" />
          <div className="flex items-center gap-1 pr-2 text-on-surface-variant">
            <Calendar size={14} />
            <span className="font-label-sm text-label-sm">{s?.dateLabel || '...'}</span>
          </div>
        </div>
      </section>

      <DemoBanner />
      <IntegrationStrip />

      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="font-label-sm text-label-sm font-semibold uppercase tracking-wider text-on-surface-variant">Key Metrics</span>
          <span className="flex items-center gap-0.5 font-label-sm text-label-sm text-tertiary">
            <TrendingUp size={13} /> Auto-Optimized
          </span>
        </div>
        {loading || !s ? (
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-6">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className={i === 0 ? 'col-span-2 h-[70px]' : 'h-[96px]'} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-6">
            <KpiCard
              size="hero"
              className="col-span-2"
              label={range === 'today' ? "Today's Revenue" : 'Revenue'}
              icon={Wallet}
              value={formatRupiah(s.revenue)}
              aside={
                <span className="flex items-center gap-0.5 rounded bg-tertiary-fixed px-1.5 py-0.5 font-label-sm text-[11px] font-semibold text-on-tertiary-fixed-variant">
                  <ArrowUp size={11} />
                  {s.revenueDelta}%
                </span>
              }
            />
            <KpiCard
              label="Est. Net Profit"
              icon={DollarSign}
              iconClass="text-tertiary"
              value={formatRupiah(s.netProfit)}
              sub={`${formatPercent(margin)} margin`}
              subClass="!text-tertiary font-semibold"
              className="lg:col-span-1"
            />
            <KpiCard
              label="Pending Orders"
              icon={ShoppingCart}
              iconClass="text-error"
              value={String(s.pendingOrders)}
              aside={<span className="font-label-sm text-[11px] font-medium text-error">Fulfill req.</span>}
              sub="Direct to JakartaNotebook"
            />
            <KpiCard
              size="compact"
              label="Total Products"
              icon={Package}
              value={formatCount(s.totalProducts)}
              sub={`+${s.addedThisWeek} added this week`}
              subClass="!text-primary"
            />
            <KpiCard
              size="compact"
              label="Active Shopee"
              icon={Store}
              iconClass="text-primary"
              value={`${formatCount(s.activeListings)} items`}
              sub={`${s.catalogSyncedPct}% catalog synced`}
            />
          </div>
        )}
        <p className="flex items-center gap-1 font-label-sm text-[10px] text-outline">
          <Boxes size={11} />
          My Products and Active Shopee are your own listings. The Supplier Catalog counts every JakartaNotebook SKU.
        </p>
      </section>

      <RevenueChart />

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="flex flex-col gap-5">
          <StockAlerts />
          <PriceChanges />
        </div>
        <RecentOrders />
      </div>
    </div>
  );
}
