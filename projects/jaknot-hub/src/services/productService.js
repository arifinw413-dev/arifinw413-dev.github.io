import { delay } from './http';

/** Product management. MOCK ONLY. Future: POST /products/drafts, POST /products/import */
export const productService = {
  async saveDraft(product, pricing) {
    await delay(500);
    return { demo: true, sku: product.sku, price: pricing.sellingPrice, savedAt: new Date().toISOString() };
  },
  async bulkImport(skus) {
    await delay(900);
    return { demo: true, imported: skus, count: skus.length };
  },
};
