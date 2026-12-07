import { useMemo, useState } from 'react';
import { Search, X, Filter, ArrowUpDown, Loader2 } from 'lucide-react';
import Card from '../components/common/Card';
import Skeleton from '../components/common/Skeleton';
import ListingRow from '../components/products/ListingRow';
import ExportDialog from '../components/products/ExportDialog';
import { Select } from '../components/products/CatalogFilters';
import { useAsync } from '../hooks/useAsync';
import { useDataSource } from '../hooks/useDataSource';
import { useSettings } from '../hooks/useSettings';
import { useRules } from '../hooks/useRules';
import { useToast } from '../components/common/Toast';
import { supplierService } from '../services';
import { api } from '../services/apiClient';
import { dataSourceStore } from '../data/dataSourceStore';
import { classNames } from '../utils/format';
import { analyzeListings, exportedCount, filterAnalyzed, sortAnalyzed, summarize, LISTING_MARKETPLACES, LISTING_STATUS, LISTING_SORTS } from '../utils/listings';

function Tile({ label, value, tone, foot }) {
  return (
    <Card className="flex flex-col gap-0.5 p-3.5">
      <span className="font-label-sm text-label-sm uppercase text-on-surface-variant">{label}</span>
      <span className={classNames('font-currency-tabular text-[24px] font-semibold leading-8', tone || 'text-on-surface')}>{value}</span>
      <span className="font-label-sm text-[11px] text-on-surface-variant">{foot}</span>
    </Card>
  );
}

/** Products you exported, per marketplace, compared with today's supplier data and your own pricing. */
export default function Listings() {
  const ds = useDataSource();
  const live = ds.mode === 'live';
  const toast = useToast();
  const { settings } = useSettings();
  const { rules } = useRules();
  const { data: products, loading } = useAsync(() => (live ? supplierService.getCatalog() : Promise.resolve([])), [ds.mode, ds.version]);

  const [mp, setMp] = useState('tiktok');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [sort, setSort] = useState('attention');
  const [busyId, setBusyId] = useState(null);
  const [exportJob, setExportJob] = useState(null);

  const analyzed = useMemo(() => analyzeListings(products, mp, { settings, rules }), [products, mp, settings, rules]);
  const sum = useMemo(() => summarize(analyzed), [analyzed]);
  const rows = useMemo(() => sortAnalyzed(filterAnalyzed(analyzed, { query, status, attentionOnly }), sort), [analyzed, query, status, attentionOnly, sort]);
  const label = LISTING_MARKETPLACES.find((m) => m.id === mp).label;

  const toggleLive = async (a) => {
    const next = a.status !== 'live';
    setBusyId(a.product.id);
    try {
      await api.markLive(a.product.id, mp, next);
      dataSourceStore.bumpVersion();
      toast.show({ tone: next ? 'success' : 'info', title: next ? `Marked as live on ${label}` : 'Live mark removed', body: a.product.name });
    } catch (e) { toast.show({ tone: 'error', title: 'Could not update', body: e.message }); }
    finally { setBusyId(null); }
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="font-headline-lg-mobile text-headline-lg-mobile tracking-tight text-on-surface md:font-headline-lg md:text-headline-lg">Listings</h2>
        <p className="font-body-sm text-body-sm text-on-surface-variant">Products you exported to each marketplace, and what changed at the supplier since then.</p>
      </div>

      <div role="tablist" aria-label="Marketplace" className="flex gap-1 border-b border-outline-variant/60">
        {LISTING_MARKETPLACES.map((m) => (
          <button key={m.id} type="button" role="tab" aria-selected={mp === m.id} onClick={() => setMp(m.id)}
            className={classNames('-mb-px border-b-2 px-3 py-2 font-label-sm text-[13px] font-semibold', mp === m.id ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface')}>
            {m.label} <span className="ml-1 rounded-full bg-surface-container-low px-1.5 text-[10px]">{exportedCount(products, m.id)}</span>
          </button>
        ))}
      </div>

      {!live ? (
        <Card className="p-4 text-body-sm text-on-surface-variant">
          {ds.mode === 'checking' ? <span className="flex items-center gap-2"><Loader2 size={15} className="animate-spin" /> Checking the backend...</span> : 'The backend is not running, so there are no exported products to show. Start it with "npm run dev" inside the server folder.'}
        </Card>
      ) : (
        <>
          <p className="rounded-lg bg-surface-container-low px-3 py-2 font-label-sm text-[11px] text-on-surface-variant">
            The app knows when a file was generated and what you confirmed. It cannot see {label} itself, so &quot;Exported&quot; does not mean accepted: press &quot;Mark live&quot; once the product is really on sale. Margins use your {label} fee and markup from Settings and your pricing rules.
          </p>

          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            <Tile label="Exported products" value={sum.total} foot={label} />
            <Tile label="Live" value={sum.live} tone="text-tertiary" foot="Confirmed by you" />
            <Tile label="Waiting to go live" value={sum.waiting} tone={sum.waiting ? 'text-primary' : undefined} foot="Exported, not confirmed" />
            <Tile label="Needs attention" value={sum.attention} tone={sum.attention ? 'text-error' : undefined} foot={`${sum.outOfStock} out of stock`} />
          </div>

          {loading && <Skeleton className="h-24 w-full" />}

          {!loading && sum.total === 0 && (
            <Card className="p-6 text-center text-body-sm text-on-surface-variant">Nothing was exported to {label} yet. Tick products in the Supplier Catalog and use the {label} file button.</Card>
          )}

          {sum.total > 0 && (
            <Card className="flex flex-col gap-3 p-3.5">
              <div className="relative">
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
                <input type="search" aria-label="Search listings" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, SKU or brand..." className="h-10 w-full rounded-lg border border-outline-variant bg-white pl-9 pr-9 text-body-sm outline-none focus:border-primary-container [&::-webkit-search-cancel-button]:hidden" />
                {query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-outline"><X size={15} /></button>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select icon={Filter} label="Status" value={status} onChange={setStatus} options={LISTING_STATUS} />
                <Select icon={ArrowUpDown} label="Sort by" value={sort} onChange={setSort} options={LISTING_SORTS} />
                <label className="flex items-center gap-1.5 text-[13px] text-on-surface"><input type="checkbox" checked={attentionOnly} onChange={(e) => setAttentionOnly(e.target.checked)} /> Needs attention only</label>
              </div>
            </Card>
          )}

          <div className="flex flex-col gap-2">
            {rows.map((a) => <ListingRow key={a.product.sku} a={a} busy={busyId === a.product.id} onToggleLive={toggleLive} onExportAgain={(x) => setExportJob({ products: [x.product], marketplace: mp })} />)}
            {sum.total > 0 && rows.length === 0 && <p className="py-8 text-center text-body-sm text-on-surface-variant">No listing matches these filters.</p>}
          </div>
        </>
      )}

      {exportJob && (
        <ExportDialog products={exportJob.products} initialMarketplace={exportJob.marketplace} onClose={() => setExportJob(null)} onExported={() => dataSourceStore.bumpVersion()} />
      )}
    </div>
  );
}
