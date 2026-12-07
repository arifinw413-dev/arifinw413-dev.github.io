/** Pure helpers for the TikTok Shop export status shown in the catalog. */

const fmtDate = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

export const TIKTOK_FILTERS = [
  { value: 'all', label: 'All TikTok Status' },
  { value: 'not_exported', label: 'Not Exported' },
  { value: 'exported', label: 'Exported (not confirmed live)' },
  { value: 'live', label: 'Live on TikTok' },
];

export const tiktokStatus = (product) => product?.tiktok?.status || 'not_exported';

/**
 * Status, label and warnings for one product. The app only knows that a file was generated and what the owner
 * confirmed; it cannot see TikTok itself, so "exported" never means "accepted".
 * Warnings compare today's supplier data with what was true when the file was made.
 */
export function describeTikTok(product) {
  const status = tiktokStatus(product);
  if (status === 'not_exported') return { status, label: null, warnings: [], costChange: 0, exportedPrice: null, exportedCost: null };
  const t = product.tiktok;
  const last = t.lastExport;
  const warnings = [];
  const costChange = last ? product.supplierPrice - last.supplierPrice : 0;
  if (costChange !== 0) warnings.push({ code: 'COST_CHANGED', tone: costChange > 0 ? 'warning' : 'info', costChange });
  if (product.availability === 'out_of_stock' || product.stock === 0) warnings.push({ code: 'SUPPLIER_OOS', tone: 'error' });
  const label = status === 'live'
    ? `Live on TikTok${t.liveAt ? ` ${fmtDate(t.liveAt)}` : ''}`
    : `Exported${last ? ` ${fmtDate(last.exportedAt)}` : ''}`;
  return { status, label, warnings, costChange, exportedPrice: last?.sellingPrice ?? null, exportedCost: last?.supplierPrice ?? null };
}
