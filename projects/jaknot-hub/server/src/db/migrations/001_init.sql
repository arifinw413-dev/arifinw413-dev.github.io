CREATE TABLE products (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  supplier_sku        TEXT    NOT NULL UNIQUE,          -- primary external identifier; blocks duplicate imports
  name                TEXT    NOT NULL,
  brand               TEXT,
  category            TEXT,
  supplier_price      INTEGER NOT NULL CHECK (supplier_price >= 0),  -- whole Rupiah
  supplier_stock      INTEGER CHECK (supplier_stock IS NULL OR supplier_stock >= 0),
  description         TEXT,
  images_json         TEXT    NOT NULL DEFAULT '[]',
  specifications_json TEXT    NOT NULL DEFAULT '{}',
  weight_grams        INTEGER,
  dimensions          TEXT,
  supplier_url        TEXT,
  last_synced_at      TEXT    NOT NULL,
  created_at          TEXT    NOT NULL,
  updated_at          TEXT    NOT NULL
);
CREATE INDEX idx_products_category ON products(category);
CREATE INDEX idx_products_brand    ON products(brand);
CREATE INDEX idx_products_name     ON products(name);

-- One row each time the price or stock differs from the previous observation (plus the first sighting).
CREATE TABLE product_history (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id     INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  supplier_price INTEGER NOT NULL,
  supplier_stock INTEGER,
  recorded_at    TEXT    NOT NULL
);
CREATE INDEX idx_history_product ON product_history(product_id, recorded_at);

CREATE TABLE import_jobs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  status        TEXT    NOT NULL,   -- running | completed | cancelled | blocked | failed
  category_name TEXT,
  source_url    TEXT,
  limit_count   INTEGER NOT NULL,
  discovered    INTEGER NOT NULL DEFAULT 0,
  created       INTEGER NOT NULL DEFAULT 0,
  updated       INTEGER NOT NULL DEFAULT 0,
  unchanged     INTEGER NOT NULL DEFAULT 0,
  skipped       INTEGER NOT NULL DEFAULT 0,
  errors_json   TEXT    NOT NULL DEFAULT '[]',
  stop_reason   TEXT,
  started_at    TEXT    NOT NULL,
  finished_at   TEXT
);
