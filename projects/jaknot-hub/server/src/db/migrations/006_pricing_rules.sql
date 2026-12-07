-- Pricing rules: exceptions to the default markup/fee of a marketplace (first matching rule wins, by position).
CREATE TABLE pricing_rules (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL,
  marketplace TEXT    NOT NULL DEFAULT 'all' CHECK (marketplace IN ('all','tiktok','shopee')),
  brand       TEXT,
  keyword     TEXT,
  min_cost    INTEGER CHECK (min_cost IS NULL OR min_cost >= 0),
  max_cost    INTEGER CHECK (max_cost IS NULL OR max_cost >= 0),
  markup_pct  REAL    NOT NULL,
  fee_pct     REAL,
  enabled     INTEGER NOT NULL DEFAULT 1,
  position    INTEGER NOT NULL,
  created_at  TEXT    NOT NULL,
  updated_at  TEXT    NOT NULL
);
CREATE INDEX idx_pricing_rules_position ON pricing_rules(position, id);
