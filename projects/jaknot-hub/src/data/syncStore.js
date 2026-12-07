/** Tiny external store holding the last demo-sync timestamps (used with useSyncExternalStore). */
const listeners = new Set();
const now = Date.now();
let snapshot = { supplier: now - 4 * 60 * 1000, shopee: now - 12 * 60 * 1000 };

export const syncStore = {
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  getSnapshot: () => snapshot,
  /** Not bound to `this`, so it is safe to destructure. */
  markSynced(keys = ['supplier', 'shopee']) {
    const t = Date.now();
    snapshot = { ...snapshot, ...Object.fromEntries(keys.map((k) => [k, t])) };
    listeners.forEach((fn) => fn());
  },
};
