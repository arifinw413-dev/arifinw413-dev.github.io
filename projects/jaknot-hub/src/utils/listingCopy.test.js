import test from 'node:test';
import assert from 'node:assert/strict';
import { buildListingCopy } from './listingCopy.js';
import { supplierProducts, getSupplierProductBySku } from '../data/products.js';
import { calculatePricing } from './pricing.js';

test('listing copy includes brand, features and warranty months', () => {
  const p = getSupplierProductBySku('JKN-BAS-7712');
  const c = buildListingCopy(p);
  assert.match(c.shopee, /BASEUS/);
  assert.match(c.shopee, /GARANSI 12 BULAN/);
  assert.match(c.shopee, /1x HDMI 4K/);
  assert.ok(c.tags.includes('#Baseus'));
  assert.equal(c.keywords.length, 4);
});

test('mock catalog data is internally consistent', () => {
  const skus = supplierProducts.map((p) => p.sku);
  assert.equal(new Set(skus).size, skus.length, 'duplicate SKUs');
  for (const p of supplierProducts) {
    assert.ok(p.supplierPrice > 0 && p.stock >= 0, p.sku);
    assert.ok(Array.isArray(p.features) && p.features.length, `${p.sku} has no features`);
    assert.ok(p.specs && Object.keys(p.specs).length, `${p.sku} has no specs`);
    const r = calculatePricing({ supplierPrice: p.supplierPrice, additionalCosts: p.additionalCosts, roundUpTo: 500 });
    assert.ok(r.netProfit > 0 && r.sellingPrice > p.supplierPrice, p.sku);
    assert.doesNotThrow(() => buildListingCopy(p), p.sku);
  }
});

test('catalog covers every product type from the brief', () => {
  const names = supplierProducts.map((p) => p.name.toLowerCase()).join('|');
  for (const word of ['mouse', 'keyboard', 'hub', 'router', 'ssd', 'webcam', 'headset|headphones', 'cooling pad']) {
    assert.ok(new RegExp(word).test(names), `missing: ${word}`);
  }
});

test('dashboard stock alerts and price changes reference real catalog SKUs', async () => {
  const { priceChanges } = await import('../data/dashboard.js');
  for (const c of priceChanges) assert.ok(getSupplierProductBySku(c.sku), c.sku);
  const alerts = supplierProducts.filter((p) => p.shopeeStatus === 'listed' && p.stock <= 3);
  assert.equal(alerts.length, 3);
});

test('three headline metrics are distinct (supplier catalog vs my products vs active listings)', async () => {
  const { supplierCatalogMetrics } = await import('../data/products.js');
  const { productMetrics } = await import('../data/dashboard.js');
  const values = [supplierCatalogMetrics.totalSkus, productMetrics.totalProducts, productMetrics.activeListings];
  assert.equal(new Set(values).size, 3);
  assert.ok(productMetrics.activeListings <= productMetrics.totalProducts);
  assert.ok(productMetrics.totalProducts < supplierCatalogMetrics.totalSkus);
});

test('listing copy works for live products (no features, no warranty, only a description)', () => {
  const c = buildListingCopy({ name: 'TaffHOME Kompor', brand: 'TaffHOME', category: 'Elektronik', kind: 'box', description: 'Kompor listrik 2 tungku.', specs: {}, features: [] });
  assert.match(c.shopee, /Deskripsi:\nKompor listrik 2 tungku\./);
  assert.doesNotMatch(c.shopee, /GARANSI|Kartu Garansi|undefined|null/);
  assert.deepEqual(c.tags, ['#TaffHOME', '#Elektronik', '#JaknotHub']);
  assert.equal(c.original, 'Kompor listrik 2 tungku.');
});
