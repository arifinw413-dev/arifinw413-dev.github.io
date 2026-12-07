/** Export status per marketplace ('tiktok' | 'shopee'), built on the TikTok helper so the rules stay identical. */
import { describeTikTok } from './tiktok.js';

export const exportStatus = (product, marketplace) => product?.[marketplace]?.status || 'not_exported';

export function describeExport(product, marketplace) {
  const d = describeTikTok({ ...product, tiktok: product?.[marketplace] ?? null });
  if (marketplace === 'tiktok' || d.status === 'not_exported') return d;
  return { ...d, label: d.label.replace('Live on TikTok', 'Live') };
}
