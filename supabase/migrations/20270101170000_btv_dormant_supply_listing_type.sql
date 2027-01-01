-- Dormant placeholder for future maker-to-maker supplies for the Artisan Guild.
ALTER TABLE public.btv_products
  ADD COLUMN IF NOT EXISTS listing_type text NOT NULL DEFAULT 'retail'
  CONSTRAINT btv_products_listing_type_check CHECK (listing_type IN ('retail', 'supply'));

COMMENT ON COLUMN public.btv_products.listing_type IS
  'retail = regular shop listing; supply = dormant placeholder for future maker-to-maker Artisan Guild supplies. Supply listings are hidden from the public shop and supply-link matcher.';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'btv_products'
      AND policyname = 'btv_products_hide_dormant_supply'
  ) THEN
    CREATE POLICY btv_products_hide_dormant_supply ON public.btv_products
      AS RESTRICTIVE FOR SELECT TO anon, authenticated
      USING (
        listing_type = 'retail'
        OR is_btv_shop_admin()
        OR EXISTS (
          SELECT 1 FROM public.btv_makers m
          WHERE m.id = btv_products.maker_id
            AND m.user_id = (SELECT auth.uid())
        )
      );
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
