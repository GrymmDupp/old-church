-- Keep unconfirmed prices and original captions out of direct public API reads.
ALTER TABLE public.btv_product_sources
  ADD COLUMN IF NOT EXISTS original_caption text,
  ADD COLUMN IF NOT EXISTS original_subtitle text,
  ADD COLUMN IF NOT EXISTS merged_into uuid REFERENCES public.btv_products(id) ON DELETE RESTRICT;

ALTER TABLE public.btv_product_sources
  ALTER COLUMN source_url DROP NOT NULL,
  ALTER COLUMN source_author DROP NOT NULL;

COMMENT ON COLUMN public.btv_product_sources.original_caption IS
  'Untouched caption as it existed before the public description was tidied. Shop admins only.';

CREATE OR REPLACE FUNCTION public.btv_preserve_original_caption()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF (OLD.original_caption IS NOT NULL AND NEW.original_caption IS DISTINCT FROM OLD.original_caption)
     OR (OLD.original_subtitle IS NOT NULL AND NEW.original_subtitle IS DISTINCT FROM OLD.original_subtitle) THEN
    RAISE EXCEPTION 'The original product caption cannot be changed.';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.btv_preserve_original_caption() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER btv_preserve_original_caption
  BEFORE UPDATE ON public.btv_product_sources
  FOR EACH ROW EXECUTE FUNCTION public.btv_preserve_original_caption();

-- Administrators, stewards, shop admins and makers retain access to the base table.
CREATE POLICY btv_products_protect_pending_anon ON public.btv_products
  AS RESTRICTIVE FOR SELECT TO anon
  USING (NOT price_pending);

CREATE POLICY btv_products_protect_pending_authenticated ON public.btv_products
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    NOT price_pending
    OR (SELECT public.is_btv_shop_admin())
    OR EXISTS (
      SELECT 1 FROM public.btv_makers m
      WHERE m.id = btv_products.maker_id
        AND m.user_id = (SELECT auth.uid())
    )
  );

-- This read-only view intentionally runs as its owner so it can return
-- published retail products after masking every unconfirmed price.
CREATE VIEW public.btv_public_products
WITH (security_barrier = true, security_invoker = false) AS
SELECT
  p.id,
  p.shop_id,
  p.maker_id,
  p.slug,
  p.title,
  CASE WHEN p.price_pending THEN nullif(btrim(regexp_replace(regexp_replace(p.subtitle, '\$[[:space:]]*[0-9][0-9,]*(\.[0-9]{1,2})?([[:space:]]*(an hour|per hour|/[[:space:]]*(hour|hr)))?', '', 'gi'), '[Pp][Rr][Ii][Cc][Ee][[:space:]]+[Pp][Ee][Nn][Dd][Ii][Nn][Gg]', '', 'g')), '') ELSE p.subtitle END AS subtitle,
  CASE WHEN p.price_pending THEN nullif(btrim(regexp_replace(regexp_replace(p.story, '\$[[:space:]]*[0-9][0-9,]*(\.[0-9]{1,2})?([[:space:]]*(an hour|per hour|/[[:space:]]*(hour|hr)))?', '', 'gi'), '[Pp][Rr][Ii][Cc][Ee][[:space:]]+[Pp][Ee][Nn][Dd][Ii][Nn][Gg]', '', 'g')), '') ELSE p.story END AS story,
  p.category,
  CASE WHEN p.price_pending THEN nullif(btrim(regexp_replace(regexp_replace(p.ingredients_materials, '\$[[:space:]]*[0-9][0-9,]*(\.[0-9]{1,2})?([[:space:]]*(an hour|per hour|/[[:space:]]*(hour|hr)))?', '', 'gi'), '[Pp][Rr][Ii][Cc][Ee][[:space:]]+[Pp][Ee][Nn][Dd][Ii][Nn][Gg]', '', 'g')), '') ELSE p.ingredients_materials END AS ingredients_materials,
  CASE WHEN p.price_pending THEN nullif(btrim(regexp_replace(regexp_replace(p.size_weight, '\$[[:space:]]*[0-9][0-9,]*(\.[0-9]{1,2})?([[:space:]]*(an hour|per hour|/[[:space:]]*(hour|hr)))?', '', 'gi'), '[Pp][Rr][Ii][Cc][Ee][[:space:]]+[Pp][Ee][Nn][Dd][Ii][Nn][Gg]', '', 'g')), '') ELSE p.size_weight END AS size_weight,
  CASE WHEN p.price_pending THEN NULL ELSE p.price_cents END AS price_cents,
  CASE WHEN p.price_pending THEN NULL ELSE p.price_note END AS price_note,
  p.photos,
  p.variants,
  p.ownership_type,
  p.consignment_split_bps,
  p.online_qty,
  p.instore_qty,
  p.low_stock_threshold,
  p.made_to_order,
  p.gift_wrap_available,
  p.pickup_main_st,
  p.pickup_market,
  CASE WHEN p.price_pending THEN nullif(btrim(regexp_replace(regexp_replace(p.pickup_notes, '\$[[:space:]]*[0-9][0-9,]*(\.[0-9]{1,2})?([[:space:]]*(an hour|per hour|/[[:space:]]*(hour|hr)))?', '', 'gi'), '[Pp][Rr][Ii][Cc][Ee][[:space:]]+[Pp][Ee][Nn][Dd][Ii][Nn][Gg]', '', 'g')), '') ELSE p.pickup_notes END AS pickup_notes,
  p.accepts_cash,
  p.accepts_barter_trade,
  p.moon_tags,
  p.botanical_tags,
  CASE WHEN p.price_pending THEN nullif(btrim(regexp_replace(regexp_replace(p.allergen_safety_notes, '\$[[:space:]]*[0-9][0-9,]*(\.[0-9]{1,2})?([[:space:]]*(an hour|per hour|/[[:space:]]*(hour|hr)))?', '', 'gi'), '[Pp][Rr][Ii][Cc][Ee][[:space:]]+[Pp][Ee][Nn][Dd][Ii][Nn][Gg]', '', 'g')), '') ELSE p.allergen_safety_notes END AS allergen_safety_notes,
  CASE WHEN p.price_pending THEN nullif(btrim(regexp_replace(regexp_replace(p.attribution_note, '\$[[:space:]]*[0-9][0-9,]*(\.[0-9]{1,2})?([[:space:]]*(an hour|per hour|/[[:space:]]*(hour|hr)))?', '', 'gi'), '[Pp][Rr][Ii][Cc][Ee][[:space:]]+[Pp][Ee][Nn][Dd][Ii][Nn][Gg]', '', 'g')), '') ELSE p.attribution_note END AS attribution_note,
  p.external_reference_url,
  p.status,
  p.approved_by,
  p.approved_at,
  p.sort_order,
  p.created_at,
  p.updated_at,
  p.featured_rank,
  p.related_compendium_ids,
  p.price_pending,
  p.listing_type
FROM public.btv_products p
WHERE p.status = 'published'
  AND p.listing_type = 'retail';

COMMENT ON VIEW public.btv_public_products IS
  'Public shop catalog. Unconfirmed prices are always masked. Shop staff use btv_products for full details.';

REVOKE ALL ON public.btv_public_products FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.btv_public_products TO anon, authenticated, service_role;

ALTER POLICY btv_orders_public_insert ON public.btv_orders
WITH CHECK (
  (order_kind = ANY (ARRAY['reserve'::text, 'inquire'::text, 'trade_offer'::text]))
  AND (status = 'new'::text)
  AND (
    EXISTS (SELECT 1 FROM public.btv_products p WHERE p.id = btv_orders.product_id AND p.status = 'published'::text)
    OR EXISTS (SELECT 1 FROM public.btv_public_products p WHERE p.id = btv_orders.product_id AND p.status = 'published'::text)
  )
);

NOTIFY pgrst, 'reload schema';
