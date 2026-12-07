import test from 'node:test';
import assert from 'node:assert/strict';
import { formatRupiah, formatRupiahShort, formatNumber } from './format.js';
import {
  filterRows,
  sortRows,
  paginate,
  getPageNumbers,
  getStockStatus,
  describeStock,
  getImportState,
  isSelectable,
} from './catalog.js';

const mk = (name, sku, category, stock, price, profit) => ({
  product: { name, sku, brand: name.split(' ')[0], category, stock },
  pricing: { sellingPrice: price, netProfit: profit },
  stockStatus: getStockStatus(stock),
});
const rows = [
  mk('Logitech Mouse', 'JKN-LOG-1', 'Computer Accessories', 50, 70000, 15000),
  mk('Baseus Hub', 'JKN-BAS-1', 'Gadget Accessories', 4, 430000, 90000),
  mk('TP-Link Router', 'JKN-TPL-1', 'Networking', 0, 200000, 45000),
  mk('Kingston SSD', 'JKN-KGS-1', 'Storage Hardware', 65, 600000, 120000),
];

test('rupiah formatting uses dot separators', () => {
  assert.equal(formatRupiah(289000), 'Rp 289.000');
  assert.equal(formatRupiah(8450000), 'Rp 8.450.000');
  assert.equal(formatRupiah(1234567.6, { compact: true }), 'Rp1.234.568');
  assert.equal(formatRupiah(-5000), '-Rp 5.000');
  assert.equal(formatRupiah(24500, { signed: true }), '+Rp 24.500');
  assert.equal(formatNumber(14820), '14.820');
  assert.equal(formatRupiahShort(8450000), 'Rp8.45M');
});

test('search matches name, SKU and brand, case-insensitively', () => {
  assert.equal(filterRows(rows, { query: 'logitech' }).length, 1);
  assert.equal(filterRows(rows, { query: 'jkn-bas' }).length, 1);
  assert.equal(filterRows(rows, { query: '  KINGSTON ' }).length, 1);
  assert.equal(filterRows(rows, { query: 'zzz' }).length, 0);
});

test('category, stock and profit filters combine', () => {
  assert.equal(filterRows(rows, { category: 'Networking' }).length, 1);
  assert.equal(filterRows(rows, { stock: 'in' }).length, 2);
  assert.equal(filterRows(rows, { stock: 'low' }).length, 1);
  assert.equal(filterRows(rows, { stock: 'out' }).length, 1);
  assert.equal(filterRows(rows, { minProfit: 50000 }).length, 2);
  assert.equal(filterRows(rows, { stock: 'in', minProfit: 100000 }).length, 1);
});

test('sorting', () => {
  assert.deepEqual(sortRows(rows, 'profit-desc').map((r) => r.product.sku)[0], 'JKN-KGS-1');
  assert.deepEqual(sortRows(rows, 'price-asc').map((r) => r.product.sku)[0], 'JKN-LOG-1');
  assert.deepEqual(sortRows(rows, 'name-asc').map((r) => r.product.name)[0], 'Baseus Hub');
  assert.equal(sortRows(rows, 'stock-desc')[0].product.stock, 65);
  assert.equal(rows[0].product.sku, 'JKN-LOG-1'); // input is not mutated
});

test('pagination clamps and slices', () => {
  const items = Array.from({ length: 14 }, (_, i) => i);
  assert.deepEqual(paginate(items, 1, 6).items, [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(paginate(items, 3, 6).items, [12, 13]);
  assert.equal(paginate(items, 99, 6).page, 3);
  assert.equal(paginate([], 1, 6).totalPages, 1);
});

test('page number list collapses gaps', () => {
  assert.deepEqual(getPageNumbers(1, 3), [1, 2, 3]);
  assert.deepEqual(getPageNumbers(1, 9), [1, 2, '...', 9]);
  assert.deepEqual(getPageNumbers(5, 9), [1, '...', 4, 5, 6, '...', 9]);
});

test('only ready-to-import products are selectable', () => {
  const p = { stock: 5 };
  assert.equal(isSelectable(getImportState(p, 'not_listed')), true);
  assert.equal(isSelectable(getImportState(p, 'listed')), false);
  assert.equal(isSelectable(getImportState(p, 'draft')), false);
  assert.equal(getImportState({ stock: 0 }, 'not_listed'), 'supplier_oos');
  assert.equal(isSelectable('supplier_oos'), false);
});

test('stock with unknown quantity is never treated as zero', () => {
  assert.equal(getStockStatus(null, 'in_stock'), 'in');
  assert.equal(getStockStatus(null, 'out_of_stock'), 'out');
  assert.equal(getStockStatus(null, undefined), 'unknown');
  assert.equal(getStockStatus(0, undefined), 'out');
  assert.equal(getStockStatus(4, 'in_stock'), 'low');
  assert.equal(getStockStatus(50), 'in');
  assert.equal(describeStock({ stock: null, availability: 'in_stock' }).label, 'In stock');
  assert.equal(describeStock({ stock: 3 }).foot, '3 units left');
  assert.equal(getImportState({ stock: null, availability: 'out_of_stock' }, 'not_listed'), 'supplier_oos');
  assert.equal(getImportState({ stock: null, availability: 'in_stock' }, 'not_listed'), 'ready');
});

import { effectiveListing } from './catalog.js';
test('with the backend, a fake demo import never locks a product; in the demo it still does', () => {
  const p = { sku: 'A', shopeeStatus: 'not_listed', availability: 'in_stock', stock: null };
  assert.equal(effectiveListing(p, { A: 'draft' }, 'live'), 'not_listed');
  assert.equal(effectiveListing(p, { A: 'published_demo' }, 'live'), 'not_listed');
  assert.equal(effectiveListing(p, { A: 'draft' }, 'demo'), 'draft');
  assert.equal(effectiveListing(p, {}, 'demo'), 'not_listed');
  assert.equal(isSelectable(getImportState(p, effectiveListing(p, { A: 'draft' }, 'live'))), true); // stays tickable
  assert.equal(isSelectable(getImportState(p, effectiveListing(p, { A: 'draft' }, 'demo'))), false);
});
