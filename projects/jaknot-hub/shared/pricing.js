/**
 * Pricing engine (pure functions, no React).
 *
 *   Base Cost     = Supplier Price + Packing Fee + Additional Costs
 *   Selling Price = Base Cost x (1 + Markup) / (1 - Marketplace Fee)
 *   Net Profit    = Selling Price - Base Cost - (Selling Price x Marketplace Fee)
 *
 * Percentages are passed as human numbers (30 means 30%).
 */

export const MARKUP_RANGE = { min: 25, max: 30 };

/** Markup the backend accepts (business rule: 25-30%). The UI also offers 20/35 presets for what-if use. */
export const isMarkupInRange = (pct) => Number.isFinite(Number(pct)) && pct >= MARKUP_RANGE.min && pct <= MARKUP_RANGE.max;
export const MARKUP_PRESETS = [20, 25, 30, 35];

export const MARKETPLACE_FEE_BREAKDOWN = {
  categoryFeePct: 6.5,
  paymentFeePct: 1,
  freeShippingProgramPct: 4,
};

/** Listing prices are rounded UP to the nearest Rp500 (e.g. 143.208 -> 143.500). */
export const LISTING_PRICE_STEP = 500;

export const PRICING_DEFAULTS = {
  supplierPrice: 0,
  packingFee: 3000,
  markupPct: 30,
  marketplaceFeePct: 6.5,
  additionalCosts: 0,
  /** Round the selling price UP to this step (0 = exact). */
  roundUpTo: 0,
};

const toNumber = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const nonNegative = (v) => Math.max(0, toNumber(v));

/** Sum of every marketplace deduction, e.g. 6.5 + 1 + 4 = 11.5 */
export function combinedMarketplaceFeePct(breakdown = MARKETPLACE_FEE_BREAKDOWN) {
  return Object.values(breakdown).reduce((sum, pct) => sum + toNumber(pct), 0);
}

export function calculatePricing(input = {}) {
  const cfg = { ...PRICING_DEFAULTS, ...input };

  const supplierPrice = nonNegative(cfg.supplierPrice);
  const packingFee = nonNegative(cfg.packingFee);
  const additionalCosts = nonNegative(cfg.additionalCosts);
  const markup = nonNegative(cfg.markupPct) / 100;
  // A fee of 100% or more would divide by zero / go negative, so cap it.
  const feeRate = Math.min(nonNegative(cfg.marketplaceFeePct), 99) / 100;
  const roundUpTo = nonNegative(cfg.roundUpTo);

  const baseCost = supplierPrice + packingFee + additionalCosts;
  let sellingPrice = (baseCost * (1 + markup)) / (1 - feeRate);
  if (roundUpTo > 0) sellingPrice = Math.ceil(sellingPrice / roundUpTo) * roundUpTo;

  const marketplaceFee = sellingPrice * feeRate;
  const netProfit = sellingPrice - baseCost - marketplaceFee;
  const totalCosts = baseCost + marketplaceFee;
  const netMargin = sellingPrice > 0 ? (netProfit / sellingPrice) * 100 : 0;

  return {
    supplierPrice,
    packingFee,
    additionalCosts,
    baseCost,
    markupPct: markup * 100,
    marketplaceFeePct: feeRate * 100,
    sellingPrice,
    marketplaceFee,
    totalCosts,
    netProfit,
    netMargin,
  };
}

/** Split the marketplace fee into its named components for display. */
export function marketplaceDeductions(sellingPrice, breakdown = MARKETPLACE_FEE_BREAKDOWN) {
  const price = nonNegative(sellingPrice);
  const categoryAndPayment =
    (price * (toNumber(breakdown.categoryFeePct) + toNumber(breakdown.paymentFeePct))) / 100;
  const freeShipping = (price * toNumber(breakdown.freeShippingProgramPct)) / 100;
  return { categoryAndPayment, freeShipping, total: categoryAndPayment + freeShipping };
}

/**
 * Profit if you sell at `sellingPrice` (e.g. the price already on the marketplace) with a given supplier cost.
 * Same cost model as calculatePricing: base cost = supplier + packing + additional; fee = % of the selling price.
 */
export function profitAtPrice({ sellingPrice, supplierPrice, packingFee = PRICING_DEFAULTS.packingFee, additionalCosts = 0, marketplaceFeePct = PRICING_DEFAULTS.marketplaceFeePct } = {}) {
  const price = nonNegative(sellingPrice);
  const baseCost = nonNegative(supplierPrice) + nonNegative(packingFee) + nonNegative(additionalCosts);
  const marketplaceFee = (price * Math.min(nonNegative(marketplaceFeePct), 99)) / 100;
  const netProfit = price - baseCost - marketplaceFee;
  return { sellingPrice: price, baseCost, marketplaceFee, netProfit, netMargin: price > 0 ? (netProfit / price) * 100 : 0 };
}
