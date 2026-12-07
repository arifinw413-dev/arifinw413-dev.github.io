import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDb, testConfig, sampleProduct } from './helpers.js';
import { createHandlers } from '../src/handlers.js';
import { createConnectorManager } from '../src/supplier/connectorManager.js';
import { createImportManager } from '../src/supplier/importJob.js';
import { loadSelectors } from '../src/supplier/selectors.js';
import { calculatePricing } from '../../shared/pricing.js';
import { AppError, ConflictError } from '../src/lib/errors.js';
import { fileURLToPath } from 'node:url';

const SHIPPED = fileURLToPath(new URL('../config/supplier.selectors.json', import.meta.url));
const CONFIGURED = { login: {}, listing: { itemSelector: '.c', fields: { name: { selector: '.n' }, price: { selector: '.p' }, url: { selector: 'a' }, sku: { selector: '.s' } } }, detail: { enabled: false } };

async function setup({ selectors = () => loadSelectors(SHIPPED).config, source } = {}) {
  const { db, productRepo, importRepo } = await makeDb();
  const config = testConfig();
  const connector = createConnectorManager({ config, getSelectors: selectors, productRepo, createSource: () => source });
  const importer = createImportManager({ productRepo, importRepo, getSource: () => connector.getSource(), getSelectors: selectors, limitMax: 100 });
  return { h: createHandlers({ config, db, productRepo, importRepo, connector, importer, getSelectors: selectors }), productRepo, config, connector };
}
const rejects = async (fn, status, code) => { try { await fn(); } catch (e) { assert.ok(e instanceof AppError, String(e)); assert.equal(e.status, status); if (code) assert.equal(e.code, code); return e; } assert.fail('did not throw'); };

test('GET /api/health reports database status', async () => {
  const { h } = await setup(); const r = h.health();
  assert.equal(r.status, 200); assert.deepEqual([r.body.status, r.body.database], ['ok', 'ok']);
});

test('GET /api/products: filtering, pagination meta, pricing attached, validation errors', async () => {
  const { h, productRepo } = await setup();
  for (let i = 1; i <= 30; i += 1) productRepo.upsert(sampleProduct(i));
  const r = h.listProducts({ query: { search: 'logitech', pageSize: '5', page: '2', sort: 'price-asc' } });
  assert.equal(r.body.pagination.total, 15); assert.equal(r.body.items.length, 5); assert.equal(r.body.pagination.totalPages, 3);
  const p = r.body.items[0];
  assert.deepEqual(p.pricing, calculatePricing({ supplierPrice: p.supplierPrice, packingFee: 3000, markupPct: 30, marketplaceFeePct: 6.5, roundUpTo: 500 }));
  await rejects(() => h.listProducts({ query: { page: '0' } }), 400, 'VALIDATION_ERROR');
  await rejects(() => h.listProducts({ query: { sort: 'nope', pageSize: '1000' } }), 400);
  const e = await rejects(() => h.listProducts({ query: { minPrice: 'abc' } }), 400); assert.equal(e.details[0].field, 'minPrice');
});

test('GET /api/products/:id returns history; unknown id is 404; bad id is 400', async () => {
  const { h, productRepo } = await setup();
  productRepo.upsert(sampleProduct(1)); productRepo.upsert(sampleProduct(1, { supplierPrice: 77000 }));
  const r = h.getProduct({ params: { id: '1' } });
  assert.equal(r.body.supplierSku, 'SKU-1'); assert.equal(r.body.history.length, 2);
  await rejects(() => h.getProduct({ params: { id: '999' } }), 404, 'NOT_FOUND');
  await rejects(() => h.getProduct({ params: { id: 'x' } }), 400);
});

test('GET /api/categories', async () => {
  const { h, productRepo } = await setup();
  for (let i = 1; i <= 6; i += 1) productRepo.upsert(sampleProduct(i));
  assert.equal(h.listCategories().body.items.reduce((s, c) => s + c.productCount, 0), 6);
});

test('POST /api/pricing/calculate uses the shared engine and enforces markup 25-30%', async () => {
  const { h } = await setup();
  const ok = h.calculatePricing({ body: { supplierPrice: 100000, packingFee: 3000, markupPct: 30, marketplaceFeePct: 6.5, additionalCosts: 0 } });
  assert.deepEqual(ok.body.result, calculatePricing({ supplierPrice: 100000, packingFee: 3000, markupPct: 30, marketplaceFeePct: 6.5 }));
  assert.ok(Math.abs(ok.body.result.sellingPrice - (103000 * 1.3) / 0.935) < 0.01);
  for (const m of [25, 27.5, 30]) assert.equal(h.calculatePricing({ body: { supplierPrice: 1000, markupPct: m } }).status ?? 200, 200);
  for (const m of [24.9, 31, 0, -5]) await rejects(() => h.calculatePricing({ body: { supplierPrice: 1000, markupPct: m } }), 400, 'VALIDATION_ERROR');
  await rejects(() => h.calculatePricing({ body: {} }), 400);
  await rejects(() => h.calculatePricing({ body: { supplierPrice: -1 } }), 400);
  await rejects(() => h.calculatePricing({ body: { supplierPrice: 1000, marketplaceFeePct: 80 } }), 400);
  assert.equal(h.calculatePricing({ body: { supplierPrice: 1000 } }).body.input.markupPct, 30); // defaults from config
});

test('import is refused while selectors are unconfigured (no guessing), listing what is missing', async () => {
  const { h } = await setup({ selectors: () => ({ listing: { fields: {} }, detail: { enabled: false } }) });
  const e = await rejects(() => h.supplierImport({ body: { categoryName: 'Mouse' } }), 422, 'SELECTORS_NOT_CONFIGURED');
  assert.ok(e.details.missing.some((m) => m.includes('price')) && e.details.missing.includes('listing.itemSelector'));
});

test('import validation: limit <= 100, same-origin URL, category name required, must be connected', async () => {
  const { h } = await setup({ selectors: () => CONFIGURED });
  await rejects(() => h.supplierImport({ body: { categoryName: 'M', limit: 101 } }), 400, 'VALIDATION_ERROR');
  await rejects(() => h.supplierImport({ body: { categoryName: 'M', limit: 0 } }), 400);
  await rejects(() => h.supplierImport({ body: { categoryName: 'M', categoryUrl: 'https://evil.example/x' } }), 400);
  await rejects(() => h.supplierImport({ body: { categoryName: 'M', categoryUrl: 'nonsense' } }), 400);
  await rejects(() => h.supplierImport({ body: {} }), 400);
  await rejects(() => h.supplierImport({ body: { categoryName: 'M', limit: 10 } }), 409, 'NOT_CONNECTED');
});

test('connect flow: awaiting_login -> connected; login selector can veto; status exposes no session data', async () => {
  let loggedIn = false;
  const source = { isOpen: true, async launch() {}, async openBase() {}, async isLoggedIn() { return loggedIn; }, async close() {} };
  const { h } = await setup({ selectors: () => ({ ...CONFIGURED, login: { loggedInSelector: '#acct' } }), source });
  let c = (await h.supplierConnect({ body: {} })).body.connection;
  assert.deepEqual([c.state, c.loginDetection], ['awaiting_login', 'selector']);
  await rejects(() => h.supplierConnect({ body: { confirmLoggedIn: true } }), 409, 'LOGIN_NOT_DETECTED');
  loggedIn = true;
  c = (await h.supplierConnect({ body: { confirmLoggedIn: true } })).body.connection;
  assert.deepEqual([c.state, c.loginVerifiedBy], ['connected', 'selector']);
  const dump = JSON.stringify(h.supplierStatus().body);
  assert.doesNotMatch(dump, /cookie|token|password|session|storageState/i);
  await h.supplierDisconnect(); assert.equal(h.supplierStatus().body.connection.state, 'disconnected');
});

test('manual-confirmation mode when no login selector is configured', async () => {
  const source = { isOpen: true, async launch() {}, async openBase() {}, async isLoggedIn() { return null; }, async close() {} };
  const { h } = await setup({ selectors: () => CONFIGURED, source });
  await h.supplierConnect({ body: {} });
  const c = (await h.supplierConnect({ body: { confirmLoggedIn: true } })).body.connection;
  assert.deepEqual([c.state, c.loginVerifiedBy, c.loginDetection], ['connected', 'user-confirmed', 'manual']);
});

test('connect without SUPPLIER_BASE_URL fails clearly', async () => {
  const { db, productRepo, importRepo } = await makeDb();
  const config = { ...testConfig(), supplier: { ...testConfig().supplier, baseUrl: null, origin: null } };
  const connector = createConnectorManager({ config, getSelectors: () => null, productRepo, createSource: () => { throw new Error('should not launch'); } });
  await rejects(() => connector.connect({}), 503, 'SUPPLIER_NOT_CONFIGURED');
});

test('with the shipped selectors, import is only blocked by "not connected" (selectors are complete)', async () => {
  const { h } = await setup();
  await rejects(() => h.supplierImport({ body: { categoryName: 'Mouse', limit: 10 } }), 409, 'NOT_CONNECTED');
});

test('GET /api/products/stats', async () => {
  const { h, productRepo } = await setup();
  for (let i = 1; i <= 4; i += 1) productRepo.upsert(sampleProduct(i, { supplierStock: i === 4 ? 0 : 5, availability: i === 4 ? 'out_of_stock' : 'in_stock' }));
  const r = h.productStats().body;
  assert.deepEqual([r.total, r.inStock, r.outOfStock, r.addedToday], [4, 3, 1, 4]);
});
