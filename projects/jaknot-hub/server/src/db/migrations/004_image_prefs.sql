-- The owner's photo choices per product ({ hidden: [...urls], main: url|null }). Kept apart from images_json
-- (the supplier's gallery) so that importing again never overwrites the owner's decisions.
ALTER TABLE products ADD COLUMN image_prefs_json TEXT;
