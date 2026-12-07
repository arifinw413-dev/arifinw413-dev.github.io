import { supplierProducts, supplierCatalogMetrics, getSupplierProductBySku } from '../data/products';
import { integrationDefaults } from '../data/integrations';
import { dataSourceStore } from '../data/dataSourceStore';
import { api } from './apiClient';
import { mapApiProduct } from './supplierMapper';
import { delay } from './http';

const PAGE = 100;
const MAX_PAGES = 5; // up to 500 imported products in the UI

/**
 * Supplier catalog. LIVE mode reads the products imported into the local backend database;
 * DEMO mode (backend offline) serves the built-in mock sample.
 */
export const supplierService = {
  async getCatalog() {
    if ((await dataSourceStore.ready()) === 'live') {
      const out = [];
      for (let page = 1; page <= MAX_PAGES; page += 1) {
        const r = await api.products({ page, pageSize: PAGE, sort: 'newest' });
        out.push(...r.items.map(mapApiProduct));
        if (page >= r.pagination.totalPages) break;
      }
      return out;
    }
    await delay(200);
    return supplierProducts;
  },

  async getProduct(sku) {
    if ((await dataSourceStore.ready()) === 'live') {
      const r = await api.products({ search: sku, pageSize: 20 });
      const hit = r.items.find((p) => p.supplierSku === sku);
      return hit ? mapApiProduct(hit) : null;
    }
    await delay(150);
    return getSupplierProductBySku(sku) || null;
  },

  async getCatalogMetrics() {
    if ((await dataSourceStore.ready()) === 'live') {
      const s = await api.productStats();
      return { live: true, totalSkus: s.total, availableStock: s.inStock, outOfStock: s.outOfStock, newToday: s.addedToday, lastSyncedAt: s.lastSyncedAt };
    }
    await delay(100);
    return supplierCatalogMetrics;
  },

  async getConnection() { return integrationDefaults.supplier; },

  async syncNow() {
    await delay(900);
    return { demo: true, syncedAt: new Date().toISOString(), message: 'Demo sync finished. No request was sent to JakartaNotebook.' };
  },
};
