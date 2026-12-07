import test from 'node:test';
import assert from 'node:assert/strict';
import { describeTikTok, tiktokStatus } from './tiktok.js';
import { filterRows } from './catalog.js';

const base = { sku: 'A', name: 'A product', brand: 'B', category: 'C', supplierPrice: 100000, stock: null, availability: 'in_stock' };
const exported = (extra = {}) => ({ ...base, tiktok: { status: 'exported', liveAt: null, exportCount: 1, lastExport: { exportedAt: '2026-11-24T12:00:00Z', category: 'Audio & Video/Mikrofon', sellingPrice: 139000, supplierPrice: 96800, fileName: 'f.xlsx' } }, ...extra });

test('products without export data (and demo products) read as not exported', () => {
  assert.equal(tiktokStatus(base), 'not_exported');
  assert.equal(tiktokStatus({ ...base, tiktok: null }), 'not_exported');
  assert.deepEqual(describeTikTok(base), { status: 'not_exported', label: null, warnings: [], costChange: 0, exportedPrice: null, exportedCost: null });
});

test('an exported product shows the export date and what was true then', () => {
  const d = describeTikTok(exported({ supplierPrice: 96800 }));
  assert.equal(d.status, 'exported');
  assert.equal(d.label, 'Exported 24 Nov');
  assert.deepEqual([d.exportedPrice, d.exportedCost, d.costChange, d.warnings], [139000, 96800, 0, []]);
});

test('cost changes since the export are flagged in both directions', () => {
  const up = describeTikTok(exported());
  assert.equal(up.costChange, 3200);
  assert.deepEqual(up.warnings, [{ code: 'COST_CHANGED', tone: 'warning', costChange: 3200 }]);
  const down = describeTikTok(exported({ supplierPrice: 90000 }));
  assert.deepEqual(down.warnings, [{ code: 'COST_CHANGED', tone: 'info', costChange: -6800 }]);
});

test('a supplier that ran out of stock after the export raises a warning', () => {
  assert.ok(describeTikTok(exported({ supplierPrice: 96800, availability: 'out_of_stock' })).warnings.some((w) => w.code === 'SUPPLIER_OOS'));
  assert.ok(describeTikTok(exported({ supplierPrice: 96800, stock: 0 })).warnings.some((w) => w.code === 'SUPPLIER_OOS'));
});

test('live products say so', () => {
  const live = exported({ supplierPrice: 96800 });
  live.tiktok = { ...live.tiktok, status: 'live', liveAt: '2026-11-25T12:00:00Z' };
  assert.equal(describeTikTok(live).label, 'Live on TikTok 25 Nov');
});

test('the catalog can be filtered by TikTok status', () => {
  const mk = (product) => ({ product, pricing: { netProfit: 1 }, stockStatus: 'in' });
  const live = exported(); live.tiktok = { ...live.tiktok, status: 'live' };
  const rows = [mk(base), mk(exported()), mk(live)];
  assert.equal(filterRows(rows, {}).length, 3);
  assert.equal(filterRows(rows, { tiktok: 'all' }).length, 3);
  assert.equal(filterRows(rows, { tiktok: 'not_exported' }).length, 1);
  assert.equal(filterRows(rows, { tiktok: 'exported' }).length, 1);
  assert.equal(filterRows(rows, { tiktok: 'live' }).length, 1);
});
