import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDb } from './helpers.js';
import { createImportManager } from '../src/supplier/importJob.js';
import { BlockedError, ConflictError } from '../src/lib/errors.js';

/** In-memory stand-in for the browser source: this tests the import LOGIC, not any real website. */
class FakeSource {
  constructor(pages, { blockAfterPage, gate } = {}) { this.pages = pages; this.i = 0; this.blockAfterPage = blockAfterPage; this.gate = gate; this.opened = []; }
  async openUrl(u) { this.opened.push(u); }
  async readListing() { if (this.gate) await this.gate; return this.pages[this.i] || []; }
  async goNext() { if (this.blockAfterPage === this.i + 1) throw new BlockedError('HTTP_429', 'rate limited'); this.i += 1; return this.i < this.pages.length; }
  async readDetail(url) { return { description: `desc ${url}`, weight: '100 g' }; }
}
const item = (n, extra = {}) => ({ name: `Item ${n}`, price: `Rp ${(10 + n) * 1000}`, url: `https://s.example/p/${n}`, sku: `S${n}`, stock: 'Stok: 4', ...extra });
const pagesOf = (nPages, perPage, start = 1) => Array.from({ length: nPages }, (_, p) => Array.from({ length: perPage }, (_, k) => item(start + p * perPage + k)));

async function setup(source, opts = {}) {
  const { productRepo, importRepo, db } = await makeDb();
  const importer = createImportManager({ productRepo, importRepo, getSource: () => source, getSelectors: () => ({ listing: {}, detail: { enabled: !!opts.detail } }), limitMax: 100, maxPages: 20 });
  return { importer, productRepo, importRepo, db };
}

test('stops at the 100-product limit across pages', async () => {
  const { importer, productRepo } = await setup(new FakeSource(pagesOf(3, 50)));
  importer.start({ categoryName: 'Electronics', limit: 100 }); await importer.whenIdle();
  const s = importer.status();
  assert.equal(s.status, 'completed'); assert.equal(s.stopReason, 'LIMIT_REACHED'); assert.equal(s.created, 100);
  assert.equal(productRepo.count(), 100); assert.equal(productRepo.getBySku('S101'), null);
});

test('the limit can never exceed 100 even if asked', async () => {
  const { importer, productRepo } = await setup(new FakeSource(pagesOf(4, 50)));
  importer.start({ categoryName: 'E', limit: 5000 }); await importer.whenIdle();
  assert.equal(productRepo.count(), 100);
});

test('duplicates: same SKU twice in a run is skipped; re-running creates no new rows', async () => {
  const pages = [[item(1), item(2), item(1)], [item(2), item(3)]];
  const src = () => new FakeSource(pages.map((p) => p.map((x) => ({ ...x }))));
  const { importer, productRepo, db } = await setup(src());
  importer.start({ categoryName: 'E', limit: 100 }); await importer.whenIdle();
  assert.deepEqual([importer.status().created, importer.status().skipped], [3, 2]);
  assert.equal(productRepo.count(), 3);
  // second run (fresh source), nothing changed
  const again = await setup(src()); // new db: simulate by reusing repo below instead
  assert.ok(again);
  const importer2 = createImportManager({ productRepo, importRepo: { create: () => 1, save() {}, latest() {} }, getSource: () => src(), getSelectors: () => ({ listing: {}, detail: {} }), limitMax: 100, maxPages: 20 });
  importer2.start({ categoryName: 'E', limit: 100 }); await importer2.whenIdle();
  assert.deepEqual([importer2.status().created, importer2.status().unchanged], [0, 3]);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM products').get().n, 3);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM product_history').get().n, 3);
});

test('a price change on re-import is recorded as an update with history', async () => {
  const { importer, productRepo } = await setup(new FakeSource([[item(1)]]));
  importer.start({ categoryName: 'E', limit: 10 }); await importer.whenIdle();
  const importer2 = createImportManager({ productRepo, importRepo: { create: () => 2, save() {}, latest() {} }, getSource: () => new FakeSource([[item(1, { price: 'Rp 99.000' })]]), getSelectors: () => ({ listing: {}, detail: {} }), limitMax: 100 });
  importer2.start({ categoryName: 'E', limit: 10 }); await importer2.whenIdle();
  assert.equal(importer2.status().updated, 1);
  assert.deepEqual(productRepo.history(productRepo.getBySku('S1').id).map((h) => h.supplierPrice), [11000, 99000]);
});

test('invalid items are skipped with a reason; valid ones still import', async () => {
  const { importer, productRepo } = await setup(new FakeSource([[item(1), { name: 'No price', price: 'Hubungi', url: 'https://s/p/x', sku: 'X' }, item(2, { sku: '' })]]));
  importer.start({ categoryName: 'E', limit: 10 }); await importer.whenIdle();
  const s = importer.status();
  assert.deepEqual([s.created, s.skipped], [1, 2]); assert.equal(s.errors.length, 2);
  assert.match(s.errors[0].error, /unreadable price/); assert.match(s.errors[1].error, /missing supplier SKU/);
  assert.equal(productRepo.count(), 1);
});

test('cancel stops the run and keeps what was already saved', async () => {
  let release; const gate = new Promise((r) => { release = r; });
  const { importer } = await setup(new FakeSource(pagesOf(2, 10), { gate }));
  importer.start({ categoryName: 'E', limit: 100 });
  assert.equal(importer.status().status, 'running');
  importer.cancel(); release(); await importer.whenIdle();
  assert.equal(importer.status().status, 'cancelled');
  assert.throws(() => importer.cancel(), ConflictError);
});

test('blocked access (e.g. HTTP 429) stops the import and is reported, nothing is retried or bypassed', async () => {
  const { importer, productRepo, importRepo } = await setup(new FakeSource(pagesOf(3, 5), { blockAfterPage: 1 }));
  importer.start({ categoryName: 'E', limit: 100 }); await importer.whenIdle();
  const s = importer.status();
  assert.deepEqual([s.status, s.stopReason], ['blocked', 'HTTP_429']); assert.equal(productRepo.count(), 5);
  assert.equal(importRepo.latest().status, 'blocked');
});

test('empty first page fails loudly (wrong selectors) instead of reporting success', async () => {
  const { importer } = await setup(new FakeSource([[]]));
  importer.start({ categoryName: 'E', limit: 10 }); await importer.whenIdle();
  assert.deepEqual([importer.status().status, importer.status().stopReason], ['failed', 'NO_ITEMS_FOUND']);
});

test('only one import at a time; detail enrichment merges extra fields', async () => {
  let release; const gate = new Promise((r) => { release = r; });
  const { importer, productRepo } = await setup(new FakeSource([[item(1)]], { gate }), { detail: true });
  importer.start({ categoryName: 'E', limit: 10 });
  assert.throws(() => importer.start({ categoryName: 'E', limit: 10 }), ConflictError);
  release(); await importer.whenIdle();
  const p = productRepo.getBySku('S1'); assert.equal(p.description, 'desc https://s.example/p/1'); assert.equal(p.weight, 100);
});

test('import job rows are persisted', async () => {
  const { importer, importRepo } = await setup(new FakeSource(pagesOf(1, 3)));
  importer.start({ categoryName: 'Electronics', limit: 10 }); await importer.whenIdle();
  const j = importRepo.latest(); assert.deepEqual([j.status, j.created, j.categoryName, j.limit], ['completed', 3, 'Electronics', 10]);
});

test('a page that adds nothing new ends the import (site repeats its last page for out-of-range ?page=)', async () => {
  const pages = [[item(1), item(2)], [item(3)], [item(3)], [item(3)]];
  const { importer, productRepo } = await setup(new FakeSource(pages));
  importer.start({ categoryName: 'E', limit: 100 }); await importer.whenIdle();
  assert.equal(productRepo.count(), 3); assert.equal(importer.status().status, 'completed'); assert.equal(importer.status().page, 3);
});

test('items found but none readable fails with NO_VALID_ITEMS instead of "success"', async () => {
  const bad = [{ name: 'A', price: undefined, url: 'https://s/p/a' }, { name: 'B', price: undefined, url: 'https://s/p/b' }];
  const { importer } = await setup(new FakeSource([bad]));
  importer.start({ categoryName: 'E', limit: 10 }); await importer.whenIdle();
  assert.deepEqual([importer.status().status, importer.status().stopReason], ['failed', 'NO_VALID_ITEMS']);
});
