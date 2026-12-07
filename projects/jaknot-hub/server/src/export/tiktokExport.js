import { calculatePricing, MARKUP_RANGE, LISTING_PRICE_STEP } from '../../../shared/pricing.js';
import { resolvePricingInput } from '../../../shared/pricingRules.js';
import { AppError } from '../lib/errors.js';
import { writeCells, saveWorkbook, openWorkbook } from './xlsx.js';
import { writeZip } from './zip.js';
import { FIRST_DATA_ROW } from './tiktokTemplate.js';

/** Which TikTok category fits a product name. Only suggestions: the owner confirms them in the UI. */
const RULES = [
  [/mouse ?pad|alas mouse/i, 'Aksesori Komputer/Alas Mouse'],
  [/\bmouse\b/i, 'Aksesori Komputer/Keyboard & Mouse/Mouse'],
  [/keyboard/i, 'Aksesori Komputer/Keyboard & Mouse/Keyboards'],
  [/webcam/i, 'Aksesori Komputer/Webcam'],
  [/usb[- ]?hub|\bhub\b|card reader/i, 'Aksesori Komputer/USB Hub & Card Reader'],
  [/cooling pad|bantalan pendingin|cooler pad/i, 'Aksesori Komputer/Bantalan Pendingin'],
  [/router|modem/i, 'Komponen Jaringan/Modem & Router Wireless'],
  [/repeater|extender/i, 'Komponen Jaringan/Repeater'],
  [/\blan\b|ethernet|rj-?45/i, 'Komponen Jaringan/Kabel & Konektor Network'],
  [/\bssd\b/i, 'Penyimpanan Data & Perangkat Lunak/SSD'],
  [/flash ?disk|flash ?drive/i, 'Penyimpanan Data & Perangkat Lunak/Flash Drive & Kabel OTG'],
  [/hard ?disk|\bhdd\b/i, 'Penyimpanan Data & Perangkat Lunak/Hard Drive'],
  [/micro ?sd|memory card/i, 'Penyimpanan Data & Perangkat Lunak/Kartu SD Mikro'],
  [/induksi|induction/i, 'Peralatan Dapur/Kompor Induksi'],
  [/kompor|hot ?plate/i, 'Peralatan Dapur/Kompor Gas & Listrik'],
  [/blender|juicer/i, 'Peralatan Dapur/Juicer & Blender'],
  [/mixer|pengaduk/i, 'Peralatan Dapur/Mixer'],
  [/\bmic\b|microphone|mikrofon/i, 'Audio & Video/Mikrofon'],
  [/headphone|earphone|earbud|headset|\btws\b/i, 'Audio & Video/Earphone & Headphone'],
  [/speaker/i, 'Audio & Video/Speaker'],
  [/charger|adaptor|adapter|kabel|cable/i, 'Mobile Phone Accessories/Kabel, Charger & Adaptor'],
];

export function suggestCategory(name, categoryPaths) {
  const norm = (s) => s.trim();
  const byTrim = new Map([...categoryPaths].map((p) => [norm(p), p]));
  for (const [re, target] of RULES) if (re.test(name) && byTrim.has(target)) return byTrim.get(target);
  return null;
}

const httpUrl = (u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim());

/** "12 x 8 x 3 cm" / "120×80×30 mm" -> { length, width, height } in cm, or null when it cannot be read reliably. */
export function parseDimensions(text) {
  if (!text || typeof text !== 'string') return null;
  const m = text.match(/(\d+(?:[.,]\d+)?)\s*(?:x|×|\*)\s*(\d+(?:[.,]\d+)?)\s*(?:x|×|\*)\s*(\d+(?:[.,]\d+)?)\s*(mm|cm)?/i);
  if (!m) return null;
  const f = (m[4] || '').toLowerCase() === 'mm' ? 0.1 : 1;
  const [length, width, height] = [m[1], m[2], m[3]].map((x) => Math.round(Number(x.replace(',', '.')) * f * 10) / 10);
  return length > 0 && width > 0 && height > 0 ? { length, width, height } : null;
}

const specsText = (specs) => Object.entries(specs || {}).filter(([, v]) => v !== null && v !== undefined && String(v).trim()).map(([k, v]) => `${k}: ${v}`).join('\n');

export function buildDescription(product) {
  const parts = [];
  if (product.description && product.description.trim()) parts.push(product.description.trim());
  const spec = specsText(product.specifications);
  if (spec) parts.push(`Spesifikasi:\n${spec}`);
  return parts.join('\n\n');
}

export function createTikTokExporter({ library, productRepo, config }) {
  const requireTemplates = () => {
    const templates = library.templates();
    if (!templates.length) throw new AppError(409, 'NO_TEMPLATES', `No TikTok Shop templates found. Put the Bothplatforms_*_template.xlsx files in ${library.dir}`);
    return templates;
  };

  return {
    categories() {
      const templates = requireTemplates();
      return {
        templates: templates.map((t) => ({ name: t.name, file: t.file, categoryCount: t.categories.size })),
        categories: templates.flatMap((t) => [...t.categories].map(([path, id]) => ({ path, id, template: t.name }))),
      };
    },

    requirements(categoryPath) {
      requireTemplates();
      const hit = library.categoryIndex().get(categoryPath);
      if (!hit) throw new AppError(404, 'UNKNOWN_CATEGORY', `Category "${categoryPath}" is not in any loaded template`);
      const { template: t } = hit;
      const shape = (p) => ({ key: p.key, label: p.label, options: p.options });
      return {
        category: categoryPath, template: t.name, id: hit.id,
        mandatory: t.mandatoryProperties(categoryPath).map(shape),
        optional: t.optionalProperties(categoryPath).map(shape),
        shippingInsurance: t.insurance,
      };
    },

    suggest(productIds) {
      requireTemplates();
      const paths = [...library.categoryIndex().keys()];
      return productIds.map((id) => {
        const p = productRepo.getById(id);
        return { productId: id, sku: p?.supplierSku ?? null, name: p?.name ?? null, category: p ? suggestCategory(p.name, paths) : null };
      });
    },

    /**
     * Builds the upload file(s). `items`: [{ productId, category, properties? }], `settings`:
     * { quantity, shippingInsurance, defaultWeightGrams?, defaultDimensions?, properties?, pricing: { packingFee, markupPct, marketplaceFeePct } }.
     * Throws EXPORT_INVALID with every problem found (nothing is silently guessed or dropped).
     */
    build({ items, settings }) {
      requireTemplates();
      const index = library.categoryIndex();
      const problems = [];
      const problem = (sku, field, message) => problems.push({ sku, field, message });
      const pr = settings.pricing;
      if (pr.markupPct < MARKUP_RANGE.min || pr.markupPct > MARKUP_RANGE.max) problem(null, 'pricing.markupPct', `must be between ${MARKUP_RANGE.min} and ${MARKUP_RANGE.max}`);

      const records = [];
      const byTemplate = new Map(); // template file -> { tpl, rows: [] }
      const seen = new Set();
      for (const item of items) {
        const p = productRepo.getById(item.productId);
        if (!p) { problem(null, 'productId', `Product ${item.productId} not found`); continue; }
        const sku = p.supplierSku;
        if (seen.has(p.id)) { problem(sku, 'productId', 'listed twice'); continue; }
        seen.add(p.id);
        const hit = index.get(item.category);
        if (!hit) { problem(sku, 'category', item.category ? `"${item.category}" is not a category in the loaded templates` : 'choose a TikTok Shop category'); continue; }
        const { template: tpl } = hit;

        if (p.availability === 'out_of_stock' || p.supplierStock === 0) problem(sku, 'stock', 'the supplier shows this product as out of stock');
        const name = p.name.trim();
        if (name.length < 25 || name.length > 255) problem(sku, 'product_name', `must be 25-255 characters (now ${name.length}); edit the name first`);
        const description = buildDescription(p);
        if (!description) problem(sku, 'product_description', 'no description or specifications were imported for this product');
        const images = (p.images || []).filter(httpUrl).slice(0, 9);
        if (!images.length) problem(sku, 'main_image', 'no usable https image was imported for this product');
        const weight = p.weight ?? settings.defaultWeightGrams;
        if (!(weight > 0)) problem(sku, 'parcel_weight', 'the supplier gave no weight; enter a default weight in grams');
        const dims = parseDimensions(p.dimensions) || settings.defaultDimensions || null;

        const eff = resolvePricingInput(pr, settings.rules, p, 'tiktok');
        const pricing = calculatePricing({ supplierPrice: p.supplierPrice, packingFee: eff.packingFee, markupPct: eff.markupPct, marketplaceFeePct: eff.marketplaceFeePct, additionalCosts: 0, roundUpTo: LISTING_PRICE_STEP });
        if (!(pricing.sellingPrice >= 100 && pricing.sellingPrice <= 700000000)) problem(sku, 'price', `selling price ${pricing.sellingPrice} is outside 100-700000000`);
        if (p.supplierSku.length > 100) problem(sku, 'seller_sku', 'SKU is longer than 100 characters');
        if (!tpl.insurance.includes(settings.shippingInsurance)) problem(sku, 'shipping_insurance', `must be one of: ${tpl.insurance.join(', ')}`);

        // Category-specific mandatory properties come from the template itself; the owner supplies the value.
        const props = new Map();
        for (const prop of tpl.mandatoryProperties(item.category)) {
          const v = item.properties?.[prop.key] ?? settings.properties?.[prop.key];
          if (v === undefined || v === null || String(v).trim() === '') { problem(sku, prop.key, `"${prop.label}" is required for ${item.category}`); continue; }
          if (prop.options && !prop.options.includes(String(v))) { problem(sku, prop.key, `"${prop.label}" must be one of: ${prop.options.join(', ')}`); continue; }
          props.set(prop.col, String(v));
        }
        for (const prop of tpl.optionalProperties(item.category)) {
          const v = item.properties?.[prop.key] ?? settings.properties?.[prop.key];
          if (v === undefined || v === null || String(v).trim() === '') continue;
          if (prop.options && !prop.options.includes(String(v))) { problem(sku, prop.key, `"${prop.label}" must be one of: ${prop.options.join(', ')}`); continue; }
          props.set(prop.col, String(v));
        }

        const c = tpl.colByKey;
        const row = new Map();
        const put = (key, value) => { if (c[key] && value !== undefined && value !== null && value !== '') row.set(c[key], value); };
        put('category', item.category);
        put('product_name', name);
        put('product_description', description);
        images.forEach((u, i) => put(i === 0 ? 'main_image' : `image_${i + 1}`, u.trim()));
        put('parcel_weight', Math.round(weight));
        if (dims) { put('parcel_length', dims.length); put('parcel_width', dims.width); put('parcel_height', dims.height); }
        put('price', pricing.sellingPrice);
        put('quantity', settings.quantity);
        put('seller_sku', p.supplierSku);
        put('shipping_insurance', settings.shippingInsurance);
        for (const [col, v] of props) row.set(col, v);

        records.push({ productId: p.id, category: item.category, sellingPrice: pricing.sellingPrice, supplierPrice: p.supplierPrice });
        if (!byTemplate.has(tpl.file)) byTemplate.set(tpl.file, { tpl, rows: [] });
        byTemplate.get(tpl.file).rows.push(row);
      }
      if (problems.length) throw new AppError(422, 'EXPORT_INVALID', `${problems.length} problem${problems.length > 1 ? 's' : ''} must be fixed before exporting`, { problems });
      if (!byTemplate.size) throw new AppError(400, 'NOTHING_TO_EXPORT', 'No products to export');

      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const files = [];
      for (const { tpl, rows } of byTemplate.values()) {
        if (rows.length > 1000) throw new AppError(400, 'TOO_MANY_ROWS', 'A template holds at most 1000 products per file');
        const wb = openWorkbook(tpl.buffer);
        const data = new Map(rows.map((r, i) => [FIRST_DATA_ROW + i, r]));
        writeCells(wb, 'Template', data);
        files.push({ name: `jaknot-tiktok_${tpl.name.replace(/[^\w&-]+/g, '-')}_${stamp}.xlsx`, buffer: saveWorkbook(wb), count: rows.length });
      }
      const total = files.reduce((n, f) => n + f.count, 0);
      if (files.length === 1) return { file: { name: files[0].name, mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: files[0].buffer }, summary: { files: 1, products: total }, records };
      return { file: { name: `jaknot-tiktok-export_${stamp}.zip`, mime: 'application/zip', buffer: writeZip(new Map(files.map((f) => [f.name, f.buffer]))) }, summary: { files: files.length, products: total }, records };
    },
  };
}
