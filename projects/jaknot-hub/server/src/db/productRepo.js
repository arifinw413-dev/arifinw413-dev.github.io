import { effectiveImages, normalizePrefs } from '../../../shared/images.js';

const nowIso = () => new Date().toISOString();
const json = (v, d) => { try { return JSON.parse(v); } catch { return d; } };

export function toProduct(r) {
  if (!r) return null;
  const allImages = json(r.images_json, []);
  const imagePrefs = normalizePrefs(allImages, json(r.image_prefs_json, null));
  return {
    id: r.id,
    supplierSku: r.supplier_sku,
    name: r.name,
    brand: r.brand,
    category: r.category,
    supplierPrice: r.supplier_price,
    supplierStock: r.supplier_stock, // null = quantity unknown
    availability: r.availability, // 'in_stock' | 'out_of_stock' | null
    description: r.description,
    images: effectiveImages(allImages, imagePrefs), // what is used (export, thumbnails): supplier gallery minus hidden, main first
    allImages, // the supplier's gallery as imported
    imagePrefs,
    specifications: json(r.specifications_json, {}),
    weight: r.weight_grams, // grams
    dimensions: r.dimensions,
    supplierUrl: r.supplier_url,
    lastSyncedAt: r.last_synced_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

/** TikTok export status of a product: not_exported -> exported (file generated) -> live (owner confirmed). */
export function toExportInfo(liveAt, count, last) {
  return {
    status: liveAt ? 'live' : count ? 'exported' : 'not_exported',
    liveAt: liveAt || null,
    exportCount: count || 0,
    lastExport: last ? {
      exportedAt: last.exported_at, category: last.category, sellingPrice: last.selling_price,
      supplierPrice: last.supplier_price, fileName: last.file_name,
    } : null,
  };
}

export const toTikTokInfo = toExportInfo;

export const MARKETPLACES = ['tiktok', 'shopee'];
const LIVE_COLUMN = { tiktok: 'tiktok_live_at', shopee: 'shopee_live_at' };

const SORTS = {
  newest: 'updated_at DESC, id DESC',
  'name-asc': 'name COLLATE NOCASE ASC',
  'price-asc': 'supplier_price ASC, id ASC',
  'price-desc': 'supplier_price DESC, id ASC',
  'stock-desc': 'COALESCE(supplier_stock, -1) DESC, id ASC',
};
export const SORT_KEYS = Object.keys(SORTS);
const likeEscape = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export function createProductRepo(db) {
  const tx = (fn) => {
    db.exec('BEGIN');
    try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
  };

  /** Adds `tiktok` and `shopee` (export status + last export of each) to products, with three queries for the whole list. */
  const withMarketplaces = (products) => {
    if (!products.length) return products;
    const ids = products.map((p) => p.id);
    const marks = ids.map(() => '?').join(',');
    const agg = db.prepare(`SELECT product_id AS id, marketplace AS mp, COUNT(*) AS n, MAX(id) AS lastId FROM product_exports WHERE product_id IN (${marks}) GROUP BY product_id, marketplace`).all(...ids);
    const lastRows = agg.length ? new Map(db.prepare(`SELECT * FROM product_exports WHERE id IN (${agg.map(() => '?').join(',')})`).all(...agg.map((r) => r.lastId)).map((r) => [r.id, r])) : new Map();
    const stats = new Map(); // `${id}:${marketplace}` -> { n, last }
    for (const r of agg) stats.set(`${r.id}:${r.mp}`, { n: r.n, last: lastRows.get(r.lastId) });
    const live = new Map(db.prepare(`SELECT id, tiktok_live_at AS tiktok, shopee_live_at AS shopee FROM products WHERE id IN (${marks})`).all(...ids).map((r) => [r.id, r]));
    return products.map((p) => {
      const out = { ...p };
      for (const mp of MARKETPLACES) { const st = stats.get(`${p.id}:${mp}`); out[mp] = toExportInfo(live.get(p.id)?.[mp], st?.n, st?.last); }
      return out;
    });
  };

  const setLive = (id, marketplace, live, { now = nowIso() } = {}) => {
    const col = LIVE_COLUMN[marketplace];
    if (!col) throw new Error(`Unknown marketplace: ${marketplace}`);
    return db.prepare(`UPDATE products SET ${col} = ? WHERE id = ?`).run(live ? now : null, id).changes > 0;
  };

  return {
    /**
     * Insert or update by supplier SKU. History is appended only when price/stock changed
     * (or on first sighting). Returns { status: 'created'|'updated'|'unchanged', product }.
     */
    upsert(p, { now = nowIso() } = {}) {
      return tx(() => {
        const existing = db.prepare('SELECT * FROM products WHERE supplier_sku = ?').get(p.supplierSku);
        const row = {
          name: p.name, brand: p.brand ?? null, category: p.category ?? null,
          price: p.supplierPrice, stock: p.supplierStock ?? null, availability: p.availability ?? null,
          description: p.description ?? null, images: JSON.stringify(p.images ?? []),
          specs: JSON.stringify(p.specifications ?? {}), weight: p.weight ?? null,
          dimensions: p.dimensions ?? null, url: p.supplierUrl ?? null,
        };
        if (!existing) {
          const res = db.prepare(`INSERT INTO products (supplier_sku, name, brand, category, supplier_price, supplier_stock,
            description, images_json, specifications_json, weight_grams, dimensions, supplier_url, last_synced_at, created_at, updated_at, availability)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(p.supplierSku, row.name, row.brand, row.category, row.price, row.stock,
            row.description, row.images, row.specs, row.weight, row.dimensions, row.url, now, now, now, row.availability);
          const id = Number(res.lastInsertRowid);
          db.prepare('INSERT INTO product_history (product_id, supplier_price, supplier_stock, recorded_at) VALUES (?,?,?,?)').run(id, row.price, row.stock, now);
          return { status: 'created', product: toProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(id)) };
        }

        // Keep richer data: a listing-only re-import must not blank out details gathered earlier.
        const keep = (next, prev) => (next === null || next === undefined || next === '' ? prev : next);
        const merged = {
          name: row.name, brand: keep(row.brand, existing.brand), category: keep(row.category, existing.category),
          description: keep(row.description, existing.description),
          images: p.images?.length ? row.images : existing.images_json,
          specs: p.specifications && Object.keys(p.specifications).length ? row.specs : existing.specifications_json,
          weight: keep(row.weight, existing.weight_grams), dimensions: keep(row.dimensions, existing.dimensions),
          url: keep(row.url, existing.supplier_url),
          stock: row.stock === null && row.availability === null ? existing.supplier_stock : row.stock,
          availability: keep(row.availability, existing.availability),
        };
        const priceChanged = existing.supplier_price !== row.price;
        const stockChanged = existing.supplier_stock !== merged.stock || existing.availability !== merged.availability;
        const contentChanged =
          existing.name !== merged.name || existing.brand !== merged.brand || existing.category !== merged.category ||
          existing.description !== merged.description || existing.images_json !== merged.images ||
          existing.specifications_json !== merged.specs || existing.weight_grams !== merged.weight ||
          existing.dimensions !== merged.dimensions || existing.supplier_url !== merged.url || existing.availability !== merged.availability;
        const changed = priceChanged || stockChanged || contentChanged;

        db.prepare(`UPDATE products SET name=?, brand=?, category=?, supplier_price=?, supplier_stock=?, description=?, images_json=?,
          specifications_json=?, weight_grams=?, dimensions=?, supplier_url=?, availability=?, last_synced_at=?, updated_at=? WHERE id=?`)
          .run(merged.name, merged.brand, merged.category, row.price, merged.stock, merged.description, merged.images, merged.specs,
            merged.weight, merged.dimensions, merged.url, merged.availability, now, changed ? now : existing.updated_at, existing.id);
        if (priceChanged || stockChanged) {
          db.prepare('INSERT INTO product_history (product_id, supplier_price, supplier_stock, recorded_at) VALUES (?,?,?,?)').run(existing.id, row.price, merged.stock, now);
        }
        return { status: changed ? 'updated' : 'unchanged', product: toProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(existing.id)) };
      });
    },

    getById: (id) => { const p = toProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(id)); return p ? withMarketplaces([p])[0] : null; },

    /** Saves which supplier photos to use. Returns the updated product, or null when it does not exist. */
    setImagePrefs(id, prefs) {
      const row = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
      if (!row) return null;
      const clean = normalizePrefs(json(row.images_json, []), prefs);
      db.prepare('UPDATE products SET image_prefs_json = ? WHERE id = ?').run(clean.hidden.length || clean.main ? JSON.stringify(clean) : null, id);
      return toProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(id));
    },

    /** Records that these products went into a generated mass-upload file. entries: [{ productId, category, sellingPrice, supplierPrice }]. */
    recordExports(entries, { now = nowIso(), fileName = null, marketplace = 'tiktok' } = {}) {
      return tx(() => {
        const ins = db.prepare('INSERT INTO product_exports (product_id, exported_at, category, selling_price, supplier_price, file_name, marketplace) VALUES (?,?,?,?,?,?,?)');
        for (const e of entries) ins.run(e.productId, now, e.category, e.sellingPrice, e.supplierPrice, fileName, marketplace);
        return entries.length;
      });
    },

    /** Owner confirmation that the product is live on a marketplace (or undo). Returns false when the product does not exist. */
    setLive,
    setTikTokLive: (id, live, opts) => setLive(id, 'tiktok', live, opts),

    exportHistory: (productId) => db.prepare('SELECT marketplace, exported_at AS exportedAt, category, selling_price AS sellingPrice, supplier_price AS supplierPrice, file_name AS fileName FROM product_exports WHERE product_id = ? ORDER BY id DESC').all(productId),
    getBySku: (sku) => toProduct(db.prepare('SELECT * FROM products WHERE supplier_sku = ?').get(sku)),

    history(productId) {
      return db.prepare('SELECT supplier_price AS supplierPrice, supplier_stock AS supplierStock, recorded_at AS recordedAt FROM product_history WHERE product_id = ? ORDER BY recorded_at ASC, id ASC').all(productId);
    },

    list({ search, category, brand, inStock, minPrice, maxPrice, sort = 'newest', page = 1, pageSize = 20 } = {}) {
      const where = []; const args = [];
      if (search) {
        const q = `%${likeEscape(search.toLowerCase())}%`;
        where.push("(LOWER(name) LIKE ? ESCAPE '\\' OR LOWER(supplier_sku) LIKE ? ESCAPE '\\' OR LOWER(COALESCE(brand,'')) LIKE ? ESCAPE '\\' OR LOWER(COALESCE(category,'')) LIKE ? ESCAPE '\\')");
        args.push(q, q, q, q);
      }
      if (category) { where.push('category = ?'); args.push(category); }
      if (brand) { where.push('LOWER(brand) = LOWER(?)'); args.push(brand); }
      if (inStock === true) where.push("(availability = 'in_stock' OR supplier_stock > 0)");
      if (minPrice !== undefined) { where.push('supplier_price >= ?'); args.push(minPrice); }
      if (maxPrice !== undefined) { where.push('supplier_price <= ?'); args.push(maxPrice); }
      const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const total = db.prepare(`SELECT COUNT(*) AS n FROM products ${w}`).get(...args).n;
      const rows = db.prepare(`SELECT * FROM products ${w} ORDER BY ${SORTS[sort] || SORTS.newest} LIMIT ? OFFSET ?`).all(...args, pageSize, (page - 1) * pageSize);
      return { items: withMarketplaces(rows.map(toProduct)), total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
    },

    categories: () => db.prepare("SELECT category AS name, COUNT(*) AS productCount FROM products WHERE category IS NOT NULL AND category <> '' GROUP BY category ORDER BY productCount DESC, name ASC").all(),
    count: () => db.prepare('SELECT COUNT(*) AS n FROM products').get().n,
    /** Counts for the catalog header. `since` = start of "today" (ISO). */
    stats({ since = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString(); })() } = {}) {
      const r = db.prepare(`SELECT COUNT(*) AS total,
        COALESCE(SUM(CASE WHEN availability = 'in_stock' OR supplier_stock > 0 THEN 1 ELSE 0 END), 0) AS inStock,
        COALESCE(SUM(CASE WHEN availability = 'out_of_stock' OR supplier_stock = 0 THEN 1 ELSE 0 END), 0) AS outOfStock,
        COALESCE(SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END), 0) AS addedToday FROM products`).get(since);
      return { total: r.total, inStock: r.inStock, outOfStock: r.outOfStock, addedToday: r.addedToday, lastSyncedAt: this.lastSyncedAt() };
    },
    lastSyncedAt: () => db.prepare('SELECT MAX(last_synced_at) AS t FROM products').get().t || null,
  };
}
