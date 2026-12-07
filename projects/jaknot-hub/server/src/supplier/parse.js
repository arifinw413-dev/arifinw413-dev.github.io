/** Parsers for text scraped from pages. Pure functions, unit tested. */

/** "Rp 1.250.000", "Rp1.250.000,-", "IDR 99.000", "1,250,000" -> 1250000 (whole Rupiah) or null. */
export function parseRupiah(text) {
  if (text == null) return null;
  const s = String(text).replace(/\u00a0/g, ' ');
  // Prefer the number after a currency marker, else the first number-like token.
  const m = s.match(/(?:rp\.?|idr)\s*(\d[\d.,]*)/i) || s.match(/(\d[\d.,]*)/);
  if (!m) return null;
  const tok = m[1].replace(/[.,]+$/, '');
  let intPart;
  if (/^\d+$/.test(tok) || /^\d{1,3}([.,]\d{3})+$/.test(tok)) intPart = tok; // 125000 | 1.250.000 | 1,250,000
  else if (/^\d+[.,]\d{1,2}$/.test(tok)) intPart = tok.split(/[.,]/)[0]; // 99.5 -> 99 (sen are dropped)
  else if (/^\d{1,3}([.,]\d{3})+[.,]\d{1,2}$/.test(tok)) intPart = tok.replace(/[.,]\d{1,2}$/, ''); // 1.250.000,50
  else return null;
  const v = Number(intPart.replace(/[.,]/g, ''));
  return Number.isSafeInteger(v) ? v : null;
}

/** "Stok: 12", "12 pcs", "Tersedia" -> number | 0 for out-of-stock wording | null when unknown. */
export function parseStock(text) {
  if (text == null) return null;
  const s = String(text).toLowerCase();
  if (/(habis|kosong|sold\s*out|out\s*of\s*stock|tidak\s*tersedia)/.test(s)) return 0;
  const m = s.match(/(\d[\d.,]*)/);
  if (m) { const v = Number(m[1].replace(/[.,]/g, '')); return Number.isSafeInteger(v) ? v : null; }
  return null;
}

/** "1.2 kg", "250 g", "250 gram", "0,5kg" -> grams (integer) | null. */
export function parseWeightGrams(text) {
  if (text == null) return null;
  const m = String(text).toLowerCase().replace(',', '.').match(/(\d+(?:\.\d+)?)\s*(kg|kilogram|gr|gram|g)\b/);
  if (!m) return null;
  const grams = m[2].startsWith('k') ? Number(m[1]) * 1000 : Number(m[1]);
  return Number.isFinite(grams) ? Math.round(grams) : null;
}

/** 'in_stock' | 'out_of_stock' | null (unknown). Never guesses from missing data. */
export function deriveAvailability(stockText, stockNumber) {
  const t = String(stockText ?? '').toLowerCase();
  if (stockNumber === 0 || /(habis|kosong|sold\s*out|out\s*of\s*stock|tidak\s*tersedia)/.test(t)) return 'out_of_stock';
  if ((stockNumber ?? 0) > 0 || /(in\s*stock|tersedia|ready)/.test(t)) return 'in_stock';
  return null;
}

export function cleanText(text, max = 5000) {
  if (text == null) return null;
  const t = String(text).replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
  return t ? t.slice(0, max) : null;
}

/** Derive the supplier SKU: explicit value first, else a regex capture from the product URL. Never invents one. */
export function deriveSku({ sku, url }, skuFromUrlRegex) {
  const direct = cleanText(sku, 100);
  if (direct) return direct;
  if (skuFromUrlRegex && url) {
    try {
      const m = new URL(url).pathname.match(new RegExp(skuFromUrlRegex));
      if (m && (m[1] || m[0])) return m[1] || m[0];
    } catch { /* invalid regex or URL: no SKU */ }
  }
  return null;
}

/**
 * Swaps a path segment in image URLs (e.g. the supplier serves /thumbnail/ in galleries and /original/ for zoom).
 * Only URLs that contain the segment are changed; order and duplicates are handled by the caller.
 */
export function rewriteImageUrls(images, rule) {
  if (!Array.isArray(images)) return images;
  if (!rule || typeof rule.from !== 'string' || !rule.from || typeof rule.to !== 'string') return images;
  return images.map((u) => (typeof u === 'string' && u.includes(rule.from) ? u.replace(rule.from, rule.to) : u));
}

/** Turns raw scraped strings into a validated product, or returns { error }. */
export function normalizeScraped(raw, { skuFromUrlRegex, category } = {}) {
  const name = cleanText(raw.name, 300);
  const price = parseRupiah(raw.price);
  const sku = deriveSku({ sku: raw.sku, url: raw.url }, skuFromUrlRegex);
  const problems = [];
  if (!name) problems.push('missing name');
  if (price === null) problems.push(`unreadable price (${JSON.stringify(String(raw.price ?? '').slice(0, 40))})`);
  if (!sku) problems.push('missing supplier SKU');
  if (problems.length) return { error: problems.join(', ') };
  const images = [...new Set((raw.images || []).filter(Boolean))].slice(0, 12);
  const stock = parseStock(raw.stock);
  return {
    product: {
      supplierSku: sku, name, supplierPrice: price,
      supplierStock: stock, availability: deriveAvailability(raw.stock, stock),
      brand: cleanText(raw.brand, 100), category: category ?? cleanText(raw.category, 100),
      description: cleanText(raw.description, 8000), images,
      specifications: raw.specifications && typeof raw.specifications === 'object' ? raw.specifications : {},
      weight: parseWeightGrams(raw.weight), dimensions: cleanText(raw.dimensions, 100),
      supplierUrl: raw.url || null,
    },
  };
}

const UNIT = { GRM: 'g', KGM: 'kg' };
const asText = (v) => (v == null ? undefined : typeof v === 'object' ? v.name ?? v['@id'] : String(v));

/** Maps a schema.org Product (as found in JSON-LD) to the raw item shape the importer expects. */
export function mapJsonLdProduct(p) {
  if (!p || typeof p !== 'object') return {};
  const offer = [].concat(p.offers || [])[0] || {};
  const price = offer.price ?? offer.lowPrice;
  const avail = String(offer.availability || '');
  const w = p.weight;
  const weight = w == null ? undefined : typeof w === 'object' ? `${w.value ?? ''} ${w.unitText || UNIT[w.unitCode] || w.unitCode || ''}`.trim() : String(w);
  const images = [].concat(p.image || []).map((i) => (typeof i === 'string' ? i : i?.url || i?.['@id'])).filter(Boolean);
  return {
    name: p.name,
    price: price == null ? undefined : String(price),
    url: p.url || p['@id'],
    images,
    sku: asText(p.sku) ?? asText(p.mpn) ?? asText(p.productID),
    brand: asText(p.brand),
    category: typeof p.category === 'string' ? p.category : undefined,
    description: p.description,
    weight,
    stock: /OutOfStock|SoldOut|Discontinued/i.test(avail) ? 'out of stock' : /InStock|LimitedAvailability|OnlineOnly/i.test(avail) ? 'in stock' : undefined,
  };
}
