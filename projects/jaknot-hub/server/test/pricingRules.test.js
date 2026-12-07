import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeDb, testConfig } from './helpers.js';
import { createRulesRepo } from '../src/db/rulesRepo.js';
import { createSettingsRepo } from '../src/db/settingsRepo.js';
import { createTemplateLibrary } from '../src/export/tiktokTemplate.js';
import { createTikTokExporter } from '../src/export/tiktokExport.js';
import { createShopeeLibrary } from '../src/export/shopeeTemplate.js';
import { createShopeeExporter } from '../src/export/shopeeExport.js';
import { createHandlers } from '../src/handlers.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../templates');
const have = fs.existsSync(dir) && fs.readdirSync(dir).some((f) => /^Shopee_mass_upload_.+_template\.xlsx$/.test(f)) && fs.readdirSync(dir).some((f) => /^Bothplatforms_.+_template\.xlsx$/.test(f));
const skip = have ? false : 'templates missing in server/templates';
const CH = { 8001: 'Tidak Aktif', 8002: 'Tidak Aktif', 8003: 'Aktif', 8005: 'Aktif', 8007: 'Tidak Aktif', 8008: 'Tidak Aktif' };

async function setup() {
  const { db, productRepo, importRepo } = await makeDb();
  const base = { category: 'Elektronik', availability: 'in_stock', images: ['https://img.example/a.jpg'], specifications: { Daya: '100W' } };
  const baseus = productRepo.upsert({ ...base, brand: 'Baseus', supplierSku: 'B-1', name: 'Baseus 7-in-1 USB-C Hub 4K HDMI Adapter', supplierPrice: 289000, description: 'Hub USB-C 7 port untuk laptop.', weight: 95 }).product;
  const mic = productRepo.upsert({ ...base, brand: 'Taff', supplierSku: 'M-1', name: 'TaffSTUDIO Mic Wireless 2.4G Lavalier Microphone', supplierPrice: 96800, description: 'Mic wireless untuk merekam suara.', weight: 120 }).product;
  const rulesRepo = createRulesRepo(db);
  const settingsRepo = createSettingsRepo(db, testConfig());
  const tiktok = createTikTokExporter({ library: createTemplateLibrary(dir), productRepo, config: testConfig() });
  const shopee = createShopeeExporter({ library: createShopeeLibrary(dir), productRepo });
  const h = createHandlers({ config: testConfig(), db, productRepo, importRepo, connector: { status: () => ({ state: 'disconnected' }) }, importer: {}, getSelectors: () => null, tiktok, shopee, settingsRepo, rulesRepo, ai: { health: async () => ({ ok: true }) } });
  return { db, productRepo, rulesRepo, settingsRepo, h, baseus, mic };
}
const rule = (over = {}) => ({ name: 'Baseus', marketplace: 'all', match: { brand: 'Baseus' }, markupPct: 26, ...over });

test('rules are created, updated, reordered and deleted; the list keeps priority order', async () => {
  const { h, rulesRepo } = await setup();
  assert.deepEqual(h.listPricingRules().body.rules, []);
  const a = h.createPricingRule({ body: rule({ name: 'A' }) }).body.rule;
  const b = h.createPricingRule({ body: rule({ name: 'B', match: { keyword: 'mic' }, marketplaceFeePct: 9 }) }).body.rule;
  const c = h.createPricingRule({ body: rule({ name: 'C', match: { minCost: 0, maxCost: 50000 }, marketplace: 'shopee' }) }).body.rule;
  assert.deepEqual([a.position, b.position, c.position], [1, 2, 3]);
  assert.deepEqual(c.match, { brand: null, keyword: null, minCost: 0, maxCost: 50000 });
  assert.equal(b.marketplaceFeePct, 9);
  assert.equal(a.enabled, true);

  assert.deepEqual(h.movePricingRule({ params: { id: String(c.id) }, body: { direction: 'up' } }).body.rules.map((r) => r.name), ['A', 'C', 'B']);
  assert.deepEqual(h.movePricingRule({ params: { id: String(a.id) }, body: { direction: 'up' } }).body.rules.map((r) => r.name), ['A', 'C', 'B']); // already first: nothing changes
  assert.deepEqual(h.movePricingRule({ params: { id: String(a.id) }, body: { direction: 'down' } }).body.rules.map((r) => r.name), ['C', 'A', 'B']);

  const u = h.updatePricingRule({ params: { id: String(b.id) }, body: rule({ name: 'B2', match: { keyword: 'hub' }, markupPct: 27.5, enabled: false }) }).body.rule;
  assert.deepEqual([u.name, u.match.keyword, u.markupPct, u.enabled, u.marketplaceFeePct], ['B2', 'hub', 27.5, false, null]);
  assert.equal(rulesRepo.get(b.id).position, 3); // editing does not change the priority

  assert.equal(h.deletePricingRule({ params: { id: String(a.id) } }).body.deleted, true);
  assert.deepEqual(rulesRepo.list().map((r) => r.name), ['C', 'B2']);
});

test('rule input is validated and nothing is saved when it is wrong', async () => {
  const { h, rulesRepo } = await setup();
  const bad = (body, field) => assert.throws(() => h.createPricingRule({ body }), (e) => e.code === 'VALIDATION_ERROR' && e.details.some((d) => d.field === field), JSON.stringify(body));
  bad(rule({ name: '' }), 'name');
  bad(rule({ markupPct: 90 }), 'markupPct');
  bad(rule({ markupPct: undefined }), 'markupPct');
  bad(rule({ marketplace: 'lazada' }), 'marketplace');
  bad(rule({ match: {} }), 'match'); // a rule without a condition would silently replace the Settings
  bad(rule({ match: { minCost: 500, maxCost: 100 } }), 'match.maxCost');
  bad(rule({ match: { minCost: -5 } }), 'match.minCost');
  bad(rule({ marketplaceFeePct: 80 }), 'marketplaceFeePct');
  assert.equal(rulesRepo.list().length, 0);
  assert.throws(() => h.updatePricingRule({ params: { id: '99' }, body: rule() }), { code: 'NOT_FOUND' });
  assert.throws(() => h.deletePricingRule({ params: { id: '99' } }), { code: 'NOT_FOUND' });
  assert.throws(() => h.movePricingRule({ params: { id: '99' }, body: { direction: 'up' } }), { code: 'NOT_FOUND' });
  assert.throws(() => h.movePricingRule({ params: { id: '1' }, body: {} }), { code: 'VALIDATION_ERROR' });
});

test('the catalog price list honours the rules (Shopee target price)', async () => {
  const { h, baseus, mic } = await setup();
  const price = (id) => h.getProduct({ params: { id: String(id) } }).body.pricing.sellingPrice;
  const before = price(baseus.id);
  h.createPricingRule({ body: rule({ markupPct: 25 }) });
  assert.ok(price(baseus.id) < before); // lower markup -> lower price
  assert.equal(price(mic.id), h.getProduct({ params: { id: String(mic.id) } }).body.pricing.sellingPrice);
});

test('exports use the matching rule per product and the defaults for everything else', { skip }, async () => {
  const { h, baseus, mic, productRepo } = await setup();
  const props = { 'product_property/100107': 'Garansi Produsen', 'product_property/102254': 'Tidak' };
  h.updateSettings({ body: { shopee: { channels: CH } } });
  h.createPricingRule({ body: rule({ name: 'Baseus only on Shopee', marketplace: 'shopee', markupPct: 25 }) });

  h.exportShopee({ body: { items: [{ productId: baseus.id, category: '' }, { productId: mic.id, category: '' }] } });
  h.exportTikTok({ body: { items: [{ productId: baseus.id, category: 'Aksesori Komputer/USB Hub & Card Reader' }], settings: { properties: props } } });
  const shopeePrice = (id) => productRepo.getById(id).shopee.lastExport.sellingPrice;
  const tiktokPrice = productRepo.getById(baseus.id).tiktok.lastExport.sellingPrice;
  assert.ok(shopeePrice(baseus.id) < tiktokPrice, 'rule lowers Shopee only'); // same product, same fee, markup 25 vs 30
  assert.equal(shopeePrice(mic.id), 139000); // no rule matches: Settings defaults, as before
});

test('the integrations overview reports each part and never claims an API connection', { skip }, async () => {
  const { h } = await setup();
  const { body } = await h.getIntegrations();
  assert.equal(body.database.ok, true);
  assert.equal(body.database.products, 2);
  assert.ok(body.tiktok.templates.length >= 1 && body.tiktok.categoryCount > 300);
  assert.ok(body.shopee.categoryCount > 1500);
  assert.deepEqual([body.shopee.channelsTotal, body.shopee.channelsChosen], [6, 0]);
  assert.deepEqual(body.marketplaceApi, { tiktok: 'not_connected', shopee: 'not_connected' });
  assert.deepEqual(body.ai, { ok: true });
  h.updateSettings({ body: { shopee: { channels: CH } } });
  assert.equal((await h.getIntegrations()).body.shopee.channelsChosen, 6);
  assert.equal(body.supplier.connection.state, 'disconnected');
});
