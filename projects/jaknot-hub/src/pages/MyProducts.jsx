import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, X, Package } from 'lucide-react';
import Card from '../components/common/Card';
import Skeleton from '../components/common/Skeleton';
import Button from '../components/common/Button';
import DemoBanner from '../components/common/DemoBanner';
import MyProductRow from '../components/products/MyProductRow';
import { Select } from '../components/products/CatalogFilters';
import { useExportedProducts } from '../hooks/useExportedProducts';
import { useToast } from '../components/common/Toast';
import { api } from '../services/apiClient';
import { dataSourceStore } from '../data/dataSourceStore';
import { filterAnalyzed, sortAnalyzed, summarize, MY_PRODUCT_STATUS, MY_PRODUCT_SORTS, MARKETPLACE_LABEL } from '../utils/myProducts';
import { Filter, ArrowUpDown } from 'lucide-react';

function Tile({ label, value, tone, foot }) {
  return (
    <Card className="flex flex-col gap-0.5 p-3.5">
      <span className="font-label-sm text-label-sm uppercase text-on-surface-variant">{label}</span>
      <span className={`font-currency-tabular text-[24px] font-semibold leading-8 ${tone || 'text-on-surface'}`}>{value}</span>
      <span className="font-label-sm text-[11px] text-on-surface-variant">{foot}</span>
    </Card>
  );
}

export default function MyProducts() {
  const { isLive, mode, loading, analyzed } = useExportedProducts();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [sort, setSort] = useState('attention');
  const [busyId, setBusyId] = useState(null);

  const sum = useMemo(() => summarize(analyzed), [analyzed]);
  const rows = useMemo(() => sortAnalyzed(filterAnalyzed(analyzed, { query, status, attentionOnly }), sort), [analyzed, query, status, attentionOnly, sort]);

  const toggleLive = async (a) => {
    const live = a.status !== 'live';
    setBusyId(a.product.id);
    try {
      await api.tiktok.markLive(a.product.id, live);
      dataSourceStore.bumpVersion();
      toast.show({ tone: live ? 'success' : 'info', title: live ? 'Marked as live' : 'Live mark removed', body: a.product.name });
    } catch (e) { toast.show({ tone: 'error', title: 'Could not update', body: e.message }); }
    finally { setBusyId(null); }
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="font-headline-lg-mobile text-headline-lg-mobile tracking-tight text-on-surface md:font-headline-lg md:text-headline-lg">My Products</h2>
        <p className="font-body-sm text-body-sm text-on-surface-variant">Products you exported to {MARKETPLACE_LABEL}, with what changed at the supplier since then.</p>
      </div>

      {mode === 'demo' && <DemoBanner>The backend is not running, so there are no exported products to show. Start it with "npm run dev" in the server folder.</DemoBanner>}

      {isLive && (
        <p className="rounded-lg bg-surface-container-low px-3 py-2 font-label-sm text-[11px] text-on-surface-variant">
          The app knows when an export file was generated and what you confirmed. It cannot see {MARKETPLACE_LABEL} itself, so "Exported" does not mean accepted: press "Mark live" once the product really is on sale. Margins are estimates (packing Rp3.000, fee 6,5%).
        </p>
      )}

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Tile label="Exported products" value={sum.total} foot={MARKETPLACE_LABEL} />
        <Tile label="Live" value={sum.live} tone="text-tertiary" foot="Confirmed by you" />
        <Tile label="Waiting to go live" value={sum.waiting} tone={sum.waiting ? 'text-primary' : undefined} foot="Exported, not confirmed" />
        <Tile label="Needs attention" value={sum.attention} tone={sum.attention ? 'text-error' : undefined} foot={`${sum.outOfStock} out of stock`} />
      </div>

      {isLive && sum.total > 0 && (
        <Card className="flex flex-col gap-3 p-3.5">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
            <input type="search" aria-label="Search my products" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, SKU or brand..." className="h-10 w-full rounded-lg border border-outline-variant bg-white pl-9 pr-9 text-body-sm outline-none focus:border-primary-container [&::-webkit-search-cancel-button]:hidden" />
            {query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-outline"><X size={15} /></button>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select icon={Filter} label="Status" value={status} onChange={setStatus} options={MY_PRODUCT_STATUS} />
            <Select icon={ArrowUpDown} label="Sort by" value={sort} onChange={setSort} options={MY_PRODUCT_SORTS} />
            <label className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-outline-variant bg-surface-container-low px-3 font-label-sm text-label-sm font-medium">
              <input type="checkbox" checked={attentionOnly} onChange={(e) => setAttentionOnly(e.target.checked)} /> Needs attention only
            </label>
          </div>
        </Card>
      )}

      <div className="flex flex-col gap-2" aria-live="polite">
        {loading && Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
        {!loading && isLive && sum.total === 0 && (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-outline-variant bg-surface-container-lowest py-12 text-center">
            <Package size={28} className="text-outline" />
            <p className="font-title-sm text-title-sm font-semibold">No exported products yet</p>
            <p className="max-w-md text-body-sm text-on-surface-variant">In Supplier Catalog, select products and download the {MARKETPLACE_LABEL} file. They will appear here with their status.</p>
            <Link to="/catalog" className="rounded-lg bg-primary px-3.5 py-2 font-label-sm text-label-md font-semibold text-on-primary">Go to Supplier Catalog</Link>
          </div>
        )}
        {!loading && sum.total > 0 && rows.length === 0 && (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-outline-variant py-10 text-center">
            <p className="font-title-sm text-title-sm font-semibold">No products match your filters</p>
            <Button variant="secondary" size="sm" onClick={() => { setQuery(''); setStatus('all'); setAttentionOnly(false); }}>Reset filters</Button>
          </div>
        )}
        {rows.map((a) => <MyProductRow key={a.product.sku} a={a} busy={busyId === a.product.id} onToggleLive={toggleLive} />)}
      </div>
    </div>
  );
}
