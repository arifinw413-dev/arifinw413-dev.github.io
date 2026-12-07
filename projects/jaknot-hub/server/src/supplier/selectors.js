import fs from 'node:fs';

export function loadSelectors(file) {
  if (!fs.existsSync(file)) return { config: null, error: `Selectors file not found: ${file}` };
  try { return { config: JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch (e) { return { config: null, error: `Selectors file is not valid JSON: ${e.message}` }; }
}

/** Lists what is still missing before an import may run. Nothing is defaulted or guessed. */
export function missingSelectors(cfg) {
  if (!cfg) return ['selectors file'];
  const miss = [];
  const f = cfg.listing?.fields || {};
  if (cfg.listing?.jsonLd?.enabled) {
    // schema.org Product data on the page replaces card selectors. Items without name/price/SKU are skipped with a reason.
    if (detailEmpty(cfg)) miss.push('detail.* (detail.enabled is true but nothing is configured)');
    return miss;
  }
  if (!cfg.listing?.itemSelector) miss.push('listing.itemSelector');
  for (const k of ['name', 'price', 'url']) if (!f[k]?.selector) miss.push(`listing.fields.${k}.selector`);
  if (!f.sku?.selector && !cfg.listing?.skuFromUrlRegex) miss.push('listing.fields.sku.selector or listing.skuFromUrlRegex');
  if (detailEmpty(cfg)) miss.push('detail.* (detail.enabled is true but nothing is configured)');
  return miss;
}

function detailEmpty(cfg) {
  const d = cfg.detail;
  if (!d?.enabled) return false;
  const hasField = Object.values(d.fields || {}).some((v) => v && typeof v === 'object' && v.selector) || d.fields?.specRowSelector;
  return !(hasField || d.jsonLd?.enabled || (d.labelPairs || []).length);
}
