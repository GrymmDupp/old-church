-- Harden btv_ function grants and add remaining FK covering indexes
REVOKE EXECUTE ON FUNCTION public.is_btv_shop_admin() FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_btv_shop_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_btv_shop_admin() TO authenticated;

CREATE INDEX IF NOT EXISTS idx_btv_artisan_perks_updated_by ON public.btv_artisan_perks(updated_by);
CREATE INDEX IF NOT EXISTS idx_btv_makers_approved_by ON public.btv_makers(approved_by);
CREATE INDEX IF NOT EXISTS idx_btv_products_approved_by ON public.btv_products(approved_by);
