// End-to-end HTTP tests with the REAL Express app. Skipped automatically when express is not installed.
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { makeDb, testConfig, sampleProduct } from './helpers.js';
import { createConnectorManager } from '../src/supplier/connectorManager.js';
import { createImportManager } from '../src/supplier/importJob.js';
import { createLogger } from '../src/lib/logger.js';

let createApp = null;
try { ({ createApp } = await import('../src/app.js')); } catch { /* express missing */ }
const skip = createApp ? false : 'express is not installed';

const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => res(port)); }); });

async function boot(envExtra = {}) {
  const port = await freePort();
  const { db, productRepo, importRepo } = await makeDb();
  for (let i = 1; i <= 12; i += 1) productRepo.upsert(sampleProduct(i));
  const config = testConfig({ PORT: String(port), CORS_ORIGINS: 'http://localhost:5173', ...envExtra });
  const getSelectors = () => null;
  const connector = createConnectorManager({ config, getSelectors, productRepo, createSource: () => { throw new Error('no browser in this test'); } });
  const importer = createImportManager({ productRepo, importRepo, getSource: () => connector.getSource(), getSelectors, limitMax: 100 });
  const app = createApp({ config, db, productRepo, importRepo, connector, importer, getSelectors, logger: createLogger({ level: 'silent' }) });
  const server = await new Promise((r) => { const s = app.listen(port, '127.0.0.1', () => r(s)); });
  return { base: `http://127.0.0.1:${port}`, close: () => server.close() };
}
const json = async (res) => ({ status: res.status, body: await res.json() });

test('health, products, categories, pricing over real HTTP', { skip }, async () => {
  const { base, close } = await boot();
  try {
    assert.equal((await json(await fetch(`${base}/api/health`))).body.database, 'ok');
    const list = await json(await fetch(`${base}/api/products?search=logitech&pageSize=4`));
    assert.deepEqual([list.status, list.body.items.length, list.body.pagination.total], [200, 4, 6]);
    assert.equal((await json(await fetch(`${base}/api/products/stats`))).body.total, 12); // route order: /stats before /:id
    assert.equal((await json(await fetch(`${base}/api/products/1`))).body.supplierSku, 'SKU-1');
    assert.equal((await fetch(`${base}/api/products/999`)).status, 404);
    assert.ok((await json(await fetch(`${base}/api/categories`))).body.items.length >= 1);
    const post = (b) => fetch(`${base}/api/pricing/calculate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
    const ok = await json(await post({ supplierPrice: 100000, markupPct: 30, marketplaceFeePct: 6.5 }));
    assert.ok(Math.abs(ok.body.result.sellingPrice - (103000 * 1.3) / 0.935) < 0.01);
    const bad = await json(await post({ supplierPrice: 100000, markupPct: 40 }));
    assert.deepEqual([bad.status, bad.body.error.code, bad.body.error.details[0].field], [400, 'VALIDATION_ERROR', 'markupPct']);
  } finally { close(); }
});

test('error shapes: 404 route, bad JSON, oversized body, import without selectors/connection', { skip }, async () => {
  const { base, close } = await boot();
  try {
    assert.equal((await json(await fetch(`${base}/api/nope`))).body.error.code, 'NOT_FOUND');
    const hdr = { 'content-type': 'application/json' };
    assert.equal((await json(await fetch(`${base}/api/pricing/calculate`, { method: 'POST', headers: hdr, body: '{oops' }))).body.error.code, 'BAD_JSON');
    const big = await fetch(`${base}/api/pricing/calculate`, { method: 'POST', headers: hdr, body: JSON.stringify({ x: 'a'.repeat(80000) }) });
    assert.deepEqual([big.status, (await big.json()).error.code], [413, 'PAYLOAD_TOO_LARGE']);
    const imp = await json(await fetch(`${base}/api/supplier/import`, { method: 'POST', headers: hdr, body: JSON.stringify({ categoryName: 'Mouse' }) }));
    assert.deepEqual([imp.status, imp.body.error.code], [422, 'SELECTORS_NOT_CONFIGURED']);
    const st = await json(await fetch(`${base}/api/supplier/status`));
    assert.equal(st.body.connection.state, 'disconnected'); assert.doesNotMatch(JSON.stringify(st.body), /cookie|token|password/i);
  } finally { close(); }
});

test('CORS allows only the configured origin; Host header must be local', { skip }, async () => {
  const { base, close } = await boot({ NODE_ENV: 'development' });
  try {
    const allowed = await fetch(`${base}/api/health`, { headers: { origin: 'http://localhost:5173' } });
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    const other = await fetch(`${base}/api/health`, { headers: { origin: 'http://evil.example' } });
    assert.equal(other.headers.get('access-control-allow-origin'), null);
    assert.equal((await fetch(`${base}/api/health`, { method: 'OPTIONS', headers: { origin: 'http://evil.example' } })).status, 403);
    assert.equal((await fetch(`${base}/api/health`, { method: 'OPTIONS', headers: { origin: 'http://localhost:5173' } })).status, 204);
  } finally { close(); }
});
