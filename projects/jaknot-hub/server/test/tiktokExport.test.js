import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeDb, testConfig } from './helpers.js';
import { createTemplateLibrary } from '../src/export/tiktokTemplate.js';
import { createTikTokExporter, suggestCategory, parseDimensions, buildDescription } from '../src/export/tiktokExport.js';
import { createHandlers } from '../src/handlers.js';
import { openWorkbook, readSheet } from '../src/export/xlsx.js';
import { readZip } from '../src/export/zip.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../templates');
const haveTemplates = fs.existsSync(dir) && fs.readdirSync(dir).some((f) => /^Bothplatforms_.+_template\.xlsx$/.test(f));
const skip = haveTemplates ? false : 'no TikTok Shop templates in server/templates';

const MIXER = 'Peralatan Dapur/Mixer';
const MIC = 'Audio & Video/Mikrofon';
const MOUSE = 'Aksesori Komputer/Keyboard & Mouse/Mouse';

async function setup() {
  const { db, productRepo, importRepo } = await makeDb();
  const base = { brand: 'Taff', category: 'Elektronik', supplierStock: null, availability: 'in_stock', images: ['https://img.example/a.jpg', 'https://img.example/b.jpg'], specifications: { Daya: '100W' }, supplierUrl: 'https://s.example/p' };
  const mixer = productRepo.upsert({ ...base, supplierSku: '7CHK1PWH', name: 'Trieste Mixer Elektrik Pengaduk Minuman Otomatis 100W', supplierPrice: 244200, description: 'Mixer pengaduk minuman.', weight: 450, dimensions: '20 x 10 x 8 cm' }).product;
  const mic = productRepo.upsert({ ...base, supplierSku: '7CSK25BK', name: 'TaffSTUDIO Mic Wireless 2.4G Lavalier Microphone Headset', supplierPrice: 96800, description: 'Mic wireless.', weight: 120 }).product;
  const mouse = productRepo.upsert({ ...base, supplierSku: 'MOUSE-1', name: 'Logitech M331 Silent Plus Wireless Mouse Black', supplierPrice: 215000, description: 'Mouse.', weight: 100 }).product;
  const library = createTemplateLibrary(dir);
  const exporter = createTikTokExporter({ library, productRepo, config: testConfig() });
  return { db, productRepo, importRepo, library, exporter, mixer, mic, mouse };
}
const settings = (extra = {}) => ({ quantity: 5, shippingInsurance: 'Opsional', pricing: { packingFee: 3000, markupPct: 30, marketplaceFeePct: 6.5 }, properties: { 'product_property/100107': 'Garansi Produsen', 'product_property/102254': 'Tidak' }, ...extra });

test('suggestCategory maps product names to template categories and skips unknown ones', () => {
  const paths = new Set([MIXER, MIC, MOUSE, 'Peralatan Dapur/Kompor Gas & Listrik', 'Audio & Video/Earphone & Headphone']);
  assert.equal(suggestCategory('TaffSTUDIO Mic Wireless 2.4G Lavalier Microphone Headset', paths), MIC); // mic wins over "headset"
  assert.equal(suggestCategory('TaffHOME Kompor Listrik 2 Tungku Portable Coil Hot Plate', paths), 'Peralatan Dapur/Kompor Gas & Listrik');
  assert.equal(suggestCategory('Trieste Mixer Elektrik Pengaduk Minuman', paths), MIXER);
  assert.equal(suggestCategory('Meja belajar anak', paths), null);
  assert.equal(suggestCategory('Logitech Mouse', new Set([MIXER])), null); // category not in the loaded templates
});

test('parseDimensions reads cm and mm, and refuses anything unclear', () => {
  assert.deepEqual(parseDimensions('20 x 10 x 8 cm'), { length: 20, width: 10, height: 8 });
  assert.deepEqual(parseDimensions('120×80×30 mm'), { length: 12, width: 8, height: 3 });
  assert.deepEqual(parseDimensions('12,5 x 4 x 3'), { length: 12.5, width: 4, height: 3 });
  assert.equal(parseDimensions('besar'), null);
  assert.equal(parseDimensions(null), null);
});

test('description combines text and specifications and is empty when there is neither', () => {
  assert.equal(buildDescription({ description: 'Halo', specifications: { Daya: '100W' } }), 'Halo\n\nSpesifikasi:\nDaya: 100W');
  assert.equal(buildDescription({ description: null, specifications: {} }), '');
});

test('the shipped templates load: categories, mandatory properties and dropdown options come from the file', { skip }, async () => {
  const { exporter, library } = await setup();
  const names = library.templates().map((t) => t.name);
  assert.ok(names.includes('Household Appliances') && names.includes('Phones & Electronics') && names.includes('Computers & Office Equipment'));
  const cats = exporter.categories();
  assert.ok(cats.categories.some((c) => c.path === MIXER && c.template === 'Household Appliances'));
  const req = exporter.requirements(MIXER);
  const labels = req.mandatory.map((m) => m.label);
  assert.ok(labels.includes('Jenis Garansi') && labels.includes('Imported goods'));
  assert.ok(req.mandatory.find((m) => m.label === 'Jenis Garansi').options.length > 1);
  assert.deepEqual(req.shippingInsurance.sort(), ['Opsional', 'Wajib']);
  assert.throws(() => exporter.requirements('Tidak/Ada'), { code: 'UNKNOWN_CATEGORY' });
});

test('build fills the real template from row 7 and leaves everything else untouched', { skip }, async () => {
  const { exporter, library, mixer, mic } = await setup();
  const out = exporter.build({ items: [{ productId: mixer.id, category: MIXER }, { productId: mic.id, category: MIC }], settings: settings() });
  assert.equal(out.summary.files, 2); // mixer = Household Appliances, mic = Phones & Electronics
  const zip = readZip(out.file.buffer);
  assert.equal(zip.size, 2);
  const [appl] = [...zip].filter(([n]) => n.includes('Household'));
  const wb = openWorkbook(appl[1]);
  const t = readSheet(wb, 'Template');
  const tpl = library.templates().find((x) => x.name === 'Household Appliances');
  const c = tpl.colByKey;
  const row = t.get(7);
  assert.equal(row.get(c.category), MIXER);
  assert.equal(row.get(c.product_name), mixer.name);
  assert.equal(row.get(c.seller_sku), '7CHK1PWH');
  assert.equal(row.get(c.parcel_weight), '450');
  assert.equal(row.get(c.parcel_length), '20');
  assert.equal(row.get(c.quantity), '5');
  assert.equal(row.get(c.shipping_insurance), 'Opsional');
  assert.equal(row.get(c.main_image), 'https://img.example/a.jpg');
  assert.equal(row.get(c.image_2), 'https://img.example/b.jpg');
  assert.equal(row.get(c['product_property/100107']), 'Garansi Produsen');
  assert.match(row.get(c.product_description), /Spesifikasi:\nDaya: 100W/);
  // price = shared engine, rounded up to the listing step
  const price = Number(row.get(c.price));
  assert.ok(price > mixer.supplierPrice && price % 500 === 0);
  // headers, example row and hidden sheets are exactly as TikTok shipped them
  const orig = openWorkbook(tpl.buffer);
  for (const [name, buf] of orig.entries) {
    if (name === orig.sheetPath('Template') || name === 'xl/sharedStrings.xml') continue;
    assert.ok(wb.entries.get(name).equals(buf), `${name} changed`);
  }
  const o = readSheet(orig, 'Template');
  for (const r of [1, 2, 3, 4, 5, 6]) assert.deepEqual([...t.get(r)], [...o.get(r)], `row ${r} changed`);
});

test('a single-template export is a plain .xlsx', { skip }, async () => {
  const { exporter, mic, mouse } = await setup();
  const one = exporter.build({ items: [{ productId: mic.id, category: MIC }], settings: settings() });
  assert.match(one.file.name, /^jaknot-tiktok_Phones-&-Electronics_\d{8}\.xlsx$/);
  assert.equal(one.file.mime, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  assert.equal(readZip(one.file.buffer).has('xl/workbook.xml'), true);
  const two = exporter.build({ items: [{ productId: mic.id, category: MIC }, { productId: mouse.id, category: MOUSE }], settings: settings() });
  assert.equal(two.file.mime, 'application/zip');
});

test('problems are reported together and nothing is guessed', { skip }, async () => {
  const { exporter, productRepo, mixer, mic } = await setup();
  const short = productRepo.upsert({ supplierSku: 'S-1', name: 'Kabel pendek', supplierPrice: 10000, supplierStock: 5, images: [], weight: null }).product;
  const run = (items, s = settings()) => { try { exporter.build({ items, settings: s }); return null; } catch (e) { return e; } };

  let e = run([{ productId: mixer.id, category: MIXER }], settings({ properties: {} }));
  assert.equal(e.code, 'EXPORT_INVALID');
  assert.deepEqual(e.details.problems.map((p) => p.field).sort(), ['product_property/100107', 'product_property/102254']);

  e = run([{ productId: mixer.id, category: MIXER }], settings({ properties: { 'product_property/100107': 'Garansi Ngarang', 'product_property/102254': 'Tidak' } }));
  assert.match(e.details.problems[0].message, /must be one of/);

  e = run([{ productId: short.id, category: MIC }, { productId: mic.id, category: '' }, { productId: 9999, category: MIC }]);
  const fields = e.details.problems.map((p) => p.field);
  for (const f of ['product_name', 'product_description', 'main_image', 'parcel_weight', 'category', 'productId']) assert.ok(fields.includes(f), `missing ${f}`);

  e = run([{ productId: mic.id, category: MIC }], settings({ shippingInsurance: 'Mungkin' }));
  assert.equal(e.details.problems[0].field, 'shipping_insurance');
  e = run([{ productId: mic.id, category: MIC }], settings({ pricing: { packingFee: 3000, markupPct: 90, marketplaceFeePct: 6.5 } }));
  assert.equal(e.details.problems[0].field, 'pricing.markupPct');
  assert.equal(run([{ productId: mic.id, category: MIC }, { productId: mic.id, category: MIC }]).details.problems[0].message, 'listed twice');
  assert.equal(run([]).code, 'NOTHING_TO_EXPORT');
});

test('out-of-stock supplier products are refused; default weight fills a missing one', { skip }, async () => {
  const { exporter, productRepo, mic } = await setup();
  const gone = productRepo.upsert({ supplierSku: 'G-1', name: 'Mic Wireless Lavalier Habis Stok Total', supplierPrice: 50000, availability: 'out_of_stock', supplierStock: 0, description: 'x', images: ['https://i.example/x.jpg'], weight: 80 }).product;
  assert.throws(() => exporter.build({ items: [{ productId: gone.id, category: MIC }], settings: settings() }), (e) => e.details.problems.some((p) => p.field === 'stock'));
  const noWeight = productRepo.upsert({ supplierSku: 'W-1', name: 'Mic Wireless Lavalier Tanpa Berat Resmi', supplierPrice: 50000, availability: 'in_stock', description: 'x', images: ['https://i.example/x.jpg'] }).product;
  assert.throws(() => exporter.build({ items: [{ productId: noWeight.id, category: MIC }], settings: settings() }), (e) => e.details.problems.some((p) => p.field === 'parcel_weight'));
  assert.ok(exporter.build({ items: [{ productId: noWeight.id, category: MIC }], settings: settings({ defaultWeightGrams: 200 }) }).file.buffer.length > 1000);
  assert.ok(mic);
});

test('handlers validate the request and return a file', { skip }, async () => {
  const { db, productRepo, importRepo, exporter, mic } = await setup();
  const h = createHandlers({ config: testConfig(), db, productRepo, importRepo, connector: {}, importer: {}, getSelectors: () => null, tiktok: exporter });
  const bad = () => h.exportTikTok({ body: { items: [], settings: { quantity: -1 } } });
  assert.throws(bad, (e) => e.code === 'VALIDATION_ERROR' && e.details.some((d) => d.field === 'items'));
  const ok = h.exportTikTok({ body: { items: [{ productId: mic.id, category: MIC }], settings: { quantity: 5, shippingInsurance: 'Opsional', properties: settings().properties } } });
  assert.ok(Buffer.isBuffer(ok.file.buffer) && ok.summary.products === 1);
  assert.equal(h.exportSuggest({ body: { productIds: [mic.id] } }).body.items[0].category, MIC);
  assert.ok(h.exportCategories().body.categories.length > 300);
  const none = createHandlers({ config: testConfig(), db, productRepo, importRepo, connector: {}, importer: {}, getSelectors: () => null });
  assert.throws(() => none.exportCategories(), { code: 'EXPORT_UNAVAILABLE' });
});

test('exports are recorded per product and drive the status: not_exported -> exported -> live', { skip }, async () => {
  const { db, productRepo, importRepo, exporter, mic, mixer } = await setup();
  const h = createHandlers({ config: testConfig(), db, productRepo, importRepo, connector: {}, importer: {}, getSelectors: () => null, tiktok: exporter });
  const statusOf = (id) => productRepo.getById(id).tiktok;
  assert.deepEqual(statusOf(mic.id), { status: 'not_exported', liveAt: null, exportCount: 0, lastExport: null });

  const out = h.exportTikTok({ body: { items: [{ productId: mic.id, category: MIC }], settings: { quantity: 5, shippingInsurance: 'Opsional', properties: settings().properties } } });
  assert.equal(out.summary.products, 1);
  const t = statusOf(mic.id);
  assert.equal(t.status, 'exported');
  assert.equal(t.exportCount, 1);
  assert.equal(t.lastExport.category, MIC);
  assert.equal(t.lastExport.supplierPrice, 96800);
  assert.equal(t.lastExport.sellingPrice, 139000);
  assert.match(t.lastExport.fileName, /\.xlsx$/);
  assert.equal(statusOf(mixer.id).status, 'not_exported'); // untouched products stay untouched

  // a failed export records nothing
  assert.throws(() => h.exportTikTok({ body: { items: [{ productId: mixer.id, category: MIXER }], settings: { quantity: 5, shippingInsurance: 'Opsional', properties: {} } } }), { code: 'EXPORT_INVALID' });
  assert.equal(statusOf(mixer.id).exportCount, 0);

  // exporting again keeps the history; the list endpoint carries the status too
  h.exportTikTok({ body: { items: [{ productId: mic.id, category: MIC }], settings: { quantity: 9, shippingInsurance: 'Opsional', properties: settings().properties } } });
  assert.equal(statusOf(mic.id).exportCount, 2);
  assert.equal(productRepo.exportHistory(mic.id).length, 2);
  const listed = productRepo.list({ search: 'Mic' }).items.find((p) => p.id === mic.id);
  assert.equal(listed.tiktok.status, 'exported');

  // owner confirms it is live, then undoes it
  assert.equal(h.setTikTokLive({ params: { id: String(mic.id) }, body: { live: true } }).body.status, 'live');
  assert.equal(statusOf(mic.id).status, 'live');
  assert.equal(h.setTikTokLive({ params: { id: String(mic.id) }, body: { live: false } }).body.status, 'exported');
  assert.throws(() => h.setTikTokLive({ params: { id: String(mic.id) }, body: {} }), { code: 'VALIDATION_ERROR' });
  assert.throws(() => h.setTikTokLive({ params: { id: '9999' }, body: { live: true } }), { code: 'NOT_FOUND' });
  assert.equal(h.getProduct({ params: { id: String(mic.id) } }).body.exports.length, 2);
});

test('photo choices: hidden photos stay out of the file, the chosen main photo goes first, re-import keeps the choices', { skip }, async () => {
  const { db, productRepo, importRepo, exporter } = await setup();
  const h = createHandlers({ config: testConfig(), db, productRepo, importRepo, connector: {}, importer: {}, getSelectors: () => null, tiktok: exporter });
  const imgs = ['https://i.example/1.jpg', 'https://i.example/2.jpg', 'https://i.example/3.jpg', 'https://i.example/4.jpg'];
  const raw = { supplierSku: 'IMG-1', name: 'TaffSTUDIO Mic Wireless Dengan Banyak Foto Produk', supplierPrice: 96800, description: 'Mic', weight: 120, availability: 'in_stock', images: imgs };
  const p = productRepo.upsert(raw).product;
  const put = (body) => h.setProductImages({ params: { id: String(p.id) }, body }).body;

  assert.deepEqual(productRepo.getById(p.id).images, imgs);
  const r = put({ hidden: [imgs[0], imgs[2]], main: imgs[3] });
  assert.deepEqual(r.images, [imgs[3], imgs[1]]);
  assert.deepEqual(r.allImages, imgs); // the supplier gallery itself is untouched

  const exportRow = () => {
    const out = exporter.build({ items: [{ productId: p.id, category: MIC }], settings: settings() });
    const wb = openWorkbook(out.file.buffer);
    const tpl = [...exporter.categories().templates].length && readSheet(wb, 'Template').get(7);
    return tpl;
  };
  const row = exportRow();
  const urls = [...row.values()].filter((v) => v.startsWith('https://i.example/'));
  assert.deepEqual(urls, [imgs[3], imgs[1]]);

  // the supplier changes its gallery on a later import: choices that still apply are kept
  productRepo.upsert({ ...raw, images: [...imgs, 'https://i.example/5.jpg'] });
  assert.deepEqual(productRepo.getById(p.id).images, [imgs[3], imgs[1], 'https://i.example/5.jpg']);

  assert.throws(() => put({ hidden: [...imgs, 'https://i.example/5.jpg'] }), (e) => e.code === 'VALIDATION_ERROR'); // hiding everything is refused
  assert.throws(() => put({ hidden: ['https://other.example/x.jpg'] }), (e) => e.code === 'VALIDATION_ERROR');
  assert.throws(() => put({ hidden: [imgs[0]], main: imgs[0] }), (e) => e.code === 'VALIDATION_ERROR');
  assert.throws(() => h.setProductImages({ params: { id: '9999' }, body: { hidden: [] } }), { code: 'NOT_FOUND' });
  assert.deepEqual(put({ hidden: [], main: null }).images.slice(0, 4), imgs); // reset
});
