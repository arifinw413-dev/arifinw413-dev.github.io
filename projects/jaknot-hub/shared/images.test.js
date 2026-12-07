import test from 'node:test';
import assert from 'node:assert/strict';
import { effectiveImages, normalizePrefs, MAX_TIKTOK_IMAGES } from './images.js';

const all = ['a', 'b', 'c', 'd'];

test('no choices means every supplier photo, in the supplier order', () => {
  assert.deepEqual(effectiveImages(all, null), all);
  assert.deepEqual(effectiveImages(all, { hidden: [], main: null }), all);
  assert.deepEqual(effectiveImages(undefined, null), []);
  assert.equal(MAX_TIKTOK_IMAGES, 9);
});

test('hidden photos are dropped and the chosen main photo goes first', () => {
  assert.deepEqual(effectiveImages(all, { hidden: ['a', 'c'], main: null }), ['b', 'd']);
  assert.deepEqual(effectiveImages(all, { hidden: ['a'], main: 'd' }), ['d', 'b', 'c']);
});

test('choices that no longer match the supplier gallery are ignored, never invented', () => {
  assert.deepEqual(effectiveImages(['a', 'b'], { hidden: ['gone'], main: 'gone' }), ['a', 'b']);
  assert.deepEqual(effectiveImages(['a', 'b', 'a'], null), ['a', 'b']); // duplicates collapse
  assert.deepEqual(effectiveImages(all, { hidden: ['d'], main: 'd' }), ['a', 'b', 'c']); // a hidden photo cannot be main
});

test('normalizePrefs keeps only what can be applied', () => {
  assert.deepEqual(normalizePrefs(all, { hidden: ['a', 'a', 'zzz'], main: 'b' }), { hidden: ['a'], main: 'b' });
  assert.deepEqual(normalizePrefs(all, { hidden: ['b'], main: 'b' }), { hidden: ['b'], main: null });
  assert.deepEqual(normalizePrefs(all, undefined), { hidden: [], main: null });
});
