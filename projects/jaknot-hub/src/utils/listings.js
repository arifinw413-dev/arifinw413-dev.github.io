/**
 * Analysis for the "Listings" menu: for one marketplace, what was put into the last export file of each product
 * and how today's supplier data and the owner's pricing (Settings + pricing rules) compare with it.
 * The app cannot see the marketplace itself, so "your price" is the price in the file, not necessarily the live one.
 */
import { calculatePricing, profitAtPrice, PRICING_DEFAULTS, LISTING_PRICE_STEP } from './pricing.js';
import { resolvePricingInput } from './pricingRules.js';
import { describeExport, exportStatus } from './marketplaceExport.js';
import { THIN_MARGIN_PCT } from './myProducts.js';

export { filterAnalyzed, sortAnalyzed, summarize, MY_PRODUCT_STATUS as LISTING_STATUS, MY_PRODUCT_SORTS as LISTING_SORTS } from './myProducts.js';

export const LISTING_MARKETPLACES = [
  { id: 'tiktok', label: 'TikTok Shop' },
  { id: 'shopee', label: 'Shopee' },
];

/** The base values for a marketplace: the saved Settings, or the built-in defaults when there are none. */
export function basePricing(settings, marketplace) {
  const m = settings?.pricing?.[marketplace];
  return {
    packingFee: settings?.pricing?.packingFee ?? PRICING_DEFAULTS.packingFee,
    markupPct: m?.markupPct ?? PRICING_DEFAULTS.markupPct,
    marketplaceFeePct: m?.marketplaceFeePct ?? PRICING_DEFAULTS.marketplaceFeePct,
  };
}

/** Priority: 0 pause (out of stock) > 1 raise price (cost up) > 2 cost dropped > 3 nothing to do. */
export function analyzeListing(product, marketplace, { settings = null, rules = [] } = {}) {
  const d = describeExport(product, marketplace);
  if (d.status === 'not_exported') return null;
  const info = product[marketplace];
  const last = info.lastExport;
  const eff = resolvePricingInput(basePricing(settings, marketplace), rules, product, marketplace);
  const common = { packingFee: eff.packingFee, additionalCosts: 0, marketplaceFeePct: eff.marketplaceFeePct };
  const marginThen = last ? profitAtPrice({ sellingPrice: last.sellingPrice, supplierPrice: last.supplierPrice, ...common }) : null;
  const marginNow = last ? profitAtPrice({ sellingPrice: last.sellingPrice, supplierPrice: product.supplierPrice, ...common }) : null;
  const suggested = calculatePricing({ supplierPrice: product.supplierPrice, ...common, markupPct: eff.markupPct, roundUpTo: LISTING_PRICE_STEP });
  const outOfStock = product.availability === 'out_of_stock' || product.stock === 0;
  const costChange = d.costChange;
  const action = outOfStock ? 'pause' : costChange > 0 ? 'raise_price' : costChange < 0 ? 'cost_dropped' : null;
  const priority = outOfStock ? 0 : costChange > 0 ? 1 : costChange < 0 ? 2 : 3;
  return {
    product, marketplace, label: d.label, status: d.status, last, exportCount: info.exportCount, rule: eff.rule,
    costChange, outOfStock, action, priority,
    exportedPrice: last?.sellingPrice ?? null, exportedCost: last?.supplierPrice ?? null,
    marginThen, marginNow, suggestedPrice: suggested.sellingPrice, priceGap: last ? suggested.sellingPrice - last.sellingPrice : null,
    sellingAtLoss: !!marginNow && marginNow.netProfit <= 0,
    thinMargin: !!marginNow && marginNow.netProfit > 0 && marginNow.netMargin < THIN_MARGIN_PCT,
    needsAttention: d.warnings.length > 0,
  };
}

export const analyzeListings = (products, marketplace, ctx) => (products || []).map((p) => analyzeListing(p, marketplace, ctx)).filter(Boolean);
export const exportedCount = (products, marketplace) => (products || []).filter((p) => exportStatus(p, marketplace) !== 'not_exported').length;
