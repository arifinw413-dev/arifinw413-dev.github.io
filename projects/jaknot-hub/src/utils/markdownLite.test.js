import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMarkdownLite, parseInline } from './markdownLite.js';

test('paragraphs, headings and lists', () => {
  const b = parseMarkdownLite('## Ringkasan\nHalo **dunia**.\nBaris lanjutan.\n\n- satu\n- dua\n\n1. a\n2) b');
  assert.deepEqual(b.map((x) => x.type), ['h', 'p', 'ul', 'ol']);
  assert.deepEqual(b[1].inline.map((i) => [i.text, !!i.bold]), [['Halo ', false], ['dunia', true], ['. Baris lanjutan.', false]]);
  assert.equal(b[2].items.length, 2); assert.equal(b[3].items.length, 2);
});
test('inline bold and code', () => {
  assert.deepEqual(parseInline('a **b** `c` d'), [{ text: 'a ' }, { text: 'b', bold: true }, { text: ' ' }, { text: 'c', code: true }, { text: ' d' }]);
  assert.deepEqual(parseInline(''), [{ text: '' }]);
});
test('HTML in model output stays plain text (nothing is ever interpreted as markup)', () => {
  const b = parseMarkdownLite('<img src=x onerror=alert(1)> <script>alert(2)</script>');
  assert.equal(b.length, 1); assert.equal(b[0].type, 'p');
  assert.ok(b[0].inline.every((i) => typeof i.text === 'string' && !i.html));
  assert.equal(b[0].inline.map((i) => i.text).join(''), '<img src=x onerror=alert(1)> <script>alert(2)</script>');
});
test('empty or odd input does not throw', () => {
  assert.deepEqual(parseMarkdownLite(''), []);
  assert.deepEqual(parseMarkdownLite(null), []);
  assert.doesNotThrow(() => parseMarkdownLite('** unclosed `tick\n- \n#'));
});
test('a list followed by a different list type starts a new list', () => {
  assert.deepEqual(parseMarkdownLite('- a\n1. b').map((x) => x.type), ['ul', 'ol']);
});
