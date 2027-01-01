-- Allow published Beyond the Veil items to show "Price pending" while keeping saved prices.
ALTER TABLE public.btv_products
  ADD COLUMN IF NOT EXISTS price_pending boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.btv_products.price_pending IS
  'When true, the public shop shows Price pending and keeps any saved price hidden.';

DO $$
DECLARE n integer;
BEGIN
  UPDATE public.btv_products p
     SET price_pending = true,
         updated_at = now()
   WHERE EXISTS (SELECT 1 FROM public.btv_product_sources s WHERE s.product_id = p.id)
     AND p.status = 'draft';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 41 THEN
    RAISE EXCEPTION 'Expected 41 harvested draft products, found %', n;
  END IF;
END $$;
