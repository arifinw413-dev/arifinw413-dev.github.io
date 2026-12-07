import { integrationDefaults } from '../data/integrations';
import { delay } from './http';

export const PUBLISH_STEPS = [
  'Validating product data',
  'Preparing images and description',
  'Creating Shopee listing',
  'Syncing price and stock',
];

/**
 * Shopee API. MOCK ONLY: not connected, nothing is ever published.
 * Future endpoints: POST /shopee/listings, PUT /shopee/listings/:id/price, PUT .../stock
 */
export const shopeeService = {
  async getConnection() {
    return integrationDefaults.shopee;
  },
  /** Simulates a publish. `onStep(index, label)` reports progress for the UI. */
  async publishListing(product, pricing, onStep = () => {}) {
    for (let i = 0; i < PUBLISH_STEPS.length; i += 1) {
      onStep(i, PUBLISH_STEPS[i]);
      await delay(650);
    }
    return {
      demo: true,
      sku: product.sku,
      price: pricing.sellingPrice,
      message: 'DEMO MODE: simulated publish finished. Nothing was sent to Shopee.',
    };
  },
  async syncNow() {
    await delay(700);
    return { demo: true, syncedAt: new Date().toISOString() };
  },
};
