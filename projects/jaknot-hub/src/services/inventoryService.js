import { supplierProducts } from '../data/products';
import { delay } from './http';

export const CRITICAL_STOCK = 3;

/** Inventory synchronization. MOCK ONLY. Future: GET /inventory/alerts, POST /inventory/sync */
export const inventoryService = {
  /** Listed Shopee products whose supplier stock is critically low (or zero). */
  async getLowStockAlerts() {
    await delay(150);
    return supplierProducts
      .filter((p) => p.shopeeStatus === 'listed' && p.stock <= CRITICAL_STOCK)
      .sort((a, b) => a.stock - b.stock);
  },
  async syncInventory() {
    await delay(800);
    return { demo: true, syncedAt: new Date().toISOString() };
  },
};
