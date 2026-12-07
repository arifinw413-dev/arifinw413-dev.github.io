/**
 * Pricing rules: per-product exceptions to the default markup and fee of a marketplace.
 * A rule matches on brand, a word in the name and/or a supplier cost range. The FIRST enabled rule that matches
 * wins; products that match nothing use the defaults from Settings. Used by the server (exports, price lists)
 * and the browser (catalog, preview) so both always show the same price.
 */
export const RULE_MARKETPLACES = ['all', 'tiktok', 'shopee'];

const norm = (s) => String(s ?? '').trim().toLowerCase();

export function ruleMatches(rule, product, marketplace) {
  if (!rule || rule.enabled === false) return false;
  if (rule.marketplace && rule.marketplace !== 'all' && rule.marketplace !== marketplace) return false;
  const m = rule.match || {};
  if (m.brand && norm(product.brand) !== norm(m.brand)) return false;
  if (m.keyword && !norm(product.name).includes(norm(m.keyword))) return false;
  const cost = Number(product.supplierPrice);
  if (m.minCost !== null && m.minCost !== undefined && !(cost >= m.minCost)) return false;
  if (m.maxCost !== null && m.maxCost !== undefined && !(cost <= m.maxCost)) return false;
  return true;
}

/** True when the rule has at least one condition (a rule without any would silently replace the Settings defaults). */
export const hasCondition = (m = {}) => Boolean(m.brand || m.keyword || (m.minCost ?? null) !== null || (m.maxCost ?? null) !== null);

/**
 * base: { packingFee, markupPct, marketplaceFeePct }. Returns the same shape plus `rule: { id, name } | null`.
 * `rules` must already be in priority order.
 */
export function resolvePricingInput(base, rules, product, marketplace) {
  const rule = (rules || []).find((r) => ruleMatches(r, product, marketplace));
  if (!rule) return { ...base, rule: null };
  return {
    packingFee: base.packingFee,
    markupPct: rule.markupPct,
    marketplaceFeePct: rule.marketplaceFeePct ?? base.marketplaceFeePct,
    rule: { id: rule.id, name: rule.name },
  };
}
