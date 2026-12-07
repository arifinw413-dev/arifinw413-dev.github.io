import { calculatePricing, MARKUP_RANGE, LISTING_PRICE_STEP } from '../../../shared/pricing.js';
import { MAX_TIKTOK_IMAGES } from '../../../shared/images.js';
import { resolvePricingInput } from '../../../shared/pricingRules.js';
import { AppError } from '../lib/errors.js';
import { writeCells, saveWorkbook, openWorkbook } from './xlsx.js';
import { SHOPEE_FIRST_ROW } from './shopeeTemplate.js';
import { buildDescription, parseDimensions } from './tiktokExport.js';

/** Product name -> Shopee category code. Suggestions only; the owner confirms them (or lets Shopee suggest). */
const RULES = [
  [/mouse ?pad|alas mouse/i, '101996'], [/\bmouse\b/i, '101998'], [/keyboard/i, '101999'], [/webcam/i, '101988'],
  [/usb[- ]?hub|\bhub\b|card reader/i, '101987'], [/cooling pad|bantalan pendingin|cooler pad/i, '101990'],
  [/router|modem/i, '101968'], [/repeater|extender/i, '101969'], [/\blan\b|ethernet|rj-?45/i, '101973'],
  [/\bssd\b/i, '101962'], [/flash ?disk|flash ?drive/i, '101964'], [/hard ?disk|\bhdd\b/i, '101961'],
  [/\bmic\b|microphone|mikrofon/i, '100580'], [/headphone|earphone|earbud|headset|\btws\b/i, '100578'],
  [/blender|juicer/i, '100193'], [/mixer|pengaduk/i, '100195'], [/kompor|hot ?plate/i, '100197'],
  [/charger|adaptor|adapter/i, '100482'], [/kabel|cable/i, '100481'],
];

export function suggestShopeeCategory(name, categories) {
  for (const [re, code] of RULES) if (re.test(name) && categories.has(code)) return code;
  return null;
}

const httpUrl = (u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim());
export const SHOPEE_MAX_IMAGES = 9; // cover + 8
export const CHANNEL_VALUES = ['Aktif', 'Tidak Aktif'];

export function createShopeeExporter({ library, productRepo }) {
  const need = () => {
    const tpl = library.template();
    if (!tpl) throw new AppError(409, 'NO_TEMPLATES', `No Shopee template found. Put Shopee_mass_upload_*_template.xlsx in ${library.dir}`);
    return tpl;
  };

  return {
    categories() {
      const tpl = need();
      return {
        template: tpl.file,
        channels: tpl.channels.map(({ id, label }) => ({ id, label })),
        categories: [...tpl.categories].map(([code, path]) => ({ code, path })),
      };
    },
    suggest(productIds) {
      const tpl = need();
      return productIds.map((id) => {
        const p = productRepo.getById(id);
        return { productId: id, sku: p?.supplierSku ?? null, name: p?.name ?? null, category: p ? suggestShopeeCategory(p.name, tpl.categories) : null };
      });
    },

    /**
     * items: [{ productId, category }] where category is a Shopee code or '' (Shopee then suggests one itself).
     * settings: { quantity, defaultWeightGrams?, weightUnit, channels: { [id]: 'Aktif'|'Tidak Aktif' }, defaultDimensions?, pricing }.
     */
    build({ items, settings }) {
      const tpl = need();
      const problems = [];
      const problem = (sku, field, message) => problems.push({ sku, field, message });
      const pr = settings.pricing;
      if (pr.markupPct < MARKUP_RANGE.min || pr.markupPct > MARKUP_RANGE.max) problem(null, 'pricing.markupPct', `must be between ${MARKUP_RANGE.min} and ${MARKUP_RANGE.max}`);
      for (const ch of tpl.channels) {
        if (!CHANNEL_VALUES.includes(settings.channels?.[ch.id])) problem(null, `channel_id.${ch.id}`, `Choose Aktif or Tidak Aktif for the shipping channel "${ch.label}" in Settings (only you know which ones your shop offers)`);
      }
      if (tpl.channels.length && tpl.channels.every((ch) => settings.channels?.[ch.id] === 'Tidak Aktif')) problem(null, 'channels', 'Turn on at least one shipping channel in Settings');
      if (!['gram', 'kg'].includes(settings.weightUnit)) problem(null, 'weightUnit', 'must be gram or kg');

      const rows = []; const records = []; const seen = new Set();
      for (const item of items) {
        const p = productRepo.getById(item.productId);
        if (!p) { problem(null, 'productId', `Product ${item.productId} not found`); continue; }
        const sku = p.supplierSku;
        if (seen.has(p.id)) { problem(sku, 'productId', 'listed twice'); continue; }
        seen.add(p.id);
        const code = item.category ? String(item.category) : '';
        if (code && !tpl.categories.has(code)) problem(sku, 'category', `"${code}" is not a category code in the Shopee template`);

        if (p.availability === 'out_of_stock' || p.supplierStock === 0) problem(sku, 'stock', 'the supplier shows this product as out of stock');
        const name = p.name.trim();
        if (name.length < 5 || name.length > 255) problem(sku, 'ps_product_name', `must be 5-255 characters (now ${name.length})`);
        const description = buildDescription(p);
        if (description.length < 20) problem(sku, 'ps_product_description', description ? `must be at least 20 characters (now ${description.length}); add more detail to the product first` : 'no description or specifications were imported for this product');
        if (description.length > 3000) problem(sku, 'ps_product_description', `must be at most 3000 characters (now ${description.length})`);
        const images = (p.images || []).filter(httpUrl).slice(0, SHOPEE_MAX_IMAGES);
        if (!images.length) problem(sku, 'ps_item_cover_image', 'no usable https image was imported for this product');
        const grams = p.weight ?? settings.defaultWeightGrams;
        if (!(grams > 0)) problem(sku, 'ps_weight', 'the supplier gave no weight; enter a default weight in Settings');
        const dims = parseDimensions(p.dimensions) || settings.defaultDimensions || null;

        const eff = resolvePricingInput(pr, settings.rules, p, 'shopee');
        const pricing = calculatePricing({ supplierPrice: p.supplierPrice, packingFee: eff.packingFee, markupPct: eff.markupPct, marketplaceFeePct: eff.marketplaceFeePct, additionalCosts: 0, roundUpTo: LISTING_PRICE_STEP });
        if (!(pricing.sellingPrice >= 99 && pricing.sellingPrice <= 150000000)) problem(sku, 'ps_price', `selling price ${pricing.sellingPrice} is outside 99-150000000`);
        if (!Number.isInteger(settings.quantity) || settings.quantity < 0 || settings.quantity > 10000000) problem(sku, 'ps_stock', 'stock must be 0-10000000');
        if (sku.length > 100) problem(sku, 'ps_sku_parent_short', 'SKU is longer than 100 characters');

        const c = tpl.colByKey;
        const row = new Map();
        const put = (key, value) => { if (c[key] && value !== undefined && value !== null && value !== '') row.set(c[key], value); };
        put('ps_category', code);
        put('ps_product_name', name);
        put('ps_product_description', description);
        put('ps_sku_parent_short', sku);
        put('ps_price', pricing.sellingPrice);
        put('ps_stock', settings.quantity);
        images.forEach((u, i) => put(i === 0 ? 'ps_item_cover_image' : `ps_item_image_${i}`, u.trim()));
        put('ps_weight', settings.weightUnit === 'kg' ? Math.round(grams) / 1000 : Math.round(grams));
        if (dims) { put('ps_length', dims.length); put('ps_width', dims.width); put('ps_height', dims.height); }
        for (const ch of tpl.channels) row.set(ch.col, settings.channels?.[ch.id]);
        rows.push(row);
        records.push({ productId: p.id, category: code ? `${code} ${tpl.categories.get(code)}` : 'Shopee suggests', sellingPrice: pricing.sellingPrice, supplierPrice: p.supplierPrice });
      }
      if (problems.length) throw new AppError(422, 'EXPORT_INVALID', `${problems.length} problem${problems.length > 1 ? 's' : ''} must be fixed before exporting`, { problems });
      if (!rows.length) throw new AppError(400, 'NOTHING_TO_EXPORT', 'No products to export');
      if (rows.length > 1000) throw new AppError(400, 'TOO_MANY_ROWS', 'Shopee mass upload accepts at most 1000 products per file');

      const wb = openWorkbook(tpl.buffer);
      writeCells(wb, 'Template', new Map(rows.map((r, i) => [SHOPEE_FIRST_ROW + i, r])));
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      return {
        file: { name: `jaknot-shopee_${stamp}.xlsx`, mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: saveWorkbook(wb) },
        summary: { files: 1, products: rows.length }, records,
      };
    },
  };
}
export { MAX_TIKTOK_IMAGES };
