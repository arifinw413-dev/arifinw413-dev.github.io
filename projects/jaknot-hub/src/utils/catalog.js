import { tiktokStatus } from './tiktok.js';
/** Pure catalog helpers: stock status, filtering, sorting, pagination. */

export const LOW_STOCK_THRESHOLD = 10;

export const CATEGORIES = [
  'All Categories',
  'Computer Accessories',
  'Gaming Gear',
  'Gadget Accessories',
  'Networking',
  'Cables & Converters',
  'Storage Hardware',
  'Audio',
];

export const STOCK_FILTERS = [
  { value: 'all', label: 'All Stock' },
  { value: 'in', label: 'In Stock Only' },
  { value: 'low', label: 'Low Stock' },
  { value: 'out', label: 'Out of Stock' },
];

export const PROFIT_FILTERS = [
  { value: 0, label: 'Any Profit' },
  { value: 20000, label: 'Min Rp20.000' },
  { value: 50000, label: 'Min Rp50.000' },
  { value: 100000, label: 'Min Rp100.000' },
];

export const SORT_OPTIONS = [
  { value: 'profit-desc', label: 'Highest Profit' },
  { value: 'price-asc', label: 'Lowest Price' },
  { value: 'price-desc', label: 'Highest Price' },
  { value: 'stock-desc', label: 'Most Stock' },
  { value: 'name-asc', label: 'Name A-Z' },
];

/**
 * 'out' | 'low' | 'in' | 'unknown'.
 * Live supplier data only says in/out of stock (quantity unknown = null); never treat null as zero.
 */
export function getStockStatus(stock, availability) {
  if (availability === 'out_of_stock' || (typeof stock === 'number' && stock <= 0)) return 'out';
  if (stock === null || stock === undefined) return availability === 'in_stock' ? 'in' : 'unknown';
  if (stock <= LOW_STOCK_THRESHOLD) return 'low';
  return 'in';
}

/** Human text for a product's stock: { status, label, foot }. */
export function describeStock(product) {
  const status = getStockStatus(product.stock, product.availability);
  const n = product.stock;
  if (status === 'out') return { status, label: 'Out of stock', foot: 'Out of stock' };
  if (status === 'low') return { status, label: `${n} units (Low stock)`, foot: `${n} units left` };
  if (status === 'unknown') return { status, label: 'Stock unknown', foot: 'Stock unknown' };
  return typeof n === 'number' ? { status, label: `${n} units`, foot: `${n} in JKT` } : { status, label: 'In stock', foot: 'In stock' };
}

/**
 * Which listing state counts for a product. The "draft"/"published_demo" states only come from the in-browser demo
 * (a fake Shopee import). With the real backend there is no Shopee connection, so they must never lock a product:
 * it stays selectable so that a TikTok Shop or Shopee file can be exported for it at any time.
 */
export function effectiveListing(product, overrides, mode) {
  return mode === 'live' ? product.shopeeStatus : (overrides?.[product.sku] || product.shopeeStatus);
}

/** `listing`: effective Shopee state: 'not_listed' | 'draft' | 'listed' | 'published_demo' */
export function getImportState(product, listing) {
  if (listing === 'listed') return 'active';
  if (listing === 'published_demo') return 'published_demo';
  if (listing === 'draft') return 'draft';
  if (getStockStatus(product.stock, product.availability) === 'out') return 'supplier_oos';
  return 'ready';
}

export const isSelectable = (importState) => importState === 'ready';

/** rows: [{ product, pricing, listing, importState, stockStatus }] */
export function filterRows(
  rows,
  { query = '', category = 'All Categories', stock = 'all', minProfit = 0, tiktok = 'all' } = {},
) {
  const q = query.trim().toLowerCase();
  return rows.filter(({ product, pricing, stockStatus }) => {
    if (q && !`${product.name} ${product.sku} ${product.brand}`.toLowerCase().includes(q)) return false;
    if (category !== 'All Categories' && product.category !== category) return false;
    if (stock !== 'all' && stockStatus !== stock) return false;
    if (minProfit > 0 && pricing.netProfit < minProfit) return false;
    if (tiktok !== 'all' && tiktokStatus(product) !== tiktok) return false;
    return true;
  });
}

export function sortRows(rows, sortKey = 'profit-desc') {
  const by = {
    'profit-desc': (a, b) => b.pricing.netProfit - a.pricing.netProfit,
    'price-asc': (a, b) => a.pricing.sellingPrice - b.pricing.sellingPrice,
    'price-desc': (a, b) => b.pricing.sellingPrice - a.pricing.sellingPrice,
    'stock-desc': (a, b) => (b.product.stock ?? -1) - (a.product.stock ?? -1),
    'name-asc': (a, b) => a.product.name.localeCompare(b.product.name),
  };
  return [...rows].sort(by[sortKey] || by['profit-desc']);
}

export function paginate(items, page, pageSize) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  const start = (current - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), page: current, totalPages, total: items.length };
}

/** [1, 2, 3, '...', 9] style page list. */
export function getPageNumbers(current, total) {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  const sorted = [...new Set([1, total, current - 1, current, current + 1])]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push('...');
    out.push(p);
  });
  return out;
}

export const LISTING_STATUS = {
  not_listed: { label: 'Not Listed', tone: 'neutral' },
  draft: { label: 'Draft Ready', tone: 'warning' },
  published_demo: { label: 'Published (Demo)', tone: 'demo' },
  listed: { label: 'Active on Shopee', tone: 'success' },
};
