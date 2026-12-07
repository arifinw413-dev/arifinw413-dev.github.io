/**
 * Builds the compact, READ-ONLY data context the AI may use for claims about the owner's real catalog.
 * Only existing repository methods are used. Supplier text is cleaned and shortened: it is data, never instructions.
 */
export const MAX_SAMPLE_PRODUCTS = 8;
const MAX_CONTEXT_CHARS = 3500;

const STOP = new Set(['harga', 'produk', 'product', 'margin', 'analisis', 'katalog', 'stok', 'jual', 'shopee', 'tiktok', 'tokopedia', 'bagaimana', 'strategi', 'yang', 'dengan', 'untuk', 'saya', 'apakah', 'berapa', 'tolong', 'bantu', 'semua', 'cara', 'bisnis', 'dropship', 'supplier', 'listing', 'toko', 'menentukan', 'memilih', 'potensial', 'mulai', 'dari', 'pada', 'itu', 'ini', 'apa', 'ada', 'bisa', 'lebih', 'paling', 'murah', 'mahal', 'rekomendasi', 'jelaskan', 'fee', 'biaya', 'markup', 'jaknot', 'memulai', 'memulainya', 'tentang', 'sebaiknya', 'seharusnya', 'langkah', 'tips', 'saran', 'contoh', 'buat', 'membuat', 'melakukan', 'mengatur', 'menjual', 'berjualan', 'penjualan']);
const OVERVIEW_WORDS = /(katalog|analisis|analisa|produk saya|ringkas|rangkum|semua produk|rekomendasi|margin|paling (murah|mahal)|stok|kategori|ekspor|export)/i;

/** Strips control characters / markup-like fences, collapses whitespace and shortens supplier-provided text. */
export function clean(text, max) {
  const t = String(text ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/[`<>{}]/g, '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

const compactProduct = (p) => ({
  sku: clean(p.supplierSku, 40),
  nama: clean(p.name, 80),
  merek: clean(p.brand, 30) || null,
  kategori: clean(p.category, 40) || null,
  harga_modal: p.supplierPrice,
  ketersediaan: p.availability === 'in_stock' ? 'tersedia' : p.availability === 'out_of_stock' ? 'habis' : 'tidak diketahui',
  stok_jumlah: p.supplierStock ?? null, // null = jumlah tidak diketahui
  ekspor: { tiktok: p.tiktok?.status ?? 'not_exported', shopee: p.shopee?.status ?? 'not_exported' },
});

/** Words from the question that could be a SKU / brand / product name. */
export function searchTokens(message) {
  const seen = new Set();
  for (const raw of String(message).match(/[A-Za-z0-9][A-Za-z0-9._-]{2,39}/g) || []) {
    const t = raw.toLowerCase();
    if (t.length >= 4 && !STOP.has(t)) seen.add(t);
  }
  return [...seen].slice(0, 6);
}

export function buildBusinessContext({ productRepo, settingsRepo, message = '', now = new Date() }) {
  const stats = productRepo.stats();
  const notes = [
    'Tidak ada data penjualan, pesanan, omzet, atau profit aktual di JAKNOT HUB. Jangan mengarangnya.',
    'API Shopee/TikTok Shop tidak terhubung. Produk diunggah lewat file Excel mass upload hasil ekspor JAKNOT HUB.',
    'Angka di halaman Dashboard adalah contoh (mock), bukan data bisnis.',
  ];
  const pricing = settingsRepo ? { biaya_packing: settingsRepo.pricingFor('tiktok').packingFee, tiktok: shortPricing(settingsRepo.pricingFor('tiktok')), shopee: shortPricing(settingsRepo.pricingFor('shopee')) } : null;

  if (stats.total === 0) {
    const ctx = { tanggal: now.toISOString().slice(0, 10), produk: { tersedia: false, jumlah_total: 0, pesan: 'BELUM ADA produk di database. Tidak ada data untuk analisis produk, harga, stok, atau margin. Sarankan pengguna mengimpor produk dari supplier lebih dulu.' }, pengaturan_harga_pengguna: pricing, catatan: notes };
    return { context: JSON.stringify(ctx), dataStatus: { productCount: 0, empty: true, sampleCount: 0 } };
  }

  const categories = productRepo.categories().slice(0, 10).map((c) => ({ nama: clean(c.name, 40), jumlah: c.productCount }));
  const cheapest = productRepo.list({ sort: 'price-asc', pageSize: 1 }).items[0];
  const priciest = productRepo.list({ sort: 'price-desc', pageSize: 1 }).items[0];

  // Products named in the question first; otherwise a small overview sample if the question is about the catalog.
  const picked = new Map();
  for (const token of searchTokens(message)) {
    for (const p of productRepo.list({ search: token, pageSize: 3 }).items) if (picked.size < MAX_SAMPLE_PRODUCTS) picked.set(p.id, p);
  }
  let sampleKind = picked.size ? 'produk yang disebut dalam pertanyaan' : null;
  if (!picked.size && OVERVIEW_WORDS.test(message)) {
    for (const p of productRepo.list({ sort: 'price-asc', pageSize: 4 }).items) picked.set(p.id, p);
    for (const p of productRepo.list({ sort: 'price-desc', pageSize: 4 }).items) picked.set(p.id, p);
    sampleKind = 'contoh: 4 termurah dan 4 termahal (bukan seluruh katalog)';
  }
  let sample = [...picked.values()].slice(0, MAX_SAMPLE_PRODUCTS).map(compactProduct);

  const build = (rows) => JSON.stringify({
    tanggal: now.toISOString().slice(0, 10),
    produk: { tersedia: true, jumlah_total: stats.total, stok_tersedia: stats.inStock, stok_habis: stats.outOfStock, ditambahkan_hari_ini: stats.addedToday, sinkronisasi_terakhir: stats.lastSyncedAt, harga_modal_termurah: cheapest?.supplierPrice ?? null, harga_modal_termahal: priciest?.supplierPrice ?? null },
    kategori_teratas: categories,
    ...(rows.length ? { contoh_produk: { keterangan: sampleKind, daftar: rows } } : {}),
    pengaturan_harga_pengguna: pricing,
    catatan: notes,
  });
  let context = build(sample);
  while (context.length > MAX_CONTEXT_CHARS && sample.length) { sample = sample.slice(0, -1); context = build(sample); }
  return { context, dataStatus: { productCount: stats.total, empty: false, sampleCount: sample.length } };
}

const shortPricing = (p) => ({ markup_pct: p.markupPct, fee_marketplace_pct: p.marketplaceFeePct });
