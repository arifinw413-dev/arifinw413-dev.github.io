import fs from 'node:fs';
import path from 'node:path';
import { openWorkbook, readSheet } from './xlsx.js';

/**
 * Reads Shopee's "Mass Upload basic template". Unlike TikTok's, one file covers every category, and the category
 * list (code + name) lives in the sheet that also holds the pre-order ranges. Nothing is guessed: columns, rules
 * and categories all come from the file.
 */
export const SHOPEE_FIRST_ROW = 7;
const FILE_RE = /^Shopee_mass_upload_.+_template\.xlsx$/i;
const CATEGORY_SHEET = 'Jangka Dikirim Dalam Pre-order';

export function parseShopeeTemplate(buf, file = 'shopee.xlsx') {
  const wb = openWorkbook(buf);
  const t = readSheet(wb, 'Template');
  const keys = t.get(1) || new Map();
  const labels = t.get(3) || new Map();
  const columns = [...keys].map(([col, raw]) => ({ col, key: raw.split('|')[0], label: labels.get(col) || raw }));
  const colByKey = Object.fromEntries(columns.map((c) => [c.key, c.col]));
  for (const need of ['ps_category', 'ps_product_name', 'ps_product_description', 'ps_price', 'ps_stock', 'ps_item_cover_image', 'ps_weight']) {
    if (!colByKey[need]) throw new Error(`${file}: column "${need}" not found in the Template sheet (is this a Shopee mass upload template?)`);
  }
  const channels = columns.filter((c) => c.key.startsWith('channel_id.')).map((c) => ({ id: c.key.split('.')[1], col: c.col, label: c.label }));

  const categories = new Map(); // code -> "Group/Sub/Leaf"
  if (wb.hasSheet(CATEGORY_SHEET)) {
    for (const [r, cells] of readSheet(wb, CATEGORY_SHEET)) {
      if (r < SHOPEE_FIRST_ROW) continue;
      const name = cells.get('A'); const code = cells.get('B');
      if (name && code) categories.set(String(code), name.replace(/^\d+-/, ''));
    }
  }
  return { file, buffer: buf, columns, colByKey, channels, categories };
}

/** Finds the newest Shopee_mass_upload_*_template.xlsx in a folder (cached by modification time). */
export function createShopeeLibrary(dir) {
  let cache = null;
  return {
    dir,
    template() {
      if (!fs.existsSync(dir)) return null;
      const files = fs.readdirSync(dir).filter((f) => FILE_RE.test(f)).sort();
      if (!files.length) return null;
      const file = files[files.length - 1];
      const full = path.join(dir, file);
      const mtimeMs = fs.statSync(full).mtimeMs;
      if (!cache || cache.file !== file || cache.mtimeMs !== mtimeMs) cache = { file, mtimeMs, tpl: parseShopeeTemplate(fs.readFileSync(full), file) };
      return cache.tpl;
    },
  };
}
