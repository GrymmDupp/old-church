-- Beyond the Veil Shop Prototype (additive only; no existing roles/policies altered)

-- 1. Shop admins table (supports business partners like Maryanne Peterson before/after account creation)
CREATE TABLE IF NOT EXISTS public.btv_shop_admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  display_name text NOT NULL,
  role_label text NOT NULL DEFAULT 'Shop Admin',
  email text,
  is_active boolean NOT NULL DEFAULT true,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.is_btv_shop_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_office_staff()
    OR EXISTS (
      SELECT 1
      FROM public.btv_shop_admins sa
      WHERE sa.user_id = (SELECT auth.uid())
        AND sa.is_active = true
    );
$$;

REVOKE ALL ON FUNCTION public.is_btv_shop_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_btv_shop_admin() TO authenticated;

-- 2. Shops (anchor physical shop + one shop per maker)
CREATE TABLE IF NOT EXISTS public.btv_shops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  tagline text,
  description text,
  shop_kind text NOT NULL CHECK (shop_kind IN ('anchor', 'maker')),
  address_line text,
  town text,
  phone text,
  hours_summary text,
  accepts_cash boolean NOT NULL DEFAULT true,
  accepts_barter_trade boolean NOT NULL DEFAULT true,
  stripe_account_id text,
  commission_bps integer NOT NULL DEFAULT 0 CHECK (commission_bps >= 0 AND commission_bps <= 10000),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'paused')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Makers (anybody can apply; Artisan Guild members get server-computed badge)
CREATE TABLE IF NOT EXISTS public.btv_makers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  shop_id uuid UNIQUE REFERENCES public.btv_shops(id) ON DELETE SET NULL,
  slug text UNIQUE NOT NULL,
  display_name text NOT NULL,
  studio_name text NOT NULL,
  town text NOT NULL,
  bio text,
  craft_lanes text[] NOT NULL DEFAULT '{}',
  markets_schedule text,
  external_links jsonb NOT NULL DEFAULT '{}'::jsonb,
  attribution_note text,
  artisan_guild_verified boolean NOT NULL DEFAULT false,
  approval_status text NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'paused', 'rejected')),
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  is_featured boolean NOT NULL DEFAULT false,
  stripe_account_id text,
  commission_bps integer CHECK (commission_bps IS NULL OR (commission_bps >= 0 AND commission_bps <= 10000)),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Configurable Artisan Guild perks (editable in Office; seeded inactive until Grymm defines them)
CREATE TABLE IF NOT EXISTS public.btv_artisan_perks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  perk_kind text NOT NULL DEFAULT 'general',
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Products (multi-photo, ownership, in-store vs online qty, pickup, barter/trade, tags, safety)
CREATE TABLE IF NOT EXISTS public.btv_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.btv_shops(id) ON DELETE CASCADE,
  maker_id uuid REFERENCES public.btv_makers(id) ON DELETE SET NULL,
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  subtitle text,
  story text,
  category text NOT NULL DEFAULT 'handcrafted',
  ingredients_materials text,
  size_weight text,
  price_cents integer CHECK (price_cents IS NULL OR price_cents >= 0),
  price_note text,
  photos jsonb NOT NULL DEFAULT '[]'::jsonb,
  variants jsonb NOT NULL DEFAULT '[]'::jsonb,
  ownership_type text NOT NULL DEFAULT 'maker_consignment' CHECK (ownership_type IN ('shop_owned', 'maker_consignment')),
  consignment_split_bps integer CHECK (consignment_split_bps IS NULL OR (consignment_split_bps >= 0 AND consignment_split_bps <= 10000)),
  online_qty integer NOT NULL DEFAULT 0 CHECK (online_qty >= 0),
  instore_qty integer NOT NULL DEFAULT 0 CHECK (instore_qty >= 0),
  low_stock_threshold integer NOT NULL DEFAULT 3 CHECK (low_stock_threshold >= 0),
  made_to_order boolean NOT NULL DEFAULT false,
  gift_wrap_available boolean NOT NULL DEFAULT false,
  pickup_main_st boolean NOT NULL DEFAULT true,
  pickup_market boolean NOT NULL DEFAULT false,
  pickup_notes text,
  accepts_cash boolean NOT NULL DEFAULT true,
  accepts_barter_trade boolean NOT NULL DEFAULT true,
  moon_tags text[] NOT NULL DEFAULT '{}',
  botanical_tags text[] NOT NULL DEFAULT '{}',
  allergen_safety_notes text,
  attribution_note text,
  external_reference_url text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending_approval', 'published', 'sold_out', 'archived')),
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Orders (RESERVE, INQUIRE, or TRADE OFFER only — no live payment processing)
CREATE TABLE IF NOT EXISTS public.btv_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text UNIQUE NOT NULL,
  shop_id uuid NOT NULL REFERENCES public.btv_shops(id) ON DELETE CASCADE,
  maker_id uuid REFERENCES public.btv_makers(id) ON DELETE SET NULL,
  product_id uuid NOT NULL REFERENCES public.btv_products(id) ON DELETE CASCADE,
  buyer_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  buyer_name text NOT NULL,
  buyer_email text NOT NULL,
  buyer_phone text,
  order_kind text NOT NULL CHECK (order_kind IN ('reserve', 'inquire', 'trade_offer')),
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity >= 1 AND quantity <= 50),
  selected_variant text,
  pickup_method text NOT NULL DEFAULT 'main_st' CHECK (pickup_method IN ('main_st', 'market', 'discuss')),
  payment_preference text NOT NULL DEFAULT 'cash_in_store' CHECK (payment_preference IN ('cash_in_store', 'barter_trade', 'discuss')),
  trade_offer_details text,
  buyer_note text,
  staff_note text,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'confirmed', 'ready_for_pickup', 'completed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for FKs and hot queries
CREATE INDEX IF NOT EXISTS idx_btv_shop_admins_user_id ON public.btv_shop_admins(user_id);
CREATE INDEX IF NOT EXISTS idx_btv_makers_user_id ON public.btv_makers(user_id);
CREATE INDEX IF NOT EXISTS idx_btv_makers_shop_id ON public.btv_makers(shop_id);
CREATE INDEX IF NOT EXISTS idx_btv_makers_approval_status ON public.btv_makers(approval_status);
CREATE INDEX IF NOT EXISTS idx_btv_products_shop_id ON public.btv_products(shop_id);
CREATE INDEX IF NOT EXISTS idx_btv_products_maker_id ON public.btv_products(maker_id);
CREATE INDEX IF NOT EXISTS idx_btv_products_status ON public.btv_products(status);
CREATE INDEX IF NOT EXISTS idx_btv_orders_shop_id ON public.btv_orders(shop_id);
CREATE INDEX IF NOT EXISTS idx_btv_orders_maker_id ON public.btv_orders(maker_id);
CREATE INDEX IF NOT EXISTS idx_btv_orders_product_id ON public.btv_orders(product_id);
CREATE INDEX IF NOT EXISTS idx_btv_orders_buyer_user_id ON public.btv_orders(buyer_user_id);
CREATE INDEX IF NOT EXISTS idx_btv_orders_status ON public.btv_orders(status);

-- Storage bucket for product photos (additive)
INSERT INTO storage.buckets (id, name, public)
VALUES ('btv-product-photos', 'btv-product-photos', true)
ON CONFLICT (id) DO NOTHING;

-- Enable RLS on all new tables
ALTER TABLE public.btv_shop_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.btv_shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.btv_makers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.btv_artisan_perks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.btv_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.btv_orders ENABLE ROW LEVEL SECURITY;

-- Grants for Data API
GRANT SELECT ON public.btv_shops, public.btv_makers, public.btv_artisan_perks, public.btv_products TO anon, authenticated;
GRANT INSERT ON public.btv_orders TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.btv_makers, public.btv_products, public.btv_orders TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.btv_shop_admins, public.btv_shops, public.btv_artisan_perks TO authenticated;

-- RLS: btv_shop_admins
CREATE POLICY "btv_shop_admins_select"
  ON public.btv_shop_admins FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_btv_shop_admin());

CREATE POLICY "btv_shop_admins_admin_write"
  ON public.btv_shop_admins FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- RLS: btv_shops
CREATE POLICY "btv_shops_public_select"
  ON public.btv_shops FOR SELECT TO anon, authenticated
  USING (status = 'active' OR public.is_btv_shop_admin());

CREATE POLICY "btv_shops_admin_write"
  ON public.btv_shops FOR ALL TO authenticated
  USING (public.is_btv_shop_admin())
  WITH CHECK (public.is_btv_shop_admin());

-- RLS: btv_makers
CREATE POLICY "btv_makers_select"
  ON public.btv_makers FOR SELECT TO anon, authenticated
  USING (
    approval_status = 'approved'
    OR user_id = (SELECT auth.uid())
    OR public.is_btv_shop_admin()
  );

CREATE POLICY "btv_makers_self_apply"
  ON public.btv_makers FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND approval_status = 'pending'
    AND artisan_guild_verified = false
    AND is_featured = false
  );

CREATE POLICY "btv_makers_self_update"
  ON public.btv_makers FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "btv_makers_admin_all"
  ON public.btv_makers FOR ALL TO authenticated
  USING (public.is_btv_shop_admin())
  WITH CHECK (public.is_btv_shop_admin());

-- RLS: btv_artisan_perks
CREATE POLICY "btv_artisan_perks_select"
  ON public.btv_artisan_perks FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.is_btv_shop_admin());

CREATE POLICY "btv_artisan_perks_admin_all"
  ON public.btv_artisan_perks FOR ALL TO authenticated
  USING (public.is_btv_shop_admin())
  WITH CHECK (public.is_btv_shop_admin());

-- RLS: btv_products
CREATE POLICY "btv_products_select"
  ON public.btv_products FOR SELECT TO anon, authenticated
  USING (
    status = 'published'
    OR public.is_btv_shop_admin()
    OR EXISTS (
      SELECT 1 FROM public.btv_makers m
      WHERE m.id = btv_products.maker_id
        AND m.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "btv_products_maker_insert"
  ON public.btv_products FOR INSERT TO authenticated
  WITH CHECK (
    status IN ('draft', 'pending_approval')
    AND EXISTS (
      SELECT 1 FROM public.btv_makers m
      WHERE m.id = btv_products.maker_id
        AND m.user_id = (SELECT auth.uid())
        AND m.approval_status = 'approved'
    )
  );

CREATE POLICY "btv_products_maker_update"
  ON public.btv_products FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.btv_makers m
      WHERE m.id = btv_products.maker_id
        AND m.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    status IN ('draft', 'pending_approval', 'sold_out', 'archived')
    AND EXISTS (
      SELECT 1 FROM public.btv_makers m
      WHERE m.id = btv_products.maker_id
        AND m.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "btv_products_admin_all"
  ON public.btv_products FOR ALL TO authenticated
  USING (public.is_btv_shop_admin())
  WITH CHECK (public.is_btv_shop_admin());

-- RLS: btv_orders
CREATE POLICY "btv_orders_public_insert"
  ON public.btv_orders FOR INSERT TO anon, authenticated
  WITH CHECK (
    order_kind IN ('reserve', 'inquire', 'trade_offer')
    AND status = 'new'
    AND EXISTS (
      SELECT 1 FROM public.btv_products p
      WHERE p.id = btv_orders.product_id
        AND p.status = 'published'
    )
  );

CREATE POLICY "btv_orders_select"
  ON public.btv_orders FOR SELECT TO authenticated
  USING (
    buyer_user_id = (SELECT auth.uid())
    OR public.is_btv_shop_admin()
    OR EXISTS (
      SELECT 1 FROM public.btv_makers m
      WHERE m.id = btv_orders.maker_id
        AND m.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "btv_orders_maker_update"
  ON public.btv_orders FOR UPDATE TO authenticated
  USING (
    public.is_btv_shop_admin()
    OR EXISTS (
      SELECT 1 FROM public.btv_makers m
      WHERE m.id = btv_orders.maker_id
        AND m.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    public.is_btv_shop_admin()
    OR EXISTS (
      SELECT 1 FROM public.btv_makers m
      WHERE m.id = btv_orders.maker_id
        AND m.user_id = (SELECT auth.uid())
    )
  );

-- Storage RLS for btv-product-photos
CREATE POLICY "btv_product_photos_public_read"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'btv-product-photos');

CREATE POLICY "btv_product_photos_auth_upload"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'btv-product-photos'
    AND (
      public.is_btv_shop_admin()
      OR (storage.foldername(name))[1] = (SELECT auth.uid())::text
    )
  );

CREATE POLICY "btv_product_photos_auth_update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'btv-product-photos'
    AND (
      public.is_btv_shop_admin()
      OR (storage.foldername(name))[1] = (SELECT auth.uid())::text
    )
  )
  WITH CHECK (
    bucket_id = 'btv-product-photos'
    AND (
      public.is_btv_shop_admin()
      OR (storage.foldername(name))[1] = (SELECT auth.uid())::text
    )
  );
