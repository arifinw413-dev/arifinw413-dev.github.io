/**
 * Pure analysis for "My Products" and "Inventory Sync": compares what was true when a product was exported
 * with what the supplier shows today. The app cannot see the marketplace, so "your price" is the price in the
 * export file, not necessarily the live one.
 */
import { calculatePricing, profitAtPrice, PRICING_DEFAULTS, LISTING_PRICE_STEP } from './pricing.js';
import { describeTikTok } from './tiktok.js';

export const MARKETPLACE_LABEL = 'TikTok Shop / Tokopedia';
export const THIN_MARGIN_PCT = 10;
export const ANALYSIS_DEFAULTS = { packingFee: PRICING_DEFAULTS.packingFee, marketplaceFeePct: PRICING_DEFAULTS.marketplaceFeePct, markupPct: PRICING_DEFAULTS.markupPct };

/** Action priority: 0 pause (out of stock) > 1 raise price (cost up) > 2 cost dropped > 3 nothing. */
export function analyzeExported(product, settings = ANALYSIS_DEFAULTS) {
  const tt = describeTikTok(product);
  if (tt.status === 'not_exported') return null;
  const last = product.tiktok.lastExport;
  const common = { packingFee: settings.packingFee, additionalCosts: product.additionalCosts || 0, marketplaceFeePct: settings.marketplaceFeePct };
  const marginThen = last ? profitAtPrice({ sellingPrice: last.sellingPrice, supplierPrice: last.supplierPrice, ...common }) : null;
  const marginNow = last ? profitAtPrice({ sellingPrice: last.sellingPrice, supplierPrice: product.supplierPrice, ...common }) : null;
  const suggested = calculatePricing({ supplierPrice: product.supplierPrice, ...common, markupPct: settings.markupPct, roundUpTo: LISTING_PRICE_STEP });
  const outOfStock = product.availability === 'out_of_stock' || product.stock === 0;
  const costChange = tt.costChange;
  const action = outOfStock ? 'pause' : costChange > 0 ? 'raise_price' : costChange < 0 ? 'cost_dropped' : null;
  const priority = outOfStock ? 0 : costChange > 0 ? 1 : costChange < 0 ? 2 : 3;
  return {
    product, tt, last, status: tt.status, costChange, outOfStock, action, priority,
    exportedPrice: last?.sellingPrice ?? null, exportedCost: last?.supplierPrice ?? null,
    marginThen, marginNow, suggestedPrice: suggested.sellingPrice, priceGap: last ? suggested.sellingPrice - last.sellingPrice : null,
    sellingAtLoss: !!marginNow && marginNow.netProfit <= 0,
    thinMargin: !!marginNow && marginNow.netProfit > 0 && marginNow.netMargin < THIN_MARGIN_PCT,
    needsAttention: tt.warnings.length > 0,
  };
}

export const analyzeAll = (products, settings) => (products || []).map((p) => analyzeExported(p, settings)).filter(Boolean);

export const MY_PRODUCT_STATUS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'exported', label: 'Exported (not confirmed live)' },
  { value: 'live', label: 'Live' },
];
export const MY_PRODUCT_SORTS = [
  { value: 'attention', label: 'Needs attention first' },
  { value: 'recent', label: 'Last exported' },
  { value: 'margin-asc', label: 'Lowest margin now' },
  { value: 'name-asc', label: 'Name A-Z' },
];

export function filterAnalyzed(list, { query = '', status = 'all', attentionOnly = false } = {}) {
  const q = query.trim().toLowerCase();
  return list.filter((a) => {
    if (q && !`${a.product.name} ${a.product.sku} ${a.product.brand}`.toLowerCase().includes(q)) return false;
    if (status !== 'all' && a.status !== status) return false;
    if (attentionOnly && !a.needsAttention) return false;
    return true;
  });
}

const exportedAt = (a) => new Date(a.last?.exportedAt || 0).getTime();
export function sortAnalyzed(list, key = 'attention') {
  const by = {
    attention: (a, b) => a.priority - b.priority || exportedAt(b) - exportedAt(a),
    recent: (a, b) => exportedAt(b) - exportedAt(a),
    'margin-asc': (a, b) => (a.marginNow?.netMargin ?? Infinity) - (b.marginNow?.netMargin ?? Infinity),
    'name-asc': (a, b) => a.product.name.localeCompare(b.product.name),
  };
  return [...list].sort(by[key] || by.attention);
}

export const summarize = (list) => ({
  total: list.length,
  live: list.filter((a) => a.status === 'live').length,
  waiting: list.filter((a) => a.status === 'exported').length,
  attention: list.filter((a) => a.needsAttention).length,
  outOfStock: list.filter((a) => a.outOfStock).length,
  costUp: list.filter((a) => !a.outOfStock && a.costChange > 0).length,
  costDown: list.filter((a) => !a.outOfStock && a.costChange < 0).length,
});

/** A change is "handled" until the supplier price or stock changes again. */
export const reviewSignature = (product) => `${product.supplierPrice}|${product.availability ?? ''}|${product.stock ?? ''}`;

const ACTION_TEXT = { pause: 'Pause listing (supplier out of stock)', raise_price: 'Raise price', cost_dropped: 'Cost dropped: lower price or keep extra margin' };
/** Tab-separated list to paste into a spreadsheet: only products that need a decision. */
export function priceUpdateText(list) {
  const rows = list.filter((a) => a.action);
  const head = ['SKU', 'Product', 'Cost at export', 'Cost now', 'Price in export file', 'Suggested price', 'Action'].join('\t');
  const body = rows.map((a) => [a.product.sku, a.product.name.replace(/\s+/g, ' '), a.exportedCost, a.product.supplierPrice, a.exportedPrice, a.outOfStock ? '' : a.suggestedPrice, ACTION_TEXT[a.action]].join('\t'));
  return [head, ...body].join('\n');
}
