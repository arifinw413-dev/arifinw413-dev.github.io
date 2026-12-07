/**
 * Owner settings, stored as one JSON row. Everything the export and pricing use as a default lives here,
 * so nothing is hard-coded: fee and markup per marketplace, stock quantity, shipping channels...
 * `channels` stay null until the owner decides, because only the owner knows which couriers the shop offers.
 */
export function defaultSettings(config) {
  const mp = { markupPct: config.pricing.markupPct, marketplaceFeePct: config.pricing.marketplaceFeePct };
  return {
    pricing: { packingFee: config.pricing.packingFee, tiktok: { ...mp }, shopee: { ...mp } },
    tiktok: { quantity: 5, shippingInsurance: 'Opsional', defaultWeightGrams: null },
    shopee: { quantity: 5, defaultWeightGrams: null, weightUnit: 'gram', channels: {} },
  };
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
export function deepMerge(base, patch) {
  if (!isObj(base) || !isObj(patch)) return patch === undefined ? base : patch;
  const out = { ...base };
  for (const [k, v] of Object.entries(patch)) out[k] = isObj(v) && isObj(base[k]) ? deepMerge(base[k], v) : v;
  return out;
}

export function createSettingsRepo(db, config) {
  const KEY = 'app';
  const read = () => {
    const row = db.prepare('SELECT value_json FROM app_settings WHERE key = ?').get(KEY);
    if (!row) return {};
    try { return JSON.parse(row.value_json); } catch { return {}; }
  };
  const get = () => deepMerge(defaultSettings(config), read());
  return {
    get,
    /** Merges a (validated) partial change and returns the full settings. */
    update(patch, now = new Date().toISOString()) {
      const next = deepMerge(get(), patch);
      db.prepare('INSERT INTO app_settings (key, value_json, updated_at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at').run(KEY, JSON.stringify(next), now);
      return next;
    },
    /** { packingFee, markupPct, marketplaceFeePct } for one marketplace. */
    pricingFor(marketplace) {
      const s = get().pricing;
      return { packingFee: s.packingFee, markupPct: s[marketplace].markupPct, marketplaceFeePct: s[marketplace].marketplaceFeePct };
    },
  };
}
