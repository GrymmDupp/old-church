-- Optional explicit links from Beyond the Veil products to Compendium entries.
ALTER TABLE public.btv_products
  ADD COLUMN IF NOT EXISTS related_compendium_ids text[] NOT NULL DEFAULT '{}';

COMMENT ON COLUMN public.btv_products.related_compendium_ids IS
  'Optional Compendium entry ids this product should appear beside.';
