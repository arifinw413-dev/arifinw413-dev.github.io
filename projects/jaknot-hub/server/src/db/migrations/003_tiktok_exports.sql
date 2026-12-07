-- One row per product per generated TikTok Shop mass-upload file. The app cannot see what TikTok did with the file,
-- so this only records what was put into it (and the supplier cost at that moment, to detect later cost changes).
CREATE TABLE product_exports (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id     INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  exported_at    TEXT    NOT NULL,
  category       TEXT    NOT NULL,   -- TikTok category path chosen in the export dialog
  selling_price  INTEGER NOT NULL,
  supplier_price INTEGER NOT NULL,
  file_name      TEXT
);
CREATE INDEX idx_exports_product ON product_exports(product_id, id);

-- Set by the owner ("Mark live") after the product really went live on TikTok Shop. NULL = not confirmed.
ALTER TABLE products ADD COLUMN tiktok_live_at TEXT;
