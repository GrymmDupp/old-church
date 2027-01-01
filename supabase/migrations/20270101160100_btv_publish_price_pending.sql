-- Publish only the 41 harvested Beyond the Veil products. Older anchor-shop drafts stay hidden.
DO $$
DECLARE n integer;
BEGIN
  UPDATE public.btv_products p
     SET status = 'published',
         approved_at = coalesce(p.approved_at, now()),
         updated_at = now()
   WHERE EXISTS (SELECT 1 FROM public.btv_product_sources s WHERE s.product_id = p.id)
     AND p.status = 'draft'
     AND p.price_pending = true;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 41 THEN
    RAISE EXCEPTION 'Expected to publish 41 harvested products, found %', n;
  END IF;
END $$;
