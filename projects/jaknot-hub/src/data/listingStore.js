/** Session-level listing overrides: { [sku]: 'draft' | 'published_demo' }. Lives in memory only. */
const listeners = new Set();
let snapshot = {};

export const listingStore = {
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  getSnapshot: () => snapshot,
  /** `skus` may be one SKU or an array. */
  set(skus, status) {
    const list = Array.isArray(skus) ? skus : [skus];
    if (!list.length) return;
    snapshot = { ...snapshot, ...Object.fromEntries(list.map((sku) => [sku, status])) };
    listeners.forEach((fn) => fn());
  },
};
