import fs from 'node:fs';
import path from 'node:path';
import { openWorkbook, readSheet, readColumnValidations } from './xlsx.js';

/**
 * Reads the structure of a TikTok Shop "Bothplatforms_*_template.xlsx" mass-upload file:
 * columns (machine key + Indonesian label), the categories it accepts, which property columns are
 * mandatory for each category and which values the dropdowns allow. Nothing here is guessed:
 * every rule comes from the hidden sheets TikTok ships inside the template.
 */
export const FIRST_DATA_ROW = 7;

const FILE_RE = /^Bothplatforms_(.+?)_\d{8}_template\.xlsx$/i;

export function parseTemplate(buf, file = 'template.xlsx') {
  const wb = openWorkbook(buf);
  const template = readSheet(wb, 'Template');
  const keys = template.get(1) || new Map();
  const labels = template.get(3) || new Map();
  const columns = [...keys.entries()].map(([col, key]) => ({ col, key, label: labels.get(col) || key }));
  const colByKey = Object.fromEntries(columns.map((c) => [c.key, c.col]));
  for (const need of ['category', 'product_name', 'product_description', 'main_image', 'parcel_weight', 'price', 'quantity', 'shipping_insurance']) {
    if (!colByKey[need]) throw new Error(`${file}: column "${need}" not found in the Template sheet (is this a TikTok Shop template?)`);
  }

  const categories = new Map(); // path -> id
  for (const r of readSheet(wb, 'Category').values()) if (r.get('A')) categories.set(r.get('A'), r.get('B') || null);

  const styleRows = new Map(); // category path -> Map(col -> 'Mandatory'|'Optional'|'Forbid')
  for (const r of readSheet(wb, 'HiddenStyle').values()) if (r.get('A')) styleRows.set(r.get('A'), r);

  const attr = readSheet(wb, 'HiddenAttr');
  const validations = readColumnValidations(wb, 'Template', FIRST_DATA_ROW);
  // Property column -> where its dropdown values live in HiddenAttr: { keyCol, valueCol } (from the OFFSET/MATCH formula).
  const optionSource = {};
  for (const [col, v] of Object.entries(validations)) {
    const m = v.formula1 && v.formula1.match(/OFFSET\(HiddenAttr!\$([A-Z]+)\$1,MATCH\(\$A\$7,HiddenAttr!\$([A-Z]+)\$1:/);
    if (m) optionSource[col] = { valueCol: m[1], keyCol: m[2] };
  }
  const insurance = [...readSheet(wb, 'ShippingInsurance').values()].map((r) => r.get('A')).filter(Boolean);

  const options = (category, col) => {
    const src = optionSource[col];
    if (!src) return null;
    const out = [];
    for (const r of attr.values()) if (r.get(src.keyCol) === category && r.get(src.valueCol) !== undefined) out.push(r.get(src.valueCol));
    return out.length ? [...new Set(out)] : null;
  };

  /** Property columns (everything after shipping/cod/etc.) with their status for one category. */
  const propertyColumns = (category) => {
    const style = styleRows.get(category);
    return columns.filter((c) => c.key.startsWith('product_property/')).map((c) => ({
      key: c.key, col: c.col, label: c.label,
      status: style?.get(c.col) || 'Forbid',
      options: options(category, c.col),
    }));
  };

  return {
    file, wb, columns, colByKey, categories, insurance,
    hasCategory: (p) => categories.has(p),
    propertyColumns,
    mandatoryProperties: (category) => propertyColumns(category).filter((p) => p.status === 'Mandatory'),
    optionalProperties: (category) => propertyColumns(category).filter((p) => p.status === 'Optional'),
  };
}

/** Loads every Bothplatforms_*_template.xlsx in a folder (cached by modification time). */
export function createTemplateLibrary(dir) {
  const cache = new Map(); // filename -> { mtimeMs, tpl }
  const load = () => {
    if (!fs.existsSync(dir)) return [];
    const out = [];
    for (const f of fs.readdirSync(dir).sort()) {
      const m = f.match(FILE_RE);
      if (!m) continue;
      const full = path.join(dir, f);
      const mtimeMs = fs.statSync(full).mtimeMs;
      let hit = cache.get(f);
      if (!hit || hit.mtimeMs !== mtimeMs) { hit = { mtimeMs, tpl: { ...parseTemplate(fs.readFileSync(full), f), name: m[1], buffer: fs.readFileSync(full) } }; cache.set(f, hit); }
      out.push(hit.tpl);
    }
    return out;
  };
  return {
    dir,
    templates: load,
    /** category path -> { template, id } (first template wins if two files list the same path). */
    categoryIndex() {
      const idx = new Map();
      for (const t of load()) for (const [p, id] of t.categories) if (!idx.has(p)) idx.set(p, { template: t, id });
      return idx;
    },
  };
}
