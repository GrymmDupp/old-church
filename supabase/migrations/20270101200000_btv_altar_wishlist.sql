-- Private altar wishlist for signed-in members.
CREATE TABLE IF NOT EXISTS public.btv_altar_wishlist (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.btv_products(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, product_id)
);

CREATE INDEX IF NOT EXISTS btv_altar_wishlist_product_idx ON public.btv_altar_wishlist (product_id);

ALTER TABLE public.btv_altar_wishlist ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.btv_altar_wishlist FROM PUBLIC, anon;
GRANT SELECT, INSERT, DELETE ON public.btv_altar_wishlist TO authenticated;
GRANT ALL ON public.btv_altar_wishlist TO service_role;

DROP POLICY IF EXISTS btv_altar_wishlist_own_select ON public.btv_altar_wishlist;
CREATE POLICY btv_altar_wishlist_own_select ON public.btv_altar_wishlist
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS btv_altar_wishlist_own_insert ON public.btv_altar_wishlist;
CREATE POLICY btv_altar_wishlist_own_insert ON public.btv_altar_wishlist
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.btv_public_products p
      WHERE p.id = product_id
    )
  );

DROP POLICY IF EXISTS btv_altar_wishlist_own_delete ON public.btv_altar_wishlist;
CREATE POLICY btv_altar_wishlist_own_delete ON public.btv_altar_wishlist
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));
