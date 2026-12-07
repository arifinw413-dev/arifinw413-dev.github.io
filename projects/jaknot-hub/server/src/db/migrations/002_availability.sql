-- The supplier site only exposes "in stock / out of stock", not a quantity. Keep that fact explicit
-- instead of inventing a number: supplier_stock stays NULL when the quantity is unknown.
ALTER TABLE products ADD COLUMN availability TEXT CHECK (availability IS NULL OR availability IN ('in_stock', 'out_of_stock'));
UPDATE products SET availability = CASE WHEN supplier_stock > 0 THEN 'in_stock' WHEN supplier_stock = 0 THEN 'out_of_stock' END;
CREATE INDEX idx_products_availability ON products(availability);
