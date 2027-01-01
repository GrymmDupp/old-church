-- Private source details for imported shop products. Public product rows
-- are readable through the API once published, so source links live here.
ALTER TABLE public.btv_products
  ADD COLUMN IF NOT EXISTS related_compendium_ids text[] NOT NULL DEFAULT '{}';

CREATE TABLE IF NOT EXISTS public.btv_product_sources (
  product_id uuid PRIMARY KEY REFERENCES public.btv_products(id) ON DELETE CASCADE,
  source_url text NOT NULL UNIQUE,
  source_author text NOT NULL,
  source_index integer,
  is_carousel boolean NOT NULL DEFAULT false,
  media_type text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.btv_product_sources ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.btv_product_sources FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.btv_product_sources TO authenticated;
GRANT ALL ON public.btv_product_sources TO service_role;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'btv_product_sources'
      AND policyname = 'btv_product_sources_admin_select'
  ) THEN
    CREATE POLICY btv_product_sources_admin_select
      ON public.btv_product_sources
      FOR SELECT TO authenticated
      USING ((SELECT public.is_btv_shop_admin()));
  END IF;
END $$;
