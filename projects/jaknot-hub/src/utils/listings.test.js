import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeListing, analyzeListings, basePricing, exportedCount, summarize } from './listings.js';

const settings = { pricing: { packingFee: 3000, tiktok: { markupPct: 30, marketplaceFeePct: 6.5 }, shopee: { markupPct: 28, marketplaceFeePct: 12 } } };
const info = (status, supplierPrice, sellingPrice, extra = {}) => ({ status, liveAt: null, exportCount: 1, lastExport: { exportedAt: '2026-11-24T12:00:00Z', category: 'X', sellingPrice, supplierPrice, fileName: 'f.xlsx' }, ...extra });
const product = (over = {}) => ({ sku: 'A', name: 'Baseus Hub', brand: 'Baseus', supplierPrice: 100000, availability: 'in_stock', stock: null, tiktok: null, shopee: null, ...over });

test('products never exported to the marketplace are not listed', () => {
  assert.equal(analyzeListing(product(), 'tiktok', { settings }), null);
  assert.equal(analyzeListing(product({ tiktok: info('exported', 100000, 150000) }), 'shopee', { settings }), null);
  assert.equal(exportedCount([product(), product({ shopee: info('live', 1, 1) })], 'shopee'), 1);
});

test('each marketplace is analysed with its own fee and markup', () => {
  const p = product({ tiktok: info('exported', 100000, 150000), shopee: info('exported', 100000, 150000) });
  const t = analyzeListing(p, 'tiktok', { settings });
  const s = analyzeListing(p, 'shopee', { settings });
  assert.ok(t.marginNow.netMargin > s.marginNow.netMargin); // the higher Shopee fee leaves less margin at the same price
  assert.ok(s.suggestedPrice > t.suggestedPrice - 20000); // and the suggestion follows Shopee's own markup and fee
  assert.deepEqual(basePricing(settings, 'shopee'), { packingFee: 3000, markupPct: 28, marketplaceFeePct: 12 });
  assert.equal(basePricing(null, 'shopee').packingFee, 3000); // built-in defaults without saved settings
});

test('a pricing rule changes the suggested price of the matching products only', () => {
  const rules = [{ id: 7, name: 'Baseus', marketplace: 'all', enabled: true, match: { brand: 'Baseus' }, markupPct: 25, marketplaceFeePct: null }];
  const p = product({ tiktok: info('exported', 100000, 150000) });
  const withRule = analyzeListing(p, 'tiktok', { settings, rules });
  const without = analyzeListing(p, 'tiktok', { settings });
  assert.deepEqual(withRule.rule, { id: 7, name: 'Baseus' });
  assert.equal(without.rule, null);
  assert.ok(withRule.suggestedPrice < without.suggestedPrice);
  assert.equal(analyzeListing({ ...p, brand: 'Other' }, 'tiktok', { settings, rules }).rule, null);
});

test('cost changes, stock-outs and losses are flagged, with the right priority', () => {
  const up = analyzeListing(product({ supplierPrice: 110000, tiktok: info('exported', 100000, 150000) }), 'tiktok', { settings });
  assert.deepEqual([up.action, up.priority, up.costChange, up.needsAttention], ['raise_price', 1, 10000, true]);
  const down = analyzeListing(product({ supplierPrice: 90000, tiktok: info('exported', 100000, 150000) }), 'tiktok', { settings });
  assert.deepEqual([down.action, down.priority], ['cost_dropped', 2]);
  const gone = analyzeListing(product({ availability: 'out_of_stock', supplierPrice: 110000, tiktok: info('exported', 100000, 150000) }), 'tiktok', { settings });
  assert.deepEqual([gone.action, gone.priority, gone.outOfStock], ['pause', 0, true]); // stock-out beats a cost change
  const ok = analyzeListing(product({ tiktok: info('live', 100000, 150000, { liveAt: '2026-11-25T12:00:00Z' }) }), 'tiktok', { settings });
  assert.deepEqual([ok.action, ok.priority, ok.needsAttention, ok.status], [null, 3, false, 'live']);
  const loss = analyzeListing(product({ supplierPrice: 200000, tiktok: info('exported', 100000, 150000) }), 'tiktok', { settings });
  assert.equal(loss.sellingAtLoss, true);
  const thin = analyzeListing(product({ tiktok: info('exported', 100000, 118000) }), 'tiktok', { settings });
  assert.deepEqual([thin.sellingAtLoss, thin.thinMargin], [false, true]);
});

test('a list is analysed per marketplace and summarised', () => {
  const list = [
    product({ sku: 'A', tiktok: info('live', 100000, 150000) }),
    product({ sku: 'B', supplierPrice: 120000, tiktok: info('exported', 100000, 150000), shopee: info('exported', 100000, 150000) }),
    product({ sku: 'C' }),
  ];
  const tk = analyzeListings(list, 'tiktok', { settings });
  assert.deepEqual(tk.map((a) => a.product.sku), ['A', 'B']);
  assert.deepEqual(summarize(tk), { total: 2, live: 1, waiting: 1, attention: 1, outOfStock: 0, costUp: 1, costDown: 0 });
  assert.equal(analyzeListings(list, 'shopee', { settings }).length, 1);
  assert.deepEqual(analyzeListings(undefined, 'shopee', {}), []);
});

import { describeExport, exportStatus as status } from './marketplaceExport.js';
test('describeExport reads the chosen marketplace and keeps the labels readable', () => {
  const p = product({ tiktok: info('exported', 100000, 150000), shopee: info('live', 100000, 150000, { liveAt: '2026-11-26T12:00:00Z' }) });
  assert.equal(status(p, 'tiktok'), 'exported');
  assert.equal(status(p, 'shopee'), 'live');
  assert.equal(describeExport(p, 'shopee').label, 'Live 26 Nov');
  assert.equal(describeExport(p, 'tiktok').label, 'Exported 24 Nov');
  assert.equal(describeExport(product(), 'shopee').status, 'not_exported');
});
