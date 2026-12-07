// HTTP-level checks of /api/ai/* with the REAL Express app (skipped automatically when express is not installed).
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { makeDb, testConfig, sampleProduct } from './helpers.js';
import { createLogger } from '../src/lib/logger.js';
import { createSettingsRepo } from '../src/db/settingsRepo.js';
import { createOllamaClient } from '../src/ai/ollamaClient.js';
import { createAiService } from '../src/ai/aiService.js';

let createApp = null;
try { ({ createApp } = await import('../src/app.js')); } catch { /* express missing */ }
const skip = createApp ? false : 'express is not installed';
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => res(port)); }); });

async function boot(fetchImpl) {
  const port = await freePort();
  const { db, productRepo, importRepo } = await makeDb();
  for (let i = 1; i <= 3; i += 1) productRepo.upsert(sampleProduct(i));
  const config = testConfig({ PORT: String(port) });
  const settingsRepo = createSettingsRepo(db, config);
  const ai = createAiService({ client: createOllamaClient({ baseUrl: 'http://127.0.0.1:1', model: 'qwen3.5:4b', fetchImpl }), productRepo, settingsRepo });
  const app = createApp({ config, db, productRepo, importRepo, connector: {}, importer: {}, getSelectors: () => null, tiktok: {}, shopee: {}, settingsRepo, ai, logger: createLogger({ level: 'silent' }) });
  const server = await new Promise((r) => { const s = app.listen(port, '127.0.0.1', () => r(s)); });
  return { base: `http://127.0.0.1:${port}`, close: () => server.close() };
}
const post = (base, body) => fetch(`${base}/api/ai/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

test('GET /api/ai/health and POST /api/ai/chat over real HTTP', { skip }, async () => {
  const fetchImpl = async (url) => (String(url).endsWith('/api/tags')
    ? { ok: true, status: 200, json: async () => ({ models: [{ name: 'qwen3.5:4b' }] }) }
    : { ok: true, status: 200, json: async () => ({ model: 'qwen3.5:4b', message: { content: 'Halo' } }) });
  const { base, close } = await boot(fetchImpl);
  try {
    const health = await (await fetch(`${base}/api/ai/health`)).json();
    assert.deepEqual([health.status, health.modelAvailable], ['ready', true]);
    const ok = await post(base, { message: 'Analisis katalog produk saya.' });
    const body = await ok.json();
    assert.deepEqual([ok.status, body.reply, body.dataStatus.productCount], [200, 'Halo', 3]);
    for (const bad of [{ message: '' }, { message: '   ' }, {}, { message: 'x'.repeat(2001) }]) {
      const r = await post(base, bad); assert.equal(r.status, 400); assert.equal((await r.json()).error.code, 'VALIDATION_ERROR');
    }
    const badJson = await fetch(`${base}/api/ai/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{oops' });
    assert.equal(badJson.status, 400);
  } finally { close(); }
});

test('Ollama down: health is still 200, chat is a clean 503 JSON error (the server keeps running)', { skip }, async () => {
  const { base, close } = await boot(async () => { throw new TypeError('fetch failed'); });
  try {
    const h = await fetch(`${base}/api/ai/health`); assert.equal(h.status, 200); assert.equal((await h.json()).status, 'unreachable');
    const c = await post(base, { message: 'halo' }); const j = await c.json();
    assert.deepEqual([c.status, j.error.code], [503, 'OLLAMA_UNAVAILABLE']);
    assert.equal((await fetch(`${base}/api/products/stats`)).status, 200); // rest of the API unaffected
  } finally { close(); }
});
