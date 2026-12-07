import test from 'node:test';
import assert from 'node:assert/strict';
import {
  profitAtPrice,
  calculatePricing,
  combinedMarketplaceFeePct,
  marketplaceDeductions,
  MARKUP_RANGE,
} from './pricing.js';

const close = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} !~ ${b}`);

test('base cost = supplier + packing + additional', () => {
  const r = calculatePricing({ supplierPrice: 100000, packingFee: 3000, additionalCosts: 2000 });
  assert.equal(r.baseCost, 105000);
});

test('selling price follows Base x (1+markup) / (1-fee)', () => {
  const r = calculatePricing({ supplierPrice: 100000, packingFee: 3000, markupPct: 30, marketplaceFeePct: 6.5 });
  close(r.sellingPrice, (103000 * 1.3) / 0.935);
});

test('net profit = selling - base - selling x fee, and margin is profit / selling', () => {
  const r = calculatePricing({ supplierPrice: 289000, packingFee: 3000, markupPct: 30, marketplaceFeePct: 11.5 });
  close(r.netProfit, r.sellingPrice - r.baseCost - r.sellingPrice * 0.115);
  close(r.marketplaceFee, r.sellingPrice * 0.115);
  close(r.totalCosts, r.baseCost + r.marketplaceFee);
  close(r.netMargin, (r.netProfit / r.sellingPrice) * 100);
});

test('without fee, profit is exactly markup x base cost', () => {
  const r = calculatePricing({ supplierPrice: 100000, packingFee: 0, markupPct: 25, marketplaceFeePct: 0 });
  assert.equal(r.sellingPrice, 125000);
  assert.equal(r.netProfit, 25000);
});

test('supports the 25% to 30% markup range', () => {
  for (let m = MARKUP_RANGE.min; m <= MARKUP_RANGE.max; m++) {
    const r = calculatePricing({ supplierPrice: 200000, markupPct: m, marketplaceFeePct: 6.5 });
    assert.ok(r.sellingPrice > r.baseCost);
    close(r.netProfit, r.baseCost * (m / 100)); // profit after fee equals markup on base cost
  }
});

test('higher markup always gives higher price and profit', () => {
  const a = calculatePricing({ supplierPrice: 200000, markupPct: 25 });
  const b = calculatePricing({ supplierPrice: 200000, markupPct: 30 });
  assert.ok(b.sellingPrice > a.sellingPrice && b.netProfit > a.netProfit);
});

test('roundUpTo rounds the price up and recomputes profit from the rounded price', () => {
  const r = calculatePricing({ supplierPrice: 100000, markupPct: 30, marketplaceFeePct: 6.5, roundUpTo: 500 });
  assert.equal(r.sellingPrice % 500, 0);
  assert.ok(r.sellingPrice >= (103000 * 1.3) / 0.935);
  close(r.netProfit, r.sellingPrice - r.baseCost - r.sellingPrice * 0.065);
});

test('bad input is sanitised instead of producing NaN / Infinity', () => {
  const r = calculatePricing({ supplierPrice: 'abc', packingFee: -500, markupPct: undefined, marketplaceFeePct: 150 });
  for (const v of Object.values(r)) assert.ok(Number.isFinite(v), `non-finite value: ${v}`);
  assert.equal(r.packingFee, 0);
  assert.ok(r.marketplaceFeePct <= 99);
});

test('marketplace fee breakdown sums to 11.5% and splits correctly', () => {
  close(combinedMarketplaceFeePct(), 11.5);
  const d = marketplaceDeductions(100000);
  close(d.categoryAndPayment, 7500);
  close(d.freeShipping, 4000);
  close(d.total, 11500);
});

test('profitAtPrice agrees with calculatePricing at the price it produced', () => {
  const calc = calculatePricing({ supplierPrice: 289000, packingFee: 3000, markupPct: 30, marketplaceFeePct: 6.5 });
  const p = profitAtPrice({ sellingPrice: calc.sellingPrice, supplierPrice: 289000, packingFee: 3000, marketplaceFeePct: 6.5 });
  close(p.netProfit, calc.netProfit); close(p.netMargin, calc.netMargin); close(p.baseCost, calc.baseCost);
});

test('profitAtPrice shows the margin shrinking (or turning into a loss) when the supplier raises the cost', () => {
  const before = profitAtPrice({ sellingPrice: 100000, supplierPrice: 70000 });
  const after = profitAtPrice({ sellingPrice: 100000, supplierPrice: 90000 });
  assert.ok(after.netMargin < before.netMargin);
  assert.ok(profitAtPrice({ sellingPrice: 100000, supplierPrice: 95000 }).netProfit < 0);
  assert.equal(profitAtPrice({ sellingPrice: 0, supplierPrice: 1000 }).netMargin, 0);
  assert.ok(Number.isFinite(profitAtPrice({}).netProfit));
});
