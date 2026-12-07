import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeDb, testConfig } from './helpers.js';
import { createShopeeLibrary } from '../src/export/shopeeTemplate.js';
import { createShopeeExporter, suggestShopeeCategory } from '../src/export/shopeeExport.js';
import { createTemplateLibrary } from '../src/export/tiktokTemplate.js';
import { createTikTokExporter } from '../src/export/tiktokExport.js';
import { createSettingsRepo } from '../src/db/settingsRepo.js';
import { createHandlers } from '../src/handlers.js';
import { openWorkbook, readSheet } from '../src/export/xlsx.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../templates');
const have = fs.existsSync(dir) && fs.readdirSync(dir).some((f) => /^Shopee_mass_upload_.+_template\.xlsx$/.test(f));
const skip = have ? false : 'no Shopee template in server/templates';

const CH = { 8001: 'Tidak Aktif', 8002: 'Tidak Aktif', 8003: 'Aktif', 8005: 'Aktif', 8007: 'Tidak Aktif', 8008: 'Tidak Aktif' };

async function setup() {
  const { db, productRepo, importRepo } = await makeDb();
  const base = { brand: 'Taff', category: 'Elektronik', availability: 'in_stock', images: ['https://img.example/a.jpg', 'https://img.example/b.jpg'], specifications: { Daya: '100W' } };
  const mic = productRepo.upsert({ ...base, supplierSku: '7CSK25BK', name: 'TaffSTUDIO Mic Wireless 2.4G Lavalier Microphone Headset', supplierPrice: 96800, description: 'Mic wireless untuk merekam suara.', weight: 120 }).product;
  const mixer = productRepo.upsert({ ...base, supplierSku: '7CHK1PWH', name: 'Trieste Mixer Elektrik Pengaduk Minuman Otomatis 100W', supplierPrice: 244200, description: 'Mixer pengaduk minuman otomatis.', weight: 450, dimensions: '20 x 10 x 8 cm' }).product;
  const settingsRepo = createSettingsRepo(db, testConfig());
  const shopee = createShopeeExporter({ library: createShopeeLibrary(dir), productRepo });
  const tiktok = createTikTokExporter({ library: createTemplateLibrary(dir), productRepo, config: testConfig() });
  const h = createHandlers({ config: testConfig(), db, productRepo, importRepo, connector: {}, importer: {}, getSelectors: () => null, tiktok, shopee, settingsRepo });
  return { db, productRepo, settingsRepo, shopee, tiktok, h, mic, mixer };
}

test('settings: defaults, validated partial updates, per-marketplace pricing', async () => {
  const { settingsRepo, h } = await setup();
  const s = settingsRepo.get();
  assert.equal(s.pricing.tiktok.markupPct, s.pricing.shopee.markupPct);
  assert.deepEqual(s.shopee.channels, {}); // never pre-chosen: only the owner knows which couriers the shop offers

  const r = h.updateSettings({ body: { pricing: { shopee: { markupPct: 28, marketplaceFeePct: 11.5 }, tiktok: { marketplaceFeePct: 9 } }, shopee: { channels: { 8003: 'Aktif', 8001: null } } } }).body.settings;
  assert.deepEqual([r.pricing.shopee.markupPct, r.pricing.shopee.marketplaceFeePct, r.pricing.tiktok.marketplaceFeePct, r.pricing.tiktok.markupPct], [28, 11.5, 9, s.pricing.tiktok.markupPct]);
  assert.deepEqual(r.shopee.channels, { 8003: 'Aktif', 8001: null });
  assert.deepEqual(settingsRepo.pricingFor('shopee'), { packingFee: s.pricing.packingFee, markupPct: 28, marketplaceFeePct: 11.5 });
  // merging keeps earlier choices
  assert.deepEqual(h.updateSettings({ body: { shopee: { channels: { 8005: 'Tidak Aktif' } } } }).body.settings.shopee.channels, { 8003: 'Aktif', 8001: null, 8005: 'Tidak Aktif' });

  for (const bad of [{ pricing: { shopee: { markupPct: 90 } } }, { pricing: { tiktok: { marketplaceFeePct: -1 } } }, { tiktok: { shippingInsurance: 'Mungkin' } }, { shopee: { weightUnit: 'ons' } }, { shopee: { channels: { abc: 'Aktif' } } }, { shopee: { channels: { 8003: 'Ya' } } }, { tiktok: { quantity: 1.5 } }]) {
    assert.throws(() => h.updateSettings({ body: bad }), { code: 'VALIDATION_ERROR' }, JSON.stringify(bad));
  }
  assert.equal(h.getSettings().body.meta.shopeeChannels.length, have ? 6 : 0);
});

test('suggestShopeeCategory maps names to codes and ignores codes missing from the template', () => {
  const cats = new Map([['101998', 'a'], ['100580', 'b'], ['100195', 'c'], ['100578', 'd']]);
  assert.equal(suggestShopeeCategory('Logitech Mouse Wireless', cats), '101998');
  assert.equal(suggestShopeeCategory('TaffSTUDIO Mic Wireless Headset', cats), '100580'); // mic wins over headset
  assert.equal(suggestShopeeCategory('Trieste Mixer Elektrik', cats), '100195');
  assert.equal(suggestShopeeCategory('Meja belajar', cats), null);
  assert.equal(suggestShopeeCategory('Webcam HD', cats), null); // 101988 is not in this list
});

test('the Shopee template is read from the file: columns, couriers and 1700+ categories', { skip }, async () => {
  const { shopee } = await setup();
  const c = shopee.categories();
  assert.equal(c.channels.length, 6);
  assert.ok(c.categories.length > 1500);
  assert.equal(c.categories.find((x) => x.code === '100195').path, 'Elektronik/Perangkat Dapur/Mixer');
  assert.match(c.template, /^Shopee_mass_upload_.*_template\.xlsx$/);
});

test('an export is refused until the owner has chosen the shipping channels', { skip }, async () => {
  const { h, mic } = await setup();
  assert.throws(() => h.exportShopee({ body: { items: [{ productId: mic.id, category: '100580' }] } }), (e) => e.code === 'EXPORT_INVALID' && e.details.problems.filter((p) => p.field.startsWith('channel_id.')).length === 6);
  h.updateSettings({ body: { shopee: { channels: Object.fromEntries(Object.keys(CH).map((k) => [k, 'Tidak Aktif'])) } } });
  assert.throws(() => h.exportShopee({ body: { items: [{ productId: mic.id, category: '100580' }] } }), (e) => e.details.problems.some((p) => p.field === 'channels'));
});

test('build fills the real Shopee template from row 7 and leaves everything else untouched', { skip }, async () => {
  const { h, mic, mixer, shopee } = await setup();
  h.updateSettings({ body: { shopee: { channels: CH } } });
  const out = h.exportShopee({ body: { items: [{ productId: mic.id, category: '100580' }, { productId: mixer.id, category: '' }] } });
  assert.equal(out.summary.products, 2);
  assert.match(out.file.name, /^jaknot-shopee_\d{8}\.xlsx$/);

  const wb = openWorkbook(out.file.buffer);
  const t = readSheet(wb, 'Template');
  const tpl = shopee.categories(); assert.ok(tpl);
  const key = (k) => [...t.get(1)].find(([, v]) => v.startsWith(`${k}|`))[0];
  const r7 = t.get(7); const r8 = t.get(8);
  assert.equal(r7.get(key('ps_category')), '100580');
  assert.equal(r7.get(key('ps_product_name')), mic.name);
  assert.match(r7.get(key('ps_product_description')), /Mic wireless untuk merekam suara\.\n\nSpesifikasi:\nDaya: 100W/);
  assert.equal(r7.get(key('ps_sku_parent_short')), '7CSK25BK');
  assert.equal(r7.get(key('ps_price')), '139000');
  assert.equal(r7.get(key('ps_stock')), '5');
  assert.equal(r7.get(key('ps_weight')), '120'); // grams, as the template's own guide says
  assert.equal(r7.get(key('ps_item_cover_image')), 'https://img.example/a.jpg');
  assert.equal(r7.get(key('ps_item_image_1')), 'https://img.example/b.jpg');
  assert.equal(r7.get(key('channel_id.8003')), 'Aktif');
  assert.equal(r7.get(key('channel_id.8001')), 'Tidak Aktif');
  assert.equal(r8.get(key('ps_category')), undefined); // blank: Shopee suggests one itself
  assert.equal(r8.get(key('ps_length')), '20');
  assert.equal(Number(r8.get(key('ps_price'))) % 500, 0);

  const orig = openWorkbook(fs.readFileSync(path.join(dir, fs.readdirSync(dir).find((f) => /^Shopee_mass_upload/.test(f)))));
  for (const [name, buf] of orig.entries) {
    if (name === orig.sheetPath('Template') || name === 'xl/sharedStrings.xml') continue;
    assert.ok(wb.entries.get(name).equals(buf), `${name} changed`);
  }
  const o = readSheet(orig, 'Template');
  for (const r of [1, 2, 3, 4, 5, 6]) assert.deepEqual([...t.get(r)], [...o.get(r)], `row ${r} changed`);
});

test('weight unit follows the setting; Shopee price uses the Shopee fee, not the TikTok one', { skip }, async () => {
  const { h, mic } = await setup();
  h.updateSettings({ body: { shopee: { channels: CH, weightUnit: 'kg' }, pricing: { shopee: { marketplaceFeePct: 12 }, tiktok: { marketplaceFeePct: 6.5 } } } });
  const read = (buf) => { const wb = openWorkbook(buf); const t = readSheet(wb, 'Template'); const k = (n) => [...t.get(1)].find(([, v]) => v.startsWith(`${n}|`))[0]; return t.get(7).get(k('ps_weight')) + '|' + t.get(7).get(k('ps_price')); };
  const [kg, price] = read(h.exportShopee({ body: { items: [{ productId: mic.id, category: '' }] } }).file.buffer).split('|');
  assert.equal(kg, '0.12');
  assert.ok(Number(price) > 139000); // higher fee -> higher price than the 6.5% TikTok one
});

test('Shopee problems are reported together; nothing is guessed', { skip }, async () => {
  const { h, productRepo, mic } = await setup();
  h.updateSettings({ body: { shopee: { channels: CH } } });
  const tiny = productRepo.upsert({ supplierSku: 'T-1', name: 'Kabel', supplierPrice: 5000, availability: 'in_stock', description: 'Pendek', images: [], weight: null }).product;
  const run = (items) => { try { h.exportShopee({ body: { items } }); return null; } catch (e) { return e; } };
  let e = run([{ productId: tiny.id, category: '999999' }, { productId: 9999, category: '' }]);
  const f = e.details.problems.map((p) => p.field);
  for (const x of ['category', 'ps_product_description', 'ps_item_cover_image', 'ps_weight', 'productId']) assert.ok(f.includes(x), `missing ${x}`);
  assert.equal(run([{ productId: mic.id, category: '' }, { productId: mic.id, category: '' }]).details.problems[0].message, 'listed twice');
  assert.equal(run([]).code, 'VALIDATION_ERROR');
});

test('exports and "live" are tracked per marketplace', { skip }, async () => {
  const { h, productRepo, mic } = await setup();
  h.updateSettings({ body: { shopee: { channels: CH } } });
  const st = () => { const p = productRepo.getById(mic.id); return [p.tiktok.status, p.shopee.status]; };
  assert.deepEqual(st(), ['not_exported', 'not_exported']);

  h.exportShopee({ body: { items: [{ productId: mic.id, category: '100580' }] } });
  assert.deepEqual(st(), ['not_exported', 'exported']);
  const p = productRepo.getById(mic.id);
  assert.equal(p.shopee.lastExport.sellingPrice, 139000);
  assert.equal(p.shopee.lastExport.category, '100580 Audio/Mikrofon & Aksesoris');

  h.exportTikTok({ body: { items: [{ productId: mic.id, category: 'Audio & Video/Mikrofon' }], settings: { properties: { 'product_property/100107': 'Garansi Produsen', 'product_property/102254': 'Tidak' } } } });
  assert.deepEqual(st(), ['exported', 'exported']);

  assert.equal(h.setLive({ params: { id: String(mic.id) }, body: { marketplace: 'shopee', live: true } }).body.status, 'live');
  assert.deepEqual(st(), ['exported', 'live']); // TikTok untouched
  // the old TikTok-only route still works, and `this` is not needed (Express calls handlers unbound)
  const { setTikTokLive } = h;
  assert.equal(setTikTokLive({ params: { id: String(mic.id) }, body: { live: true } }).body.status, 'live');
  assert.deepEqual(st(), ['live', 'live']);
  assert.throws(() => h.setLive({ params: { id: String(mic.id) }, body: { marketplace: 'lazada', live: true } }), { code: 'VALIDATION_ERROR' });
  assert.deepEqual(productRepo.exportHistory(mic.id).map((x) => x.marketplace).sort(), ['shopee', 'tiktok']);
});
