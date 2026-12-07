import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeExported, analyzeAll, filterAnalyzed, sortAnalyzed, summarize, reviewSignature, priceUpdateText, THIN_MARGIN_PCT } from './myProducts.js';

const mk = (n, over = {}, tiktok = {}) => ({
  id: n, sku: `S${n}`, name: `Product ${n}`, brand: 'Taff', supplierPrice: 100000, stock: null, availability: 'in_stock', additionalCosts: 0,
  tiktok: { status: 'exported', liveAt: null, exportCount: 1, lastExport: { exportedAt: `2026-11-${10 + n}T10:00:00Z`, category: 'Phones & Electronics > X', sellingPrice: 150000, supplierPrice: 100000, fileName: 'f.xlsx' }, ...tiktok },
  ...over,
});

test('products never exported are not part of "My Products"', () => {
  assert.equal(analyzeExported(mk(1, {}, { status: 'not_exported', lastExport: null })), null);
  assert.equal(analyzeExported({ supplierPrice: 1, tiktok: null }), null);
  assert.equal(analyzeAll([mk(1), mk(2, {}, { status: 'not_exported' })]).length, 1);
});

test('unchanged products need no action and keep the same margin', () => {
  const a = analyzeExported(mk(1));
  assert.deepEqual([a.action, a.priority, a.needsAttention, a.costChange], [null, 3, false, 0]);
  assert.ok(Math.abs(a.marginNow.netMargin - a.marginThen.netMargin) < 1e-9);
});

test('cost increase: raise-price action, margin falls, suggested price above the old one', () => {
  const a = analyzeExported(mk(1, { supplierPrice: 107000 }));
  assert.deepEqual([a.action, a.priority, a.costChange, a.needsAttention], ['raise_price', 1, 7000, true]);
  assert.ok(a.marginNow.netMargin < a.marginThen.netMargin);
  assert.ok(a.suggestedPrice > 0 && a.priceGap === a.suggestedPrice - 150000);
});

test('cost decrease is informational; out of stock beats everything else', () => {
  const down = analyzeExported(mk(1, { supplierPrice: 90000 }));
  assert.deepEqual([down.action, down.priority], ['cost_dropped', 2]);
  assert.ok(down.marginNow.netMargin > down.marginThen.netMargin);
  const oos = analyzeExported(mk(2, { supplierPrice: 107000, availability: 'out_of_stock' }));
  assert.deepEqual([oos.action, oos.priority, oos.outOfStock], ['pause', 0, true]);
  assert.equal(analyzeExported(mk(3, { stock: 0, availability: null })).action, 'pause');
});

test('selling at a loss / thin margin are flagged from the price in the export file', () => {
  const loss = analyzeExported(mk(1, { supplierPrice: 150000 }));
  assert.equal(loss.sellingAtLoss, true);
  const thin = analyzeExported(mk(2, { supplierPrice: 128000 }));
  assert.ok(thin.marginNow.netProfit > 0 && thin.marginNow.netMargin < THIN_MARGIN_PCT && thin.thinMargin && !thin.sellingAtLoss, JSON.stringify(thin.marginNow));
  assert.equal(analyzeExported(mk(3)).thinMargin, false);
});

test('filter by text, status, attention', () => {
  const list = analyzeAll([mk(1), mk(2, { supplierPrice: 107000 }), mk(3, {}, { status: 'live', liveAt: '2026-11-20T00:00:00Z' })]);
  assert.equal(filterAnalyzed(list, { query: 'product 2' }).length, 1);
  assert.equal(filterAnalyzed(list, { query: 's3' }).length, 1);
  assert.equal(filterAnalyzed(list, { status: 'live' }).length, 1);
  assert.equal(filterAnalyzed(list, { status: 'exported' }).length, 2);
  assert.equal(filterAnalyzed(list, { attentionOnly: true }).length, 1);
});

test('sorting: attention first (pause, raise, drop), then newest export; margin and name sorts', () => {
  const list = analyzeAll([mk(1), mk(2, { supplierPrice: 90000 }), mk(3, { supplierPrice: 107000 }), mk(4, { availability: 'out_of_stock' })]);
  assert.deepEqual(sortAnalyzed(list, 'attention').map((a) => a.product.sku), ['S4', 'S3', 'S2', 'S1']);
  assert.equal(sortAnalyzed(list, 'recent')[0].product.sku, 'S4');
  assert.equal(sortAnalyzed(list, 'margin-asc')[0].product.sku, 'S3');
  assert.equal(sortAnalyzed(list, 'name-asc')[0].product.sku, 'S1');
  assert.equal(list[0].product.sku, 'S1'); // input untouched
});

test('summary counts', () => {
  const list = analyzeAll([mk(1), mk(2, { supplierPrice: 107000 }), mk(3, { supplierPrice: 90000 }), mk(4, { availability: 'out_of_stock' }), mk(5, {}, { status: 'live', liveAt: 'x' })]);
  assert.deepEqual(summarize(list), { total: 5, live: 1, waiting: 4, attention: 3, outOfStock: 1, costUp: 1, costDown: 1 });
});

test('review signature changes when price or stock changes again', () => {
  const a = reviewSignature(mk(1));
  assert.equal(a, reviewSignature(mk(1)));
  assert.notEqual(a, reviewSignature(mk(1, { supplierPrice: 101000 })));
  assert.notEqual(a, reviewSignature(mk(1, { availability: 'out_of_stock' })));
});

test('price update list only contains products that need a decision', () => {
  const list = analyzeAll([mk(1), mk(2, { supplierPrice: 107000 }), mk(3, { availability: 'out_of_stock' })]);
  const lines = priceUpdateText(list).split('\n');
  assert.equal(lines.length, 3); // header + 2
  assert.match(lines[0], /^SKU\tProduct\tCost at export/);
  const raise = lines.find((l) => l.startsWith('S2')).split('\t');
  assert.deepEqual([raise[2], raise[3], raise[4]], ['100000', '107000', '150000']);
  assert.match(raise[6], /Raise price/);
  assert.match(lines.find((l) => l.startsWith('S3')), /Pause listing/);
  assert.equal(lines.find((l) => l.startsWith('S3')).split('\t')[5], ''); // no suggested price for a product to pause
});
