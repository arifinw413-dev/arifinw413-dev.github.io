import { useSearchParams } from 'react-router-dom';
import { RefreshCw, PackageSearch, Download } from 'lucide-react';
import CatalogMetrics from '../components/products/CatalogMetrics';
import AutoPricingPanel from '../components/products/AutoPricingPanel';
import CatalogFilters from '../components/products/CatalogFilters';
import ProductRow from '../components/products/ProductRow';
import Pagination from '../components/products/Pagination';
import BulkBar from '../components/products/BulkBar';
import Checkbox from '../components/common/Checkbox';
import Button from '../components/common/Button';
import Skeleton from '../components/common/Skeleton';
import DemoBanner from '../components/common/DemoBanner';
import { useCatalog } from '../hooks/useCatalog';
import { useToast } from '../components/common/Toast';
import { useSyncStatus } from '../hooks/useSyncStatus';
import { supplierService } from '../services';
import { useState } from 'react';
import SupplierConnectionPanel from '../components/products/SupplierConnectionPanel';
import ExportDialog from '../components/products/ExportDialog';
import { dataSourceStore } from '../data/dataSourceStore';
import { api } from '../services/apiClient';

export default function SupplierCatalog() {
  const [params] = useSearchParams();
  const toast = useToast();
  const { markSynced } = useSyncStatus();
  const [refreshing, setRefreshing] = useState(false);
  const [exportJob, setExportJob] = useState(null); // { products, marketplace } while the export dialog is open

  const category = params.get('category');
  const catalog = useCatalog({
    pageSize: 6,
    initialFilters: {
      query: params.get('q') || '',
      category: category || 'All Categories',
    },
  });

  const live = catalog.dataMode === 'live';
  const openExport = (products, marketplace) => { if (products.length) setExportJob({ products, marketplace }); };

  const refresh = async () => {
    if (catalog.dataMode === 'live') {
      dataSourceStore.bumpVersion(); // reload products and counters from the database
      toast.show({ tone: 'info', title: 'Catalog reloaded', body: 'Showing the latest imported products.' });
      return;
    }
    setRefreshing(true);
    try {
      const res = await supplierService.syncNow();
      markSynced(['supplier']);
      toast.show({ tone: 'info', title: 'Catalog refreshed (demo)', body: res.message });
    } finally {
      setRefreshing(false);
    }
  };

  const markLive = async (product, isLive, marketplace = 'tiktok') => {
    try {
      await api.markLive(product.id, marketplace, isLive);
      dataSourceStore.bumpVersion();
      toast.show({ tone: 'info', title: isLive ? `Marked as live on ${marketplace === 'shopee' ? 'Shopee' : 'TikTok'}` : 'Live mark removed', body: product.name });
    } catch (e) {
      toast.show({ tone: 'error', title: 'Could not update the status', body: e.message });
    }
  };

  const { pagination: pg } = catalog;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="font-headline-lg-mobile text-headline-lg-mobile tracking-tight text-on-surface md:font-headline-lg md:text-headline-lg">Supplier Catalog</h2>
        <p className="font-body-sm text-body-sm text-on-surface-variant">Browse JakartaNotebook products and import the profitable ones to Shopee.</p>
      </div>

      {catalog.dataMode === 'live' ? (
        <p className="flex items-center gap-2 rounded-lg border border-tertiary-fixed-dim/60 bg-tertiary-fixed/30 px-3 py-2 font-label-sm text-[11px] text-on-tertiary-fixed-variant">
          LIVE: showing products imported into your local database. Selling prices come from the shared pricing engine. Select products and use "TikTok file" to download a mass-upload sheet (Shopee is not connected yet).
        </p>
      ) : (
        <DemoBanner>DEMO MODE: the backend is not running, so a {catalog.sampleSize}-product mock sample is shown. Metrics describe the whole supplier catalog.</DemoBanner>
      )}

      <SupplierConnectionPanel />
      <CatalogMetrics metrics={catalog.metrics} />
      <AutoPricingPanel settings={catalog.pricingSettings} onChange={catalog.setPricingSettings} />
      <CatalogFilters
        filters={catalog.filters}
        onFilters={catalog.updateFilters}
        sort={catalog.sort}
        onSort={catalog.changeSort}
        onReset={catalog.resetFilters}
        categories={catalog.categories}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex cursor-pointer items-center gap-2">
          <Checkbox
            checked={catalog.allPageSelected}
            disabled={catalog.pageSelectableCount === 0}
            onChange={catalog.togglePage}
            label="Select all importable products on this page"
          />
          <span className="font-label-sm text-label-sm text-on-surface-variant">Select All ({catalog.pageSelectableCount})</span>
        </label>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" icon={RefreshCw} loading={refreshing} onClick={refresh}>
            Refresh
          </Button>
          {live ? (
            <>
              <Button size="sm" variant="secondary" icon={Download} disabled={!catalog.selectedCount} onClick={() => openExport(catalog.selectedProducts, 'tiktok')}>
                TikTok file ({catalog.selectedCount})
              </Button>
              <Button size="sm" icon={Download} disabled={!catalog.selectedCount} onClick={() => openExport(catalog.selectedProducts, 'shopee')}>
                Shopee file ({catalog.selectedCount})
              </Button>
            </>
          ) : (
            <Button size="sm" disabled={!catalog.selectedCount} loading={catalog.importing} onClick={catalog.importSelected}>
              Import ({catalog.selectedCount})
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2" aria-live="polite">
        {catalog.loading &&
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)}

        {!catalog.loading && catalog.rows.length === 0 && (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-outline-variant bg-surface-container-lowest py-12 text-center">
            <PackageSearch size={28} className="text-outline" />
            {catalog.dataMode === 'live' && catalog.sampleSize === 0 ? (
              <>
                <p className="font-title-sm text-title-sm font-semibold">No products imported yet</p>
                <p className="max-w-md text-body-sm text-on-surface-variant">Use Supplier Connection above: connect, log in, open a category in the supplier window, then start the import.</p>
              </>
            ) : (
              <>
                <p className="font-title-sm text-title-sm font-semibold">No products match your filters</p>
                <p className="text-body-sm text-on-surface-variant">Try a different search term or clear the filters.</p>
                <Button variant="secondary" size="sm" onClick={catalog.resetFilters}>Reset filters</Button>
              </>
            )}
          </div>
        )}

        {catalog.rows.map((row) => (
          <ProductRow
            key={row.product.sku}
            row={row}
            selected={catalog.selectedSet.has(row.product.sku)}
            onToggle={() => catalog.toggleOne(row.product.sku)}
            exportMode={live}
            onImport={live ? () => openExport([row.product], 'shopee') : () => catalog.importSkus([row.product.sku])}
            onMarkLive={row.product.live ? markLive : undefined}
            importing={catalog.importing}
            onNotify={() =>
              toast.show({ tone: 'info', title: 'Demo action', body: 'This action needs the Shopee / supplier backend, which is not connected yet.' })
            }
            onAlternative={() => {
              catalog.updateFilters({ query: '', category: row.product.category, stock: 'in' });
            }}
          />
        ))}
      </div>

      {!catalog.loading && (
        <Pagination page={pg.page} totalPages={pg.totalPages} total={pg.total} pageSize={catalog.pageSize} onPage={catalog.setPage} />
      )}

      <BulkBar
        count={catalog.selectedCount}
        onClear={catalog.clearSelection}
        onImport={catalog.importSelected}
        importing={catalog.importing}
        onExportTikTok={live ? () => openExport(catalog.selectedProducts, 'tiktok') : undefined}
        onExportShopee={live ? () => openExport(catalog.selectedProducts, 'shopee') : undefined}
      />

      {exportJob && (
        <ExportDialog
          products={exportJob.products}
          initialMarketplace={exportJob.marketplace}
          onClose={() => setExportJob(null)}
          onExported={() => dataSourceStore.bumpVersion()}
        />
      )}
    </div>
  );
}
