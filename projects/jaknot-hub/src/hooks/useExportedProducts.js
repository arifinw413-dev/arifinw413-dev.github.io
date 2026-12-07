import { useMemo } from 'react';
import { useAsync } from './useAsync';
import { useDataSource } from './useDataSource';
import { supplierService } from '../services';
import { analyzeAll } from '../utils/myProducts';

/** Products that were exported to the marketplace, analysed against today's supplier data. Reloads after imports. */
export function useExportedProducts() {
  const ds = useDataSource();
  const { data: products, loading, error } = useAsync(() => supplierService.getCatalog(), [ds.mode, ds.version]);
  const analyzed = useMemo(() => analyzeAll(products), [products]);
  const lastSyncedAt = useMemo(() => (products || []).reduce((m, p) => (p.lastSyncedAt && p.lastSyncedAt > m ? p.lastSyncedAt : m), '') || null, [products]);
  return { mode: ds.mode, isLive: ds.isLive, loading: loading || ds.mode === 'checking', error, analyzed, totalProducts: products?.length ?? 0, lastSyncedAt };
}
