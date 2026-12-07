/** Dashboard mock figures. MOCK ONLY: nothing here is real sales data. */
const fmt = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d; };

export const dashboardRanges = {
  today: { dateLabel: fmt(new Date()), revenue: 8450000, revenueDelta: 12.4, netProfit: 1186000, pendingOrders: 5 },
  '7d': { dateLabel: `${fmt(daysAgo(6))} - ${fmt(new Date())}`, revenue: 52300000, revenueDelta: 8.1, netProfit: 7340000, pendingOrders: 5 },
  '30d': { dateLabel: `${fmt(daysAgo(29))} - ${fmt(new Date())}`, revenue: 214800000, revenueDelta: 15.7, netProfit: 30120000, pendingOrders: 5 },
};

/** Three distinct headline numbers: supplier SKUs (products.js) > my products > active listings. */
export const productMetrics = {
  totalProducts: 128,
  activeListings: 94,
  addedThisWeek: 12,
  catalogSyncedPct: 98,
};

const series = (labels, revenue, profitPct) => labels.map((label, i) => ({ label, revenue: revenue[i], profit: Math.round(revenue[i] * profitPct[i % profitPct.length]) }));

export const chartSeries = {
  '7d': series(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], [6200000, 7450000, 6900000, 8100000, 7600000, 9300000, 8450000], [0.135, 0.14, 0.138, 0.142, 0.14, 0.145, 0.14]),
  '30d': series(
    ['W1', 'W2', 'W3', 'W4', 'W5'],
    [41200000, 46800000, 43100000, 52300000, 31400000],
    [0.138, 0.14, 0.141, 0.14, 0.139],
  ),
  '90d': series(
    ['M1', 'M2', 'M3'],
    [168400000, 189700000, 214800000],
    [0.136, 0.139, 0.14],
  ),
};

/** Supplier cost changes. The selling price is always recalculated by the shared pricing engine. */
export const priceChanges = [
  { sku: 'JKN-BAS-3715', oldCost: 72000, newCost: 79000 },
  { sku: 'JKN-LOG-3301', oldCost: 229000, newCost: 215000 },
  { sku: 'JKN-UGR-3702', oldCost: 118000, newCost: 129000 },
];

export const recentOrders = [
  { id: '#ORD-2411-0187', shopeeId: '2411240A7KQ3', status: 'needs_checkout', product: 'Baseus 7-in-1 USB-C Hub 4K HDMI', customer: 'Rina A.', city: 'Bandung', total: 389500, profit: 61200, time: '6m ago' },
  { id: '#ORD-2411-0186', shopeeId: '2411240A5TP9', status: 'needs_checkout', product: 'Logitech M331 Silent Plus Wireless Mouse', customer: 'Budi S.', city: 'Surabaya', total: 289000, profit: 46800, time: '19m ago' },
  { id: '#ORD-2411-0183', shopeeId: '2411240A1ZM4', status: 'processing', product: 'TP-Link Archer C6 AC1200 Dual Band Router', customer: 'Dewi P.', city: 'Jakarta Selatan', total: 512000, profit: 84300, note: 'Supplier order simulated', action: 'Awaiting Resi' },
  { id: '#ORD-2411-0179', shopeeId: '2411230Z8HN2', status: 'shipped', product: 'Baseus USB-C to USB-C 100W Cable 2m', customer: 'Agus W.', city: 'Medan', total: 118500, profit: 19600, courier: 'J&T Express', tracking: 'JP0012345678' },
  { id: '#ORD-2411-0171', shopeeId: '2411220Y4CB6', status: 'completed', product: 'UGREEN HDMI to VGA Converter with Audio', customer: 'Sari M.', city: 'Semarang', total: 176500, profit: 29100, note: 'Delivered and rated 5 stars', time: '2d ago' },
];
