-- Move outside marketplace links into private source records.
CREATE SCHEMA IF NOT EXISTS btv_private;
REVOKE ALL ON SCHEMA btv_private FROM PUBLIC, anon, authenticated;

CREATE TABLE public.btv_maker_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  maker_id uuid UNIQUE REFERENCES public.btv_makers(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  shop_id uuid UNIQUE REFERENCES public.btv_shops(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  private_links jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((maker_id IS NOT NULL)::integer + (shop_id IS NOT NULL)::integer = 1)
);
ALTER TABLE public.btv_maker_sources ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.btv_maker_sources FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.btv_maker_sources TO authenticated;
GRANT ALL ON public.btv_maker_sources TO service_role;
CREATE POLICY btv_maker_sources_admin_select ON public.btv_maker_sources
  FOR SELECT TO authenticated
  USING ((SELECT public.is_btv_shop_admin()));

ALTER TABLE public.btv_product_sources
  ADD COLUMN IF NOT EXISTS private_links jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.btv_product_sources
  ALTER CONSTRAINT btv_product_sources_product_id_fkey DEFERRABLE INITIALLY IMMEDIATE;

CREATE FUNCTION btv_private.contains_marketplace(value text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = ''
AS $fn$
  SELECT coalesce(value ~* '(?:^|[^a-z0-9-]|%[0-9a-f]{2})(?:etsy\.(?:com|me)|etsystatic\.com|amazon\.(?:[a-z]{2}\.)?(?:com|co|[a-z]{2})|amzn\.(?:to|eu|asia)|a\.co|ebay\.(?:[a-z]{2}\.)?(?:com|co|[a-z]{2})|myshopify\.com|shopify\.com|shopifypreview\.com|shop\.app|walmart\.com|mercari\.(?:com|jp)|poshmark\.com|depop\.com|bonanza\.com|redbubble\.com|society6\.com|teepublic\.com|zazzle\.com|aliexpress\.(?:com|us)|alibaba\.com|folksy\.com|bigcartel\.com|shop\.tiktok\.com|tiktok\.com/shop|facebook\.com/marketplace|temu\.com|faire\.com|vinted\.(?:com|co\.uk)|notonthehighstreet\.com|goimagine\.com|offerup\.com|craigslist\.org|gumtree\.com)(?:$|[^a-z0-9-])', false);
$fn$;

CREATE FUNCTION btv_private.marketplace_key(value text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = ''
AS $fn$
  SELECT coalesce(lower(value) IN ('etsy','amazon','ebay','shopify'), false);
$fn$;

CREATE FUNCTION btv_private.extract_links(value text, field_name text)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = ''
AS $fn$
  SELECT CASE
    WHEN value IS NULL OR NOT btv_private.contains_marketplace(value) THEN '[]'::jsonb
    WHEN field_name IN ('external_reference_url','external_links') THEN
      jsonb_build_array(jsonb_build_object('field',field_name,'url',value))
    ELSE coalesce((
      SELECT jsonb_agg(jsonb_build_object('field',field_name,'url',m[1]))
      FROM regexp_matches(value, '([^[:space:]]+)', 'g') AS m
      WHERE btv_private.contains_marketplace(m[1])
    ), '[]'::jsonb)
  END;
$fn$;

CREATE FUNCTION btv_private.clean_text(value text, field_name text)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
  part text;
  result text := '';
BEGIN
  IF value IS NULL OR NOT btv_private.contains_marketplace(value) THEN RETURN value; END IF;
  IF field_name = 'external_reference_url' THEN RETURN NULL; END IF;
  FOR part IN
    SELECT m[1] FROM regexp_matches(value, '([[:space:]]+|[^[:space:]]+)', 'g') AS m
  LOOP
    IF NOT btv_private.contains_marketplace(part) THEN result := result || part; END IF;
  END LOOP;
  result := btrim(regexp_replace(result, '[ ]{2,}', ' ', 'g'));
  RETURN nullif(result, '');
END $$;

CREATE FUNCTION btv_private.clean_json(value jsonb, field_name text)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
  result jsonb;
  entry record;
  item jsonb;
BEGIN
  IF value IS NULL THEN RETURN NULL; END IF;
  CASE jsonb_typeof(value)
    WHEN 'string' THEN
      RETURN coalesce(to_jsonb(btv_private.clean_text(value #>> '{}', field_name)), 'null'::jsonb);
    WHEN 'array' THEN
      result := '[]'::jsonb;
      FOR item IN SELECT e FROM jsonb_array_elements(value) e LOOP
        item := btv_private.clean_json(item, field_name);
        IF item <> 'null'::jsonb THEN result := result || jsonb_build_array(item); END IF;
      END LOOP;
      RETURN result;
    WHEN 'object' THEN
      result := '{}'::jsonb;
      FOR entry IN SELECT key, val FROM jsonb_each(value) AS x(key,val) LOOP
        IF field_name = 'external_links' AND
           (btv_private.marketplace_key(entry.key) OR btv_private.contains_marketplace(entry.val::text)) THEN
          CONTINUE;
        END IF;
        result := result || jsonb_build_object(entry.key, btv_private.clean_json(entry.val, field_name));
      END LOOP;
      RETURN result;
    ELSE RETURN value;
  END CASE;
END $$;

CREATE FUNCTION btv_private.collect_json(value jsonb, field_name text)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
  result jsonb := '[]'::jsonb;
  entry record;
  item jsonb;
BEGIN
  IF value IS NULL THEN RETURN result; END IF;
  CASE jsonb_typeof(value)
    WHEN 'string' THEN
      RETURN btv_private.extract_links(value #>> '{}', field_name);
    WHEN 'array' THEN
      FOR item IN SELECT e FROM jsonb_array_elements(value) e LOOP
        result := result || btv_private.collect_json(item, field_name);
      END LOOP;
    WHEN 'object' THEN
      FOR entry IN SELECT key, val FROM jsonb_each(value) AS x(key,val) LOOP
        IF field_name = 'external_links' AND btv_private.marketplace_key(entry.key)
           AND NOT btv_private.contains_marketplace(entry.val::text) THEN
          result := result || jsonb_build_array(jsonb_build_object('field',field_name,'url',
            CASE WHEN jsonb_typeof(entry.val)='string' THEN entry.val #>> '{}' ELSE entry.val::text END));
        ELSE
          result := result || btv_private.collect_json(entry.val, field_name);
        END IF;
      END LOOP;
    ELSE NULL;
  END CASE;
  RETURN result;
END $$;

CREATE FUNCTION btv_private.divert_links()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  rowdata jsonb := to_jsonb(NEW);
  changes jsonb := '{}'::jsonb;
  removed jsonb := '[]'::jsonb;
  found_links jsonb;
  entry record;
  cleaned jsonb;
BEGIN
  IF NOT btv_private.contains_marketplace(rowdata::text)
     AND NOT (TG_TABLE_NAME='btv_makers' AND EXISTS (
       SELECT 1 FROM jsonb_object_keys(
         CASE WHEN jsonb_typeof(rowdata->'external_links')='object' THEN rowdata->'external_links' ELSE '{}'::jsonb END
       ) k WHERE btv_private.marketplace_key(k)
     )) THEN
    RETURN NEW;
  END IF;

  FOR entry IN SELECT key, val FROM jsonb_each(rowdata) AS x(key,val) LOOP
    found_links := CASE
      WHEN entry.key='external_links' THEN btv_private.collect_json(entry.val,entry.key)
      WHEN jsonb_typeof(entry.val)='string' THEN btv_private.extract_links(entry.val #>> '{}',entry.key)
      ELSE btv_private.collect_json(entry.val,entry.key)
    END;
    IF jsonb_array_length(found_links)>0 THEN
      removed := removed || found_links;
      cleaned := btv_private.clean_json(entry.val,entry.key);
      changes := changes || jsonb_build_object(entry.key,cleaned);
    END IF;
  END LOOP;

  IF jsonb_array_length(removed)>0 THEN
    SELECT coalesce(jsonb_agg(x ORDER BY ord),'[]'::jsonb) INTO removed
    FROM (SELECT x,min(ord) ord FROM jsonb_array_elements(removed) WITH ORDINALITY a(x,ord) GROUP BY x) d;

    IF TG_TABLE_NAME='btv_products' THEN
      SET CONSTRAINTS public.btv_product_sources_product_id_fkey DEFERRED;
      INSERT INTO public.btv_product_sources(product_id,source_url,source_author,private_links)
      VALUES (
        NEW.id,
        CASE WHEN changes ? 'external_reference_url'
          AND NOT EXISTS (SELECT 1 FROM public.btv_product_sources s WHERE s.source_url=rowdata->>'external_reference_url')
          THEN rowdata->>'external_reference_url' ELSE NULL END,
        CASE WHEN changes ? 'external_reference_url' THEN 'Original listing' ELSE NULL END,
        removed
      )
      ON CONFLICT (product_id) DO UPDATE SET
        private_links=public.btv_product_sources.private_links || (
          SELECT coalesce(jsonb_agg(x),'[]'::jsonb)
          FROM jsonb_array_elements(excluded.private_links) x
          WHERE NOT public.btv_product_sources.private_links @> jsonb_build_array(x)
        ),
        source_url=CASE
          WHEN public.btv_product_sources.source_url IS NULL
            AND NOT EXISTS (SELECT 1 FROM public.btv_product_sources s WHERE s.source_url=excluded.source_url)
          THEN excluded.source_url ELSE public.btv_product_sources.source_url END,
        is_carousel=public.btv_product_sources.is_carousel;

    ELSIF TG_TABLE_NAME='btv_makers' THEN
      SET CONSTRAINTS btv_maker_sources_maker_id_fkey, btv_maker_sources_shop_id_fkey DEFERRED;
      INSERT INTO public.btv_maker_sources(maker_id,private_links)
      VALUES (NEW.id,removed)
      ON CONFLICT (maker_id) DO UPDATE SET
        private_links=public.btv_maker_sources.private_links || (
          SELECT coalesce(jsonb_agg(x),'[]'::jsonb)
          FROM jsonb_array_elements(excluded.private_links) x
          WHERE NOT public.btv_maker_sources.private_links @> jsonb_build_array(x)
        ),
        updated_at=now();

    ELSIF TG_TABLE_NAME='btv_shops' THEN
      SET CONSTRAINTS btv_maker_sources_maker_id_fkey, btv_maker_sources_shop_id_fkey DEFERRED;
      INSERT INTO public.btv_maker_sources(shop_id,private_links)
      VALUES (NEW.id,removed)
      ON CONFLICT (shop_id) DO UPDATE SET
        private_links=public.btv_maker_sources.private_links || (
          SELECT coalesce(jsonb_agg(x),'[]'::jsonb)
          FROM jsonb_array_elements(excluded.private_links) x
          WHERE NOT public.btv_maker_sources.private_links @> jsonb_build_array(x)
        ),
        updated_at=now();
    END IF;

    IF TG_OP = 'UPDATE' AND TG_TABLE_NAME = 'btv_makers' AND changes ? 'external_links' THEN
      IF jsonb_typeof(rowdata->'external_links')='object' AND jsonb_typeof(to_jsonb(OLD)->'external_links')='object' THEN
        FOR entry IN SELECT key, val FROM jsonb_each(rowdata->'external_links') AS x(key,val) LOOP
          IF NOT ((changes->'external_links') ? entry.key)
             AND (to_jsonb(OLD)->'external_links') ? entry.key
             AND NOT btv_private.marketplace_key(entry.key)
             AND NOT btv_private.contains_marketplace((to_jsonb(OLD)->'external_links'->entry.key)::text) THEN
            changes := jsonb_set(changes, ARRAY['external_links',entry.key], to_jsonb(OLD)->'external_links'->entry.key, true);
          END IF;
        END LOOP;
      END IF;
    END IF;

      NEW := jsonb_populate_record(NEW, rowdata || changes);
  END IF;
  RETURN NEW;
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA btv_private FROM PUBLIC, anon, authenticated;

CREATE TRIGGER btv_divert_marketplace_links BEFORE INSERT OR UPDATE ON public.btv_makers
FOR EACH ROW EXECUTE FUNCTION btv_private.divert_links();
CREATE TRIGGER btv_divert_marketplace_links BEFORE INSERT OR UPDATE ON public.btv_products
FOR EACH ROW EXECUTE FUNCTION btv_private.divert_links();
CREATE TRIGGER btv_divert_marketplace_links BEFORE INSERT OR UPDATE ON public.btv_shops
FOR EACH ROW EXECUTE FUNCTION btv_private.divert_links();

UPDATE public.btv_makers m SET external_links=m.external_links
 WHERE btv_private.contains_marketplace(to_jsonb(m)::text)
    OR (jsonb_typeof(m.external_links)='object' AND m.external_links ? 'etsy');
UPDATE public.btv_products p SET external_reference_url=p.external_reference_url
 WHERE btv_private.contains_marketplace(to_jsonb(p)::text);
UPDATE public.btv_shops s SET description=s.description
 WHERE btv_private.contains_marketplace(to_jsonb(s)::text);

-- Preserve the original seed sources on a fresh installation as well.
INSERT INTO public.btv_maker_sources(maker_id,private_links)
SELECT m.id, jsonb_build_array(jsonb_build_object('field','external_links','url','https://www.etsy.com/shop/LadyJayneStudio'))
FROM public.btv_makers m WHERE m.slug='ladyjaynestudio'
ON CONFLICT (maker_id) DO NOTHING;

INSERT INTO public.btv_product_sources(product_id,source_url,source_author,private_links)
SELECT p.id,v.url,'Original listing',jsonb_build_array(jsonb_build_object('field','external_reference_url','url',v.url))
FROM (VALUES
  ('ladyjayne-lavender-shea-soap-special-3-bars', 'https://www.etsy.com/listing/4631843291/lavender-and-shea-butter-soap-special-3'),
  ('ladyjayne-honey-and-oats-natural-soap', 'https://www.etsy.com/listing/4483638386/honey-and-oats-natural-soap'),
  ('ladyjayne-natural-lemon-dish-soap-refills', 'https://www.etsy.com/listing/4448357938/natural-dish-soap-bars-and-refills'),
  ('ladyjayne-sage-and-cedar-cacao-butter-soap', 'https://www.etsy.com/listing/4439598208/natural-sage-and-cedar-cacao-butter-soap'),
  ('ladyjayne-vanilla-cacao-butter-soap', 'https://www.etsy.com/listing/4431506649/natural-vanilla-and-cacao-butter-soap'),
  ('ladyjayne-dish-soap-ramekin-and-scrub-brush', 'https://www.etsy.com/listing/4395349775/natural-dish-soap-with-ramiken-and'),
  ('ladyjayne-unscented-shea-calendula-soap', 'https://www.etsy.com/listing/4352702367/unscented-shea-butter-face-and-body-soap'),
  ('ladyjayne-handmade-lavender-soap', 'https://www.etsy.com/listing/4352683674/handmade-lavender-soap-cacao-butter-and'),
  ('ladyjayne-natural-coffee-scrub-soap', 'https://www.etsy.com/listing/4352690769/natural-coffee-scrub-soap'),
  ('ladyjayne-fine-art-print-love-what-you-do', 'https://www.etsy.com/listing/4320166186/fine-art-print-love-what-you-do'),
  ('ladyjayne-fine-art-print-blooming-mind', 'https://www.etsy.com/listing/4320157900/fine-art-print-blooming-mind'),
  ('ladyjayne-fine-art-print-when-it-hits-you', 'https://www.etsy.com/listing/1881974129/fine-art-print-when-it-hits-you-you-feel'),
  ('ladyjayne-fine-art-print-series-1618-2', 'https://www.etsy.com/listing/1881965787/fine-art-print-series-1618-2')
) v(slug,url)
JOIN public.btv_products p ON p.slug=v.slug
ON CONFLICT DO NOTHING;

CREATE OR REPLACE VIEW public.btv_public_products
WITH (security_barrier=true, security_invoker=false) AS
SELECT id,
    shop_id,
    maker_id,
    slug,
    title,
        CASE
            WHEN price_pending THEN NULLIF(btrim(regexp_replace(regexp_replace(subtitle, '\$[[:space:]]*[0-9][0-9,]*(\.[0-9]{1,2})?([[:space:]]*(an hour|per hour|/[[:space:]]*(hour|hr)))?'::text, ''::text, 'gi'::text), '[Pp][Rr][Ii][Cc][Ee][[:space:]]+[Pp][Ee][Nn][Dd][Ii][Nn][Gg]'::text, ''::text, 'g'::text)), ''::text)
            ELSE subtitle
        END AS subtitle,
        CASE
            WHEN price_pending THEN NULLIF(btrim(regexp_replace(regexp_replace(story, '\$[[:space:]]*[0-9][0-9,]*(\.[0-9]{1,2})?([[:space:]]*(an hour|per hour|/[[:space:]]*(hour|hr)))?'::text, ''::text, 'gi'::text), '[Pp][Rr][Ii][Cc][Ee][[:space:]]+[Pp][Ee][Nn][Dd][Ii][Nn][Gg]'::text, ''::text, 'g'::text)), ''::text)
            ELSE story
        END AS story,
    category,
        CASE
            WHEN price_pending THEN NULLIF(btrim(regexp_replace(regexp_replace(ingredients_materials, '\$[[:space:]]*[0-9][0-9,]*(\.[0-9]{1,2})?([[:space:]]*(an hour|per hour|/[[:space:]]*(hour|hr)))?'::text, ''::text, 'gi'::text), '[Pp][Rr][Ii][Cc][Ee][[:space:]]+[Pp][Ee][Nn][Dd][Ii][Nn][Gg]'::text, ''::text, 'g'::text)), ''::text)
            ELSE ingredients_materials
        END AS ingredients_materials,
        CASE
            WHEN price_pending THEN NULLIF(btrim(regexp_replace(regexp_replace(size_weight, '\$[[:space:]]*[0-9][0-9,]*(\.[0-9]{1,2})?([[:space:]]*(an hour|per hour|/[[:space:]]*(hour|hr)))?'::text, ''::text, 'gi'::text), '[Pp][Rr][Ii][Cc][Ee][[:space:]]+[Pp][Ee][Nn][Dd][Ii][Nn][Gg]'::text, ''::text, 'g'::text)), ''::text)
            ELSE size_weight
        END AS size_weight,
        CASE
            WHEN price_pending THEN NULL::integer
            ELSE price_cents
        END AS price_cents,
        CASE
            WHEN price_pending THEN NULL::text
            ELSE price_note
        END AS price_note,
    photos,
    variants,
    ownership_type,
    consignment_split_bps,
    online_qty,
    instore_qty,
    low_stock_threshold,
    made_to_order,
    gift_wrap_available,
    pickup_main_st,
    pickup_market,
        CASE
            WHEN price_pending THEN NULLIF(btrim(regexp_replace(regexp_replace(pickup_notes, '\$[[:space:]]*[0-9][0-9,]*(\.[0-9]{1,2})?([[:space:]]*(an hour|per hour|/[[:space:]]*(hour|hr)))?'::text, ''::text, 'gi'::text), '[Pp][Rr][Ii][Cc][Ee][[:space:]]+[Pp][Ee][Nn][Dd][Ii][Nn][Gg]'::text, ''::text, 'g'::text)), ''::text)
            ELSE pickup_notes
        END AS pickup_notes,
    accepts_cash,
    accepts_barter_trade,
    moon_tags,
    botanical_tags,
        CASE
            WHEN price_pending THEN NULLIF(btrim(regexp_replace(regexp_replace(allergen_safety_notes, '\$[[:space:]]*[0-9][0-9,]*(\.[0-9]{1,2})?([[:space:]]*(an hour|per hour|/[[:space:]]*(hour|hr)))?'::text, ''::text, 'gi'::text), '[Pp][Rr][Ii][Cc][Ee][[:space:]]+[Pp][Ee][Nn][Dd][Ii][Nn][Gg]'::text, ''::text, 'g'::text)), ''::text)
            ELSE allergen_safety_notes
        END AS allergen_safety_notes,
        CASE
            WHEN price_pending THEN NULLIF(btrim(regexp_replace(regexp_replace(attribution_note, '\$[[:space:]]*[0-9][0-9,]*(\.[0-9]{1,2})?([[:space:]]*(an hour|per hour|/[[:space:]]*(hour|hr)))?'::text, ''::text, 'gi'::text), '[Pp][Rr][Ii][Cc][Ee][[:space:]]+[Pp][Ee][Nn][Dd][Ii][Nn][Gg]'::text, ''::text, 'g'::text)), ''::text)
            ELSE attribution_note
        END AS attribution_note,
    CASE WHEN (p.external_reference_url ~* '(?:^|[^a-z0-9-]|%[0-9a-f]{2})(?:etsy\.(?:com|me)|etsystatic\.com|amazon\.(?:[a-z]{2}\.)?(?:com|co|[a-z]{2})|amzn\.(?:to|eu|asia)|a\.co|ebay\.(?:[a-z]{2}\.)?(?:com|co|[a-z]{2})|myshopify\.com|shopify\.com|shopifypreview\.com|shop\.app|walmart\.com|mercari\.(?:com|jp)|poshmark\.com|depop\.com|bonanza\.com|redbubble\.com|society6\.com|teepublic\.com|zazzle\.com|aliexpress\.(?:com|us)|alibaba\.com|folksy\.com|bigcartel\.com|shop\.tiktok\.com|tiktok\.com/shop|facebook\.com/marketplace|temu\.com|faire\.com|vinted\.(?:com|co\.uk)|notonthehighstreet\.com|goimagine\.com|offerup\.com|craigslist\.org|gumtree\.com)(?:$|[^a-z0-9-])') THEN NULL ELSE p.external_reference_url END AS external_reference_url,
    status,
    approved_by,
    approved_at,
    sort_order,
    created_at,
    updated_at,
    featured_rank,
    related_compendium_ids,
    price_pending,
    listing_type
   FROM btv_products p
  WHERE status = 'published'::text AND listing_type = 'retail'::text;

NOTIFY pgrst, 'reload schema';
