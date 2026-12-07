-- Exports and "live" confirmation are now tracked per marketplace (TikTok Shop and Shopee), and the owner's
-- defaults (fees, markup, stock, shipping channels...) are stored in one settings row.
ALTER TABLE product_exports ADD COLUMN marketplace TEXT NOT NULL DEFAULT 'tiktok';
CREATE INDEX idx_exports_marketplace ON product_exports(product_id, marketplace, id);
ALTER TABLE products ADD COLUMN shopee_live_at TEXT;

CREATE TABLE app_settings (
  key        TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
