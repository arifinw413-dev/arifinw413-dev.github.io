import test from 'node:test';
import assert from 'node:assert/strict';
import { ruleMatches, resolvePricingInput, hasCondition } from './pricingRules.js';

const base = { packingFee: 3000, markupPct: 30, marketplaceFeePct: 6.5 };
const p = { id: 1, name: 'Baseus 7-in-1 USB-C Hub 4K HDMI', brand: 'Baseus', supplierPrice: 289000 };
const rule = (over) => ({ id: 1, name: 'R', marketplace: 'all', enabled: true, match: {}, markupPct: 26, marketplaceFeePct: null, ...over });

test('a rule matches on brand (case-insensitive), a word in the name and a cost range', () => {
  assert.equal(ruleMatches(rule({ match: { brand: 'baseus' } }), p, 'tiktok'), true);
  assert.equal(ruleMatches(rule({ match: { brand: 'Logitech' } }), p, 'tiktok'), false);
  assert.equal(ruleMatches(rule({ match: { keyword: 'usb-c' } }), p, 'tiktok'), true);
  assert.equal(ruleMatches(rule({ match: { keyword: 'mouse' } }), p, 'tiktok'), false);
  assert.equal(ruleMatches(rule({ match: { minCost: 250000 } }), p, 'tiktok'), true);
  assert.equal(ruleMatches(rule({ match: { minCost: 300000 } }), p, 'tiktok'), false);
  assert.equal(ruleMatches(rule({ match: { maxCost: 289000 } }), p, 'tiktok'), true); // bounds are inclusive
  assert.equal(ruleMatches(rule({ match: { maxCost: 100000 } }), p, 'tiktok'), false);
});

test('all the conditions of a rule must hold, and a cost of exactly 0 is a real bound', () => {
  assert.equal(ruleMatches(rule({ match: { brand: 'Baseus', keyword: 'hub', minCost: 200000, maxCost: 400000 } }), p, 'shopee'), true);
  assert.equal(ruleMatches(rule({ match: { brand: 'Baseus', keyword: 'mouse' } }), p, 'shopee'), false);
  assert.equal(ruleMatches(rule({ match: { maxCost: 0 } }), { ...p, supplierPrice: 0 }, 'shopee'), true);
  assert.equal(ruleMatches(rule({ match: { maxCost: 0 } }), p, 'shopee'), false);
});

test('a rule only applies to its marketplace, and disabled rules never apply', () => {
  const r = rule({ marketplace: 'shopee', match: { brand: 'Baseus' } });
  assert.equal(ruleMatches(r, p, 'shopee'), true);
  assert.equal(ruleMatches(r, p, 'tiktok'), false);
  assert.equal(ruleMatches(rule({ enabled: false, match: { brand: 'Baseus' } }), p, 'shopee'), false);
});

test('the first matching rule wins; no match means the Settings defaults', () => {
  const rules = [
    rule({ id: 1, name: 'Cheap', match: { maxCost: 100000 }, markupPct: 28 }),
    rule({ id: 2, name: 'Baseus', match: { brand: 'Baseus' }, markupPct: 26, marketplaceFeePct: 9 }),
    rule({ id: 3, name: 'Hubs', match: { keyword: 'hub' }, markupPct: 27 }),
  ];
  assert.deepEqual(resolvePricingInput(base, rules, p, 'tiktok'), { packingFee: 3000, markupPct: 26, marketplaceFeePct: 9, rule: { id: 2, name: 'Baseus' } });
  assert.deepEqual(resolvePricingInput(base, rules, { ...p, brand: 'Other' }, 'tiktok'), { packingFee: 3000, markupPct: 27, marketplaceFeePct: 6.5, rule: { id: 3, name: 'Hubs' } });
  assert.deepEqual(resolvePricingInput(base, rules, { ...p, brand: 'Other', name: 'Mouse', supplierPrice: 500000 }, 'tiktok'), { ...base, rule: null });
  assert.deepEqual(resolvePricingInput(base, [], p, 'tiktok'), { ...base, rule: null });
  assert.deepEqual(resolvePricingInput(base, undefined, p, 'tiktok'), { ...base, rule: null });
});

test('hasCondition refuses an empty rule', () => {
  assert.equal(hasCondition({}), false);
  assert.equal(hasCondition({ brand: '', keyword: '' }), false);
  assert.equal(hasCondition({ minCost: 0 }), true);
  assert.equal(hasCondition({ keyword: 'hub' }), true);
});
