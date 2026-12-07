// Verifies the browser MECHANICS against a local FIXTURE site (selectors below belong to the fixture only).
// This does NOT prove anything about jakartanotebook.com. Skipped automatically if Playwright is unavailable.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeDb } from './helpers.js';
import { PlaywrightSource } from '../src/supplier/playwrightSource.js';
import { createImportManager } from '../src/supplier/importJob.js';
import { inspectPage, attachNetworkCollector } from '../src/supplier/inspect.js';

let chromium = null;
try { ({ chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')); } catch { /* skip */ }
const skip = chromium ? false : 'Playwright not installed';

const PER_PAGE = 8; const PAGES = 3;
const card = (n) => `<div class="card" data-token="abc-secret-${n}"><a class="t" href="/p/SKU-${n}">Fixture Mouse ${n}</a><span class="pr">Rp ${(10 + n) * 1000}</span><img src="/i/${n}.jpg"><span class="st">Stok: ${n}</span></div>`;
let BASE_URL = '';
const BASE = () => BASE_URL;
const fixture = () => http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'); const send = (code, body, type = 'text/html') => { res.writeHead(code, { 'content-type': type }); res.end(body); };
  if (u.pathname === '/robots.txt') return send(200, 'User-agent: *\nDisallow: /private/', 'text/plain');
  if (u.pathname === '/cat') {
    const page = Number(u.searchParams.get('page') || 1); const items = Array.from({ length: PER_PAGE }, (_, i) => card((page - 1) * PER_PAGE + i + 1)).join('');
    return send(200, `<html><body><div id="acct">me</div><div class="grid">${items}</div>${page < PAGES ? `<a class="next" href="/cat?page=${page + 1}">Selanjutnya</a>` : '<span class="next off">end</span>'}</body></html>`);
  }
  if (u.pathname.startsWith('/p/')) {
    const here = `${BASE()}${u.pathname}`;
    const variants = [{ '@type': 'Product', sku: 'OTHER-VARIANT', name: 'Other variant', image: 'x.jpg', offers: { url: `${here}-other`, price: 1 } }, { '@type': 'Product', sku: `DETAIL-${u.pathname.slice(3)}`, name: 'This variant', image: 'y.jpg', offers: { url: here, price: 2 } }];
    return send(200, `<html><head>${variants.map((v) => `<script type="application/ld+json">${JSON.stringify(v)}</script>`).join('')}</head><body>
      <div class="desc">Deskripsi ${u.pathname}</div><span class="w">1.2 kg</span>
      <div class="r1"><div class="lb">Berat Produk</div><div class="vl">2.5 kg</div></div>
      <div class="r2"><span><b>Dimensi Kemasan</b></span><div>45 x 26 x 7 cm</div></div>
      <table class="Table__StyledTable-abc"><tbody><tr class="Table__Row-d"><td>Voltase</td><td><div>220 V</div></td></tr><tr><td>Daya</td><td><div>2000 W</div></td></tr></tbody></table>
      <table class="noBorder stdTable"><tr><td>Marketing</td><td>ignore me</td></tr></table>
      <table><tr class="row"><td class="k">Warna</td><td class="v">Hitam</td></tr></table></body></html>`);
  }
  if (u.pathname === '/jl') {
    const page = Math.min(Number(u.searchParams.get('page') || 1), 3); // out-of-range pages repeat the last page
    const ns = Array.from({ length: 6 }, (_, i) => (page - 1) * 6 + i + 1);
    const ld = ns.map((n) => ({ '@type': 'Product', name: `JL Product ${n}`, url: `${BASE()}/p/JL-${n}`, image: [`${BASE()}/i/${n}.jpg`], sku: `JL-${n}`, brand: { name: 'Acme' }, offers: { '@type': 'Offer', price: 125000 + n, priceCurrency: 'IDR', availability: n % 4 === 0 ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock' } }));
    return send(200, `<html><head><script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: ld.map((p) => ({ '@type': 'ListItem', item: p })) })}</script></head><body><div class="grid">${ns.map(card).join('')}</div><nav><button>2</button><button>3</button></nav></body></html>`);
  }
  if (u.pathname === '/forbidden') return send(403, 'no');
  if (u.pathname === '/limited') return send(429, 'slow down');
  if (u.pathname === '/captcha') return send(200, '<html><body><iframe src="/recaptcha/frame"></iframe></body></html>');
  if (u.pathname.startsWith('/private/')) return send(200, 'secret');
  return send(404, 'nf');
});

const SEL = {
  login: { loggedInSelector: '#acct' },
  listing: { itemSelector: '.card', fields: { name: { selector: '.t' }, price: { selector: '.pr' }, url: { selector: '.t', attribute: 'href' }, image: { selector: 'img', attribute: 'src' }, stock: { selector: '.st' } }, skuFromUrlRegex: '/p/([A-Za-z0-9-]+)' },
  pagination: { nextSelector: 'a.next' },
  detail: { enabled: true, fields: { description: { selector: '.desc' }, weight: { selector: '.w' }, specRowSelector: '.row', specKeySelector: '.k', specValueSelector: '.v' } },
};

async function withSite(fn, { delayMs = 60, selectors = SEL, respectRobots = true } = {}) {
  const server = fixture(); await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  BASE_URL = base;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jh-profile-'));
  const source = new PlaywrightSource({ baseUrl: base, profileDir: dir, getSelectors: () => selectors, delayMs, respectRobots, headless: true, chromium });
  await source.launch();
  try { await fn({ source, base }); } finally { await source.close(); server.close(); fs.rmSync(dir, { recursive: true, force: true }); }
}

test('opens the site, detects login via configured selector, reads a listing page', { skip }, async () => {
  await withSite(async ({ source, base }) => {
    await source.openUrl(`${base}/cat?page=1`);
    assert.equal(await source.isLoggedIn(), true);
    const items = await source.readListing();
    assert.equal(items.length, PER_PAGE);
    assert.deepEqual([items[0].name, items[0].price, items[0].stock], ['Fixture Mouse 1', 'Rp 11000', 'Stok: 1']);
    assert.equal(items[0].url, `${base}/p/SKU-1`); assert.equal(items[0].images[0], `${base}/i/1.jpg`);
  });
});

test('full import through the real browser: pagination, detail pages, limit 10, no duplicates on re-run', { skip }, async () => {
  await withSite(async ({ source }) => {
    const { productRepo, importRepo, db } = await makeDb();
    const mk = () => createImportManager({ productRepo, importRepo, getSource: () => source, getSelectors: () => SEL, limitMax: 100, maxPages: 20 });
    const t0 = Date.now(); const importer = mk();
    importer.start({ categoryName: 'Fixture', categoryUrl: `${source.baseUrl}/cat?page=1`, limit: 10 }); await importer.whenIdle();
    const s = importer.status();
    assert.deepEqual([s.status, s.stopReason, s.created], ['completed', 'LIMIT_REACHED', 10]);
    assert.ok(s.page >= 2, 'followed pagination');
    const p = productRepo.getBySku('SKU-3');
    assert.deepEqual([p.name, p.supplierPrice, p.supplierStock, p.category, p.weight, p.description], ['Fixture Mouse 3', 13000, 3, 'Fixture', 1200, 'Deskripsi /p/SKU-3']);
    assert.deepEqual(p.specifications, { Warna: 'Hitam' });
    // rate limiting: 10 detail pages + 2 listing pages = 12 navigations, each >= delay apart
    assert.ok(Date.now() - t0 >= 11 * 60 - 50, `too fast: ${Date.now() - t0}ms`);
    const again = mk(); again.start({ categoryName: 'Fixture', categoryUrl: `${source.baseUrl}/cat?page=1`, limit: 10 }); await again.whenIdle();
    assert.deepEqual([again.status().created, again.status().unchanged], [0, 10]);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM products').get().n, 10);
  });
});

test('imports the whole fixture (24) when under the limit and pagination ends', { skip }, async () => {
  await withSite(async ({ source }) => {
    const { productRepo, importRepo } = await makeDb(); const noDetail = { ...SEL, detail: { enabled: false } };
    const importer = createImportManager({ productRepo, importRepo, getSource: () => source, getSelectors: () => noDetail, limitMax: 100 });
    importer.start({ categoryName: 'Fixture', categoryUrl: `${source.baseUrl}/cat?page=1`, limit: 100 }); await importer.whenIdle();
    assert.deepEqual([importer.status().status, importer.status().created, importer.status().page], ['completed', PER_PAGE * PAGES, PAGES]);
  });
});

test('stops (never bypasses) on HTTP 403, HTTP 429, CAPTCHA frames and robots.txt disallow', { skip }, async () => {
  await withSite(async ({ source }) => {
    const reasons = {};
    for (const [route, label] of [['/forbidden', '403'], ['/limited', '429'], ['/captcha', 'captcha'], ['/private/x', 'robots']]) {
      try { await source.openUrl(source.baseUrl + route); reasons[label] = 'NOT STOPPED'; } catch (e) { reasons[label] = e.reason; }
    }
    assert.deepEqual(reasons, { 403: 'HTTP_403', 429: 'HTTP_429', captcha: 'CHALLENGE', robots: 'ROBOTS_DISALLOWED' });
  });
});

test('refuses navigation outside the supplier origin', { skip }, async () => {
  await withSite(async ({ source }) => {
    await assert.rejects(() => source.openUrl('https://example.org/x'), (e) => e.code === 'OFF_ORIGIN');
  });
});

test('robots check can be disabled only explicitly', { skip }, async () => {
  await withSite(async ({ source }) => { await source.openUrl(`${source.baseUrl}/private/x`); }, { respectRobots: false });
});

test('inspector finds the product-card group, pagination, and masks secrets', { skip }, async () => {
  await withSite(async ({ source, base }) => {
    const log = attachNetworkCollector(source.context);
    await source.openUrl(`${base}/cat?page=1`);
    const r = await inspectPage(source.page);
    const top = r.productCardCandidates[0];
    assert.deepEqual([top.count, top.withPrice, top.withImage, top.withLink, top.selectorHint], [PER_PAGE, 1, 1, 1, 'div.card']);
    assert.ok(r.paginationCandidates.some((p) => p.text === 'Selanjutnya'));
    assert.equal(r.challengeFramesPresent, false);
    const dump = JSON.stringify(r);
    assert.ok(!dump.includes('abc-secret'), 'data-token attribute must be redacted'); assert.ok(dump.includes('[redacted]'));
    assert.ok(Array.isArray(log()));
  });
});

const SEL_JL = { login: {}, listing: { jsonLd: { enabled: true } }, pagination: { pageParam: 'page' }, detail: { enabled: false } };

test('JSON-LD mode + ?page= pagination: imports price, SKU, brand, stock; stops when pages repeat', { skip }, async () => {
  await withSite(async ({ source, base }) => {
    const { productRepo, importRepo } = await makeDb();
    const importer = createImportManager({ productRepo, importRepo, getSource: () => source, getSelectors: () => SEL_JL, limitMax: 100, maxPages: 20 });
    importer.start({ categoryName: 'Fixture', categoryUrl: `${base}/jl?page=1`, limit: 100 }); await importer.whenIdle();
    const s = importer.status();
    assert.deepEqual([s.status, s.created], ['completed', 18]);
    const p = productRepo.getBySku('JL-4');
    assert.deepEqual([p.name, p.supplierPrice, p.supplierStock, p.brand, p.images.length], ['JL Product 4', 125004, 0, 'Acme', 1]);
    assert.equal(productRepo.getBySku('JL-5').supplierStock, null); // "in stock" without a quantity stays unknown, not invented
  }, { selectors: SEL_JL });
});

test('inspector reports JSON-LD product coverage, the full first card, and numbered pagination buttons', { skip }, async () => {
  await withSite(async ({ source, base }) => {
    await source.openUrl(`${base}/jl?page=1`);
    const r = await inspectPage(source.page);
    assert.equal(r.jsonLdProducts.count, 6);
    assert.ok(r.jsonLdProducts.fieldCoverage.sku === 6 && r.jsonLdProducts.offerFieldCoverage.price === 6);
    assert.match(r.jsonLdProducts.first, /JL Product 1/);
    assert.ok(r.productCardCandidates[0].samples[0].includes('Fixture Mouse 1'));
    assert.ok(r.paginationCandidates.some((p) => p.tag === 'button' && p.text === '2'));
    assert.ok(r.detailHints.priceTexts.length >= 1);
    assert.equal(r.page.pageParamValue, '1');
  }, { selectors: SEL_JL });
});

const SEL_DETAIL = { login: {}, listing: { jsonLd: { enabled: true } }, pagination: { pageParam: 'page' },
  detail: { enabled: true, jsonLd: { enabled: false }, labelPairs: [{ label: 'Berat Produk', field: 'weight' }, { label: 'Dimensi Kemasan', field: 'dimensions' }],
    fields: { specRowSelector: 'table[class*="Table__StyledTable"] tr', specKeySelector: 'td:first-child', specValueSelector: 'td:nth-child(2)' } } };

test('detail pages: weight/dimensions by visible label, spec rows from the spec table only', { skip }, async () => {
  await withSite(async ({ source, base }) => {
    const d = await (async () => { await source.readDetail(`${base}/p/JL-1`).then((x) => (source._d = x)); return source._d; })();
    assert.equal(d.weight, '2.5 kg'); assert.equal(d.dimensions, '45 x 26 x 7 cm');
    assert.deepEqual(d.specifications, { Voltase: '220 V', Daya: '2000 W' }); // the marketing table is not included
  }, { selectors: SEL_DETAIL });
});

test('full JSON-LD + detail import stores weight in grams, specs, and keeps listing SKU', { skip }, async () => {
  await withSite(async ({ source, base }) => {
    const { productRepo, importRepo } = await makeDb();
    const importer = createImportManager({ productRepo, importRepo, getSource: () => source, getSelectors: () => SEL_DETAIL, limitMax: 100 });
    importer.start({ categoryName: 'Fixture', categoryUrl: `${base}/jl?page=1`, limit: 4 }); await importer.whenIdle();
    assert.deepEqual([importer.status().status, importer.status().created], ['completed', 4]);
    const p = productRepo.getBySku('JL-2');
    assert.deepEqual([p.weight, p.dimensions, p.specifications.Voltase, p.supplierPrice], [2500, '45 x 26 x 7 cm', '220 V', 125002]);
  }, { selectors: SEL_DETAIL });
});

test('detail JSON-LD only merges the variant whose URL matches the page', { skip }, async () => {
  const cfg = { ...SEL_DETAIL, detail: { ...SEL_DETAIL.detail, jsonLd: { enabled: true } } };
  await withSite(async ({ source, base }) => {
    const d = await source.readDetail(`${base}/p/JL-1`);
    assert.equal(d.sku, 'DETAIL-JL-1');
  }, { selectors: cfg });
});
