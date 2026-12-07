import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { parseRobots } from '../src/supplier/robots.js';
import { createLogger, redact } from '../src/lib/logger.js';
import { loadSelectors, missingSelectors } from '../src/supplier/selectors.js';
import { buildConfig } from '../src/config.js';
import { testConfig } from './helpers.js';

test('robots: disallow / allow precedence and wildcards', () => {
  const r = parseRobots('User-agent: *\nDisallow: /private/\nDisallow: /*?sort=\nAllow: /private/public\n# c\n');
  assert.equal(r.isAllowed('/produk/mouse'), true); assert.equal(r.isAllowed('/private/x'), false);
  assert.equal(r.isAllowed('/private/public/a'), true); assert.equal(r.isAllowed('/cat?sort=price'), false);
  assert.equal(parseRobots('').isAllowed('/anything'), true);
  assert.equal(parseRobots('User-agent: *\nDisallow: /').isAllowed('/x'), false);
  assert.equal(parseRobots('User-agent: otherbot\nDisallow: /').isAllowed('/x'), true);
});

test('logger redacts cookies, tokens, passwords and long token-like strings', () => {
  const lines = []; const log = createLogger({ level: 'debug', sink: { log: (l) => lines.push(l), warn: (l) => lines.push(l), error: (l) => lines.push(l) } });
  log.info('x', { cookie: 'sid=abc', headers: { Authorization: 'Bearer zzz' }, password: 'hunter2', note: 'ok', blob: 'A'.repeat(64), nested: { sessionToken: 'qq' } });
  const out = lines.join('\n');
  for (const secret of ['sid=abc', 'zzz', 'hunter2', 'A'.repeat(64), 'qq']) assert.ok(!out.includes(secret), `leaked ${secret}`);
  assert.ok(out.includes('"note":"ok"'));
  assert.equal(redact(new Error('boom')).message, 'boom');
});

test('the shipped selectors file is complete and uses only stable sources (JSON-LD, labels, data attributes)', () => {
  const { config } = loadSelectors(fileURLToPath(new URL('../config/supplier.selectors.json', import.meta.url)));
  assert.ok(config, 'selectors file must load');
  assert.deepEqual(missingSelectors(config), []);
  assert.equal(config.listing.jsonLd.enabled, true);
  assert.equal(config.pagination.pageParam, 'page');
  const all = JSON.stringify(config);
  assert.doesNotMatch(all, /\bsc-[A-Za-z]{4,}|\.[a-z]{5,7}[A-Z][a-z]{3,5}\b/, 'no auto-generated styled-components class names');
  assert.ok(missingSelectors(null).length);
});
test('JSON-LD mode needs no card selectors', () => {
  assert.deepEqual(missingSelectors({ listing: { jsonLd: { enabled: true } }, detail: { enabled: false } }), []);
});
test('missingSelectors passes once the required selectors exist', () => {
  const cfg = { listing: { itemSelector: '.c', fields: { name: { selector: '.n' }, price: { selector: '.p' }, url: { selector: 'a' }, sku: { selector: '.s' } } }, detail: { enabled: false } };
  assert.deepEqual(missingSelectors(cfg), []);
  delete cfg.listing.fields.sku; assert.equal(missingSelectors(cfg).length, 1);
  cfg.listing.skuFromUrlRegex = '/p/(\\d+)'; assert.deepEqual(missingSelectors(cfg), []);
});

test('config: markup must be 25-30, supplier url validated, limit capped at 100', () => {
  assert.throws(() => buildConfig({ DEFAULT_MARKUP_PCT: '40' }), /DEFAULT_MARKUP_PCT/);
  assert.throws(() => buildConfig({ SUPPLIER_BASE_URL: 'ftp://x' }), /SUPPLIER_BASE_URL/);
  assert.equal(buildConfig({ SUPPLIER_IMPORT_LIMIT_MAX: '500' }).supplier.importLimitMax, 100);
  assert.equal(buildConfig({ SUPPLIER_REQUEST_DELAY_MS: '10' }).supplier.requestDelayMs, 1000); // never below 1s
  assert.equal(testConfig().supplier.origin, 'https://supplier.example');
});
