import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDb, sampleProduct } from './helpers.js';
import { openDatabase, migrate } from '../src/db/index.js';

test('database opens, migrations are idempotent, tables exist', async () => {
  const db = await openDatabase(':memory:');
  assert.deepEqual(migrate(db), ['001_init.sql', '002_availability.sql', '003_tiktok_exports.sql', '004_image_prefs.sql', '005_marketplaces_settings.sql', '006_pricing_rules.sql']);
  assert.deepEqual(migrate(db), []);
  const t = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name);
  for (const n of ['products', 'product_history', 'import_jobs', 'product_exports', 'app_settings', 'pricing_rules', 'schema_migrations']) assert.ok(t.includes(n), n);
  assert.equal(db.prepare('SELECT 1 AS ok').get().ok, 1);
});

test('upsert: created -> unchanged -> updated, history only on price/stock change', async () => {
  const { productRepo } = await makeDb();
  const p = sampleProduct(1, { supplierStock: 5 });
  assert.equal(productRepo.upsert(p, { now: '2026-01-01T00:00:00Z' }).status, 'created');
  assert.equal(productRepo.upsert(p, { now: '2026-01-02T00:00:00Z' }).status, 'unchanged');
  const id = productRepo.getBySku('SKU-1').id;
  assert.equal(productRepo.history(id).length, 1);
  assert.equal(productRepo.getBySku('SKU-1').lastSyncedAt, '2026-01-02T00:00:00Z'); // synced time moves, updatedAt does not
  assert.equal(productRepo.getBySku('SKU-1').updatedAt, '2026-01-01T00:00:00Z');
  assert.equal(productRepo.upsert({ ...p, supplierPrice: 99000 }, { now: '2026-01-03T00:00:00Z' }).status, 'updated');
  assert.equal(productRepo.upsert({ ...p, supplierPrice: 99000, supplierStock: 0 }, { now: '2026-01-04T00:00:00Z' }).status, 'updated');
  const h = productRepo.history(id);
  assert.deepEqual(h.map((x) => [x.supplierPrice, x.supplierStock]), [[51000, 5], [99000, 5], [99000, 0]]);
});

test('duplicate SKU never creates a second row; listing-only re-import keeps earlier details', async () => {
  const { productRepo, db } = await makeDb();
  productRepo.upsert(sampleProduct(1, { description: 'Long text', images: ['a.jpg'], specifications: { Weight: '90 g' }, weight: 90 }));
  productRepo.upsert(sampleProduct(1, { description: null, images: [], specifications: {}, weight: null }));
  assert.equal(db.prepare('SELECT COUNT(*) n FROM products').get().n, 1);
  const p = productRepo.getBySku('SKU-1');
  assert.deepEqual([p.description, p.images, p.specifications, p.weight], ['Long text', ['a.jpg'], { Weight: '90 g' }, 90]);
  assert.throws(() => db.prepare("INSERT INTO products (supplier_sku,name,supplier_price,last_synced_at,created_at,updated_at) VALUES ('SKU-1','x',1,'t','t','t')").run(), /UNIQUE/);
});

test('list: search, filters, sort, pagination, categories', async () => {
  const { productRepo } = await makeDb();
  for (let i = 1; i <= 25; i += 1) productRepo.upsert(sampleProduct(i));
  assert.equal(productRepo.list({ search: 'kingston' }).total, 12);   // brand match (even numbers)
  assert.equal(productRepo.list({ search: 'sku-7' }).total, 1);
  assert.equal(productRepo.list({ search: 'PRODUCT 2' }).total, 7);   // 2, 20-25
  assert.equal(productRepo.list({ search: '100%' }).total, 0);        // LIKE wildcards are escaped
  assert.equal(productRepo.list({ category: 'Storage' }).total, 8);
  assert.equal(productRepo.list({ inStock: true }).total, 20);
  assert.equal(productRepo.list({ minPrice: 70000, maxPrice: 72000 }).total, 3);
  const page = productRepo.list({ sort: 'price-desc', page: 3, pageSize: 10 });
  assert.equal(page.items.length, 5); assert.equal(page.totalPages, 3);
  assert.equal(productRepo.list({ sort: 'price-asc' }).items[0].supplierSku, 'SKU-1');
  assert.deepEqual(productRepo.categories().map((c) => c.name).sort(), ['Mouse', 'Storage']);
  assert.equal(productRepo.categories().reduce((s, c) => s + c.productCount, 0), 25);
});

test('constraints reject negative prices', async () => {
  const { productRepo } = await makeDb();
  assert.throws(() => productRepo.upsert(sampleProduct(1, { supplierPrice: -5 })), /CHECK/);
});

test('availability: unknown quantity stays NULL; in/out of stock is explicit and tracked in history', async () => {
  const { productRepo } = await makeDb();
  const base = sampleProduct(1, { supplierStock: null, availability: 'in_stock' });
  productRepo.upsert(base, { now: '2026-01-01T00:00:00Z' });
  let p = productRepo.getBySku('SKU-1'); assert.deepEqual([p.supplierStock, p.availability], [null, 'in_stock']);
  assert.equal(productRepo.upsert(base, { now: '2026-01-02T00:00:00Z' }).status, 'unchanged');
  assert.equal(productRepo.upsert({ ...base, supplierStock: 0, availability: 'out_of_stock' }, { now: '2026-01-03T00:00:00Z' }).status, 'updated');
  assert.equal(productRepo.upsert({ ...base }, { now: '2026-01-04T00:00:00Z' }).status, 'updated'); // back in stock
  assert.equal(productRepo.history(p.id).length, 3);
  assert.equal(productRepo.list({ inStock: true }).total, 1);
  productRepo.upsert({ ...base, supplierStock: 0, availability: 'out_of_stock' });
  assert.equal(productRepo.list({ inStock: true }).total, 0);
  // a re-import that does not say anything about stock must not erase what we know
  productRepo.upsert({ ...base, supplierStock: null, availability: null });
  assert.equal(productRepo.getBySku('SKU-1').availability, 'out_of_stock');
});

test('stats: totals, stock buckets and "added today"', async () => {
  const { productRepo } = await makeDb();
  productRepo.upsert(sampleProduct(1, { supplierStock: null, availability: 'in_stock' }), { now: '2026-01-01T10:00:00Z' });
  productRepo.upsert(sampleProduct(2, { supplierStock: 0, availability: 'out_of_stock' }), { now: '2026-01-01T10:00:00Z' });
  productRepo.upsert(sampleProduct(3, { supplierStock: 7, availability: 'in_stock' }), { now: '2026-01-02T10:00:00Z' });
  const st = productRepo.stats({ since: '2026-01-02T00:00:00Z' });
  assert.deepEqual([st.total, st.inStock, st.outOfStock, st.addedToday], [3, 2, 1, 1]);
  assert.equal(st.lastSyncedAt, '2026-01-02T10:00:00Z');
  assert.deepEqual(Object.values((await makeDb()).productRepo.stats()).slice(0, 4), [0, 0, 0, 0]);
});
