-- Beyond the Veil: editable default consignment terms and confirmed business partner spelling.
CREATE TABLE IF NOT EXISTS public.btv_shop_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  commission_bps integer NOT NULL DEFAULT 2000 CHECK (commission_bps BETWEEN 0 AND 10000),
  payout_note text NOT NULL DEFAULT 'Monthly payout by the 15th' CHECK (char_length(payout_note) <= 300),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.btv_shop_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.btv_shop_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.btv_shop_settings TO authenticated;
GRANT ALL ON public.btv_shop_settings TO service_role;

CREATE POLICY btv_shop_settings_admin ON public.btv_shop_settings
  FOR ALL TO authenticated
  USING ((SELECT public.is_btv_shop_admin()))
  WITH CHECK ((SELECT public.is_btv_shop_admin()));

INSERT INTO public.btv_shop_settings (id, commission_bps, payout_note)
VALUES (1, 2000, 'Monthly payout by the 15th')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.btv_shops ALTER COLUMN commission_bps SET DEFAULT 2000;
UPDATE public.btv_shops SET commission_bps = 2000, updated_at = now() WHERE commission_bps = 0;

-- New shops inherit the current editable default.
CREATE OR REPLACE FUNCTION public.btv_apply_default_commission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  SELECT s.commission_bps INTO NEW.commission_bps
  FROM public.btv_shop_settings s WHERE s.id = 1;
  IF NEW.commission_bps IS NULL THEN
    NEW.commission_bps := 2000;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.btv_apply_default_commission() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER btv_shops_default_commission
  BEFORE INSERT ON public.btv_shops
  FOR EACH ROW EXECUTE FUNCTION public.btv_apply_default_commission();

CREATE OR REPLACE FUNCTION public.btv_save_default_commission(p_commission_bps integer, p_payout_note text)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE previous_bps integer;
BEGIN
  IF p_commission_bps IS NULL OR p_commission_bps < 0 OR p_commission_bps > 10000
     OR p_payout_note IS NULL OR char_length(btrim(p_payout_note)) = 0 OR char_length(p_payout_note) > 300 THEN
    RAISE EXCEPTION 'Invalid consignment settings';
  END IF;
  SELECT commission_bps INTO previous_bps FROM public.btv_shop_settings WHERE id = 1 FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Shop settings not found'; END IF;
  UPDATE public.btv_shop_settings
    SET commission_bps = p_commission_bps, payout_note = btrim(p_payout_note), updated_at = now()
    WHERE id = 1;
  UPDATE public.btv_shops
    SET commission_bps = p_commission_bps, updated_at = now()
    WHERE commission_bps = previous_bps;
END;
$$;
REVOKE ALL ON FUNCTION public.btv_save_default_commission(integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.btv_save_default_commission(integer, text) TO service_role;

UPDATE public.btv_shops
SET tagline = 'An Old World Shoppe For The Old World Wytch', updated_at = now()
WHERE slug = 'beyond-the-veil';

-- Leave her account unlinked until she signs up.
UPDATE public.btv_shop_admins
SET display_name = 'Maryann Peyterson'
WHERE display_name = 'Maryanne Peterson';

UPDATE public.btv_products
SET price_note = replace(price_note, 'Maryanne', 'Maryann')
WHERE price_note LIKE '%Maryanne%';

UPDATE public.btv_artisan_perks
SET config = jsonb_set(config, '{note}', to_jsonb(replace(config->>'note', 'Maryanne', 'Maryann')))
WHERE config->>'note' LIKE '%Maryanne%';
