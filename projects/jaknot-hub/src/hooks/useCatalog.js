import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAsync } from './useAsync';
import { useDataSource } from './useDataSource';
import { useListings } from './useListings';
import { useRules } from './useRules';
import { useSettings } from './useSettings';
import { useToast } from '../components/common/Toast';
import { supplierService, productService } from '../services';
import { listingStore } from '../data/listingStore';
import { calculatePricing, PRICING_DEFAULTS, LISTING_PRICE_STEP } from '../utils/pricing';
import { resolvePricingInput } from '../utils/pricingRules';
import {
  filterRows,
  sortRows,
  paginate,
  getStockStatus,
  getImportState,
  isSelectable,
  effectiveListing,
} from '../utils/catalog';

export const CATALOG_PRICING_DEFAULTS = {
  packingFee: PRICING_DEFAULTS.packingFee,
  markupPct: PRICING_DEFAULTS.markupPct,
  marketplaceFeePct: PRICING_DEFAULTS.marketplaceFeePct,
};

const DEFAULT_FILTERS = { query: '', category: 'All Categories', stock: 'all', minProfit: 0, tiktok: 'all' };

/** All Supplier Catalog state: data, pricing formula, filters, sort, pagination, selection. */
export function useCatalog({ pageSize = 6, initialFilters = {} } = {}) {
  const toast = useToast();
  const ds = useDataSource();
  const { data: products, loading } = useAsync(() => supplierService.getCatalog(), [ds.mode, ds.version]);
  const { data: metrics } = useAsync(() => supplierService.getCatalogMetrics(), [ds.mode, ds.version]);
  const listings = useListings();

  const [pricingSettings, setPricingSettings] = useState(CATALOG_PRICING_DEFAULTS);
  const { rules } = useRules();
  // The list shows the Shopee target price, so start from the owner's saved Shopee fee and markup (once).
  const { settings: saved } = useSettings();
  const seeded = useRef(false);
  useEffect(() => {
    if (!saved || seeded.current) return;
    seeded.current = true;
    setPricingSettings((p) => ({ ...p, packingFee: saved.pricing.packingFee, markupPct: saved.pricing.shopee.markupPct, marketplaceFeePct: saved.pricing.shopee.marketplaceFeePct }));
  }, [saved]);
  const [filters, setFilters] = useState({ ...DEFAULT_FILTERS, ...initialFilters });
  const [sort, setSort] = useState('profit-desc');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(() => new Set());
  const [importing, setImporting] = useState(false);

  const rows = useMemo(
    () =>
      (products || []).map((product) => {
        const listing = effectiveListing(product, listings, ds.mode);
        // A pricing rule (Pricing Rules menu) overrides the markup/fee of the matching products, on top of the panel values.
        const eff = resolvePricingInput(pricingSettings, rules, product, 'shopee');
        return {
          product,
          listing,
          rule: eff.rule,
          importState: getImportState(product, listing),
          stockStatus: getStockStatus(product.stock, product.availability),
          pricing: calculatePricing({
            ...pricingSettings,
            markupPct: eff.markupPct,
            marketplaceFeePct: eff.marketplaceFeePct,
            supplierPrice: product.supplierPrice,
            additionalCosts: product.additionalCosts,
            roundUpTo: LISTING_PRICE_STEP,
          }),
        };
      }),
    [products, listings, pricingSettings, ds.mode, rules],
  );

  const categories = useMemo(() => ['All Categories', ...[...new Set((products || []).map((p) => p.category))].sort()], [products]);

  const filtered = useMemo(() => sortRows(filterRows(rows, filters), sort), [rows, filters, sort]);
  const pageData = useMemo(() => paginate(filtered, page, pageSize), [filtered, page, pageSize]);

  const selectableSkus = useMemo(
    () => new Set(rows.filter((r) => isSelectable(r.importState)).map((r) => r.product.sku)),
    [rows],
  );
  // Only count selections that are still importable (e.g. not already imported).
  const selectedSkus = useMemo(() => [...selected].filter((sku) => selectableSkus.has(sku)), [selected, selectableSkus]);

  const selectedProducts = useMemo(() => {
    const chosen = new Set(selectedSkus);
    return rows.filter((r) => chosen.has(r.product.sku)).map((r) => r.product);
  }, [rows, selectedSkus]);

  const pageSelectable = pageData.items.filter((r) => isSelectable(r.importState));
  const allPageSelected = pageSelectable.length > 0 && pageSelectable.every((r) => selected.has(r.product.sku));

  const updateFilters = useCallback((patch) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  }, []);
  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setPage(1);
  }, []);
  const changeSort = useCallback((value) => {
    setSort(value);
    setPage(1);
  }, []);

  const toggleOne = useCallback((sku) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(sku)) next.delete(sku);
      else next.add(sku);
      return next;
    });
  }, []);

  const togglePage = useCallback(() => {
    setSelected((prev) => {
      const next = new Set(prev);
      const skus = pageSelectable.map((r) => r.product.sku);
      const everySelected = skus.length > 0 && skus.every((s) => next.has(s));
      skus.forEach((s) => (everySelected ? next.delete(s) : next.add(s)));
      return next;
    });
  }, [pageSelectable]);

  const clearSelection = useCallback(() => setSelected(new Set()), []);

  const importSkus = useCallback(
    async (skus) => {
      if (ds.mode === 'live') return; // the demo import only exists without the backend; real files come from the export dialog
      const valid = skus.filter((sku) => selectableSkus.has(sku));
      if (!valid.length || importing) return;
      setImporting(true);
      try {
        const result = await productService.bulkImport(valid);
        listingStore.set(result.imported, 'draft');
        setSelected((prev) => {
          const next = new Set(prev);
          result.imported.forEach((sku) => next.delete(sku));
          return next;
        });
        toast.show({
          tone: 'info',
          title: `DEMO: ${result.count} product${result.count > 1 ? 's' : ''} added as Shopee drafts`,
          body: 'Mock import only. Nothing was sent to Shopee.',
        });
      } catch (e) {
        toast.show({ tone: 'error', title: 'Import failed', body: e.message });
      } finally {
        setImporting(false);
      }
    },
    [selectableSkus, importing, toast, ds.mode],
  );
  const importSelected = useCallback(() => importSkus(selectedSkus), [importSkus, selectedSkus]);

  return {
    loading: loading || ds.mode === 'checking',
    dataMode: ds.mode,
    categories,
    metrics,
    rows: pageData.items,
    pagination: pageData,
    pageSize,
    totalMatches: filtered.length,
    sampleSize: rows.length,
    filters,
    updateFilters,
    resetFilters,
    sort,
    changeSort,
    setPage,
    pricingSettings,
    setPricingSettings,
    selectedSet: selected,
    selectedCount: selectedSkus.length,
    selectedProducts,
    allPageSelected,
    pageSelectableCount: pageSelectable.length,
    toggleOne,
    togglePage,
    clearSelection,
    importSelected,
    importSkus,
    importing,
  };
}
