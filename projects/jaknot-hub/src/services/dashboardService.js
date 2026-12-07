import { dashboardRanges, productMetrics, chartSeries, priceChanges } from '../data/dashboard';
import { getSupplierProductBySku } from '../data/products';
import { calculatePricing, PRICING_DEFAULTS } from '../utils/pricing';
import { delay } from './http';

/** Dashboard aggregates. MOCK ONLY. Future: GET /dashboard/summary?range=... */
export const dashboardService = {
  async getSummary(range = 'today') {
    await delay(150);
    return { ...dashboardRanges[range], ...productMetrics };
  },
  async getChart(range = '7d') {
    await delay(100);
    return chartSeries[range] || chartSeries['7d'];
  },
  /** Price changes re-priced with the shared pricing engine, never hardcoded. */
  async getPriceChanges() {
    await delay(100);
    return priceChanges.map((c) => {
      const product = getSupplierProductBySku(c.sku);
      const pricing = calculatePricing({ ...PRICING_DEFAULTS, supplierPrice: c.newCost, additionalCosts: product.additionalCosts });
      return { ...c, product, delta: c.newCost - c.oldCost, pricing };
    });
  },
};
