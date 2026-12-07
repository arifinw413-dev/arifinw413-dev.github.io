import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveAvailability, mapJsonLdProduct, parseRupiah, parseStock, parseWeightGrams, deriveSku, normalizeScraped } from '../src/supplier/parse.js';

test('parseRupiah handles Indonesian and English formats', () => {
  const cases = [['Rp 1.250.000', 1250000], ['Rp1.250.000,-', 1250000], ['IDR 99.000', 99000], ['1,250,000', 1250000], ['Rp 42.000', 42000], ['Rp. 289000', 289000],
    ['Harga: Rp 1.250.000 / pcs', 1250000], ['Rp 99.5', 99], ['Rp 1.250.000,50', 1250000], ['125000', 125000], ['  Rp\u00a0350.000 ', 350000]];
  for (const [input, want] of cases) assert.equal(parseRupiah(input), want, input);
});
test('parseRupiah rejects unreadable input', () => {
  for (const bad of [null, undefined, '', 'Hubungi kami', 'Rp', '--']) assert.equal(parseRupiah(bad), null, String(bad));
});
test('parseStock', () => {
  assert.equal(parseStock('Stok: 12'), 12); assert.equal(parseStock('184 pcs'), 184); assert.equal(parseStock('Stok Habis'), 0);
  assert.equal(parseStock('Out of stock'), 0); assert.equal(parseStock('Tersedia'), null); assert.equal(parseStock(null), null); assert.equal(parseStock('Stok: 1.200'), 1200);
});
test('parseWeightGrams', () => {
  assert.equal(parseWeightGrams('1.2 kg'), 1200); assert.equal(parseWeightGrams('0,5kg'), 500); assert.equal(parseWeightGrams('250 gram'), 250);
  assert.equal(parseWeightGrams('Berat: 180 g'), 180); assert.equal(parseWeightGrams('heavy'), null);
});
test('SKU is never invented: explicit value, else URL regex, else null', () => {
  assert.equal(deriveSku({ sku: ' JKN-1 ', url: 'https://x/p/zzz' }, null), 'JKN-1');
  assert.equal(deriveSku({ url: 'https://x/produk/abc-123-mouse' }, '/produk/([a-z]+-\\d+)'), 'abc-123');
  assert.equal(deriveSku({ url: 'https://x/produk/abc' }, null), null);
  assert.equal(deriveSku({ url: 'not a url' }, '(.*)'), null);
});
test('normalizeScraped validates required fields and reports why', () => {
  assert.match(normalizeScraped({ name: '', price: 'x', url: 'https://x' }).error, /missing name.*unreadable price.*missing supplier SKU/);
  const ok = normalizeScraped({ name: ' Mouse ', price: 'Rp 42.000', sku: 'A1', stock: 'Stok: 3', images: ['a', 'a', 'b'], weight: '90 g', brand: 'Logitech', url: 'https://x/p' }, { category: 'Mouse' });
  assert.deepEqual([ok.product.supplierSku, ok.product.name, ok.product.supplierPrice, ok.product.supplierStock, ok.product.weight, ok.product.category], ['A1', 'Mouse', 42000, 3, 90, 'Mouse']);
  assert.deepEqual(ok.product.images, ['a', 'b']);
});

test('mapJsonLdProduct maps standard schema.org fields', () => {
  const m = mapJsonLdProduct({ '@type': 'Product', name: 'Mouse', url: 'https://x/p/mouse', image: ['a.jpg', { url: 'b.jpg' }], sku: 'M-1', brand: { name: 'Acme' },
    description: 'd', weight: { value: 90, unitCode: 'GRM' }, offers: { '@type': 'Offer', price: 125000, availability: 'https://schema.org/OutOfStock' } });
  assert.deepEqual([m.name, m.price, m.sku, m.brand, m.weight, m.stock, m.images], ['Mouse', '125000', 'M-1', 'Acme', '90 g', 'out of stock', ['a.jpg', 'b.jpg']]);
  assert.equal(mapJsonLdProduct({ name: 'x', offers: [{ lowPrice: '99000.00', availability: 'InStock' }] }).price, '99000.00');
  assert.equal(parseRupiah('99000.00'), 99000);
  assert.deepEqual(mapJsonLdProduct(null), {});
  assert.equal(mapJsonLdProduct({ name: 'x' }).price, undefined);
});

test('deriveAvailability never guesses', () => {
  assert.equal(deriveAvailability('out of stock', 0), 'out_of_stock'); assert.equal(deriveAvailability('Stok Habis', 0), 'out_of_stock');
  assert.equal(deriveAvailability('in stock', null), 'in_stock'); assert.equal(deriveAvailability('Stok: 5', 5), 'in_stock');
  assert.equal(deriveAvailability(undefined, null), null); assert.equal(deriveAvailability('???', null), null);
  assert.equal(normalizeScraped({ name: 'A', price: '1000', sku: 'S', stock: 'in stock', url: 'https://x' }).product.availability, 'in_stock');
});

import { rewriteImageUrls } from '../src/supplier/parse.js';
test('rewriteImageUrls upgrades gallery thumbnails to the original size and leaves other URLs alone', () => {
  const rule = { from: '/thumbnail/', to: '/original/' };
  assert.deepEqual(
    rewriteImageUrls(['https://cdn.example/2026/11/images/products/ceee7a/thumbnail/a.png', 'https://cdn.example/other/b.jpg'], rule),
    ['https://cdn.example/2026/11/images/products/ceee7a/original/a.png', 'https://cdn.example/other/b.jpg'],
  );
  assert.deepEqual(rewriteImageUrls(['https://x/thumbnail/a.png'], null), ['https://x/thumbnail/a.png']);
  assert.deepEqual(rewriteImageUrls(['https://x/thumbnail/a.png'], { from: '', to: 'y' }), ['https://x/thumbnail/a.png']);
  assert.equal(rewriteImageUrls(undefined, rule), undefined);
});
