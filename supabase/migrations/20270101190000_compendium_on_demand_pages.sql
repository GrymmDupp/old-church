-- On-demand Compendium pages. No member identity or analytics are stored.
CREATE TABLE IF NOT EXISTS public.compendium_page_requests (
  slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 120),
  term text NOT NULL CHECK (length(btrim(term)) BETWEEN 1 AND 200),
  glossary_definition text NOT NULL DEFAULT '' CHECK (length(glossary_definition) <= 4000),
  category_guess text NOT NULL DEFAULT 'terms' CHECK (length(category_guess) BETWEEN 1 AND 80),
  first_requested_at timestamptz NOT NULL DEFAULT now(),
  last_requested_at timestamptz NOT NULL DEFAULT now(),
  request_count integer NOT NULL DEFAULT 1 CHECK (request_count >= 1),
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'written', 'published'))
);

CREATE TABLE IF NOT EXISTS public.compendium_generated_entries (
  slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 120),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 200),
  category text NOT NULL DEFAULT 'terms' CHECK (length(btrim(category)) BETWEEN 1 AND 80),
  plate_image_url text CHECK (
    plate_image_url IS NULL
    OR plate_image_url ~ '^https://[^[:space:]]+$'
    OR (
      left(plate_image_url, 1) = '/'
      AND left(plate_image_url, 2) <> '//'
      AND position(chr(92) in plate_image_url) = 0
      AND plate_image_url !~ '[[:space:]]'
    )
  ),
  fields jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(fields) IN ('array', 'object')),
  sources jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(sources) = 'array'),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS compendium_generated_entries_published_idx
  ON public.compendium_generated_entries (slug) WHERE status = 'published';

ALTER TABLE public.compendium_page_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.compendium_generated_entries ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.compendium_page_requests FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.compendium_generated_entries FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.compendium_page_requests TO authenticated;
GRANT UPDATE ON public.compendium_page_requests TO authenticated;
GRANT SELECT ON public.compendium_generated_entries TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.compendium_generated_entries TO authenticated;
GRANT ALL ON public.compendium_page_requests, public.compendium_generated_entries TO service_role;

CREATE POLICY compendium_page_requests_admin_read ON public.compendium_page_requests
  FOR SELECT TO authenticated USING ((SELECT public.is_admin()));
CREATE POLICY compendium_page_requests_admin_update ON public.compendium_page_requests
  FOR UPDATE TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));

CREATE POLICY compendium_generated_entries_read ON public.compendium_generated_entries
  FOR SELECT TO anon, authenticated
  USING (status = 'published' OR (SELECT public.is_admin()));
CREATE POLICY compendium_generated_entries_admin_insert ON public.compendium_generated_entries
  FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY compendium_generated_entries_admin_update ON public.compendium_generated_entries
  FOR UPDATE TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY compendium_generated_entries_admin_delete ON public.compendium_generated_entries
  FOR DELETE TO authenticated USING ((SELECT public.is_admin()));

CREATE OR REPLACE FUNCTION public.sync_compendium_generated_entry()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  UPDATE public.compendium_page_requests
     SET status = CASE
       WHEN NEW.status = 'published' THEN 'published'
       ELSE 'written'
     END
   WHERE slug = NEW.slug;
  RETURN NEW;
END;
$$;

CREATE TRIGGER compendium_generated_entries_sync
  BEFORE INSERT OR UPDATE ON public.compendium_generated_entries
  FOR EACH ROW EXECUTE FUNCTION public.sync_compendium_generated_entry();

CREATE OR REPLACE FUNCTION public.request_compendium_page(
  p_slug text,
  p_term text,
  p_glossary_definition text,
  p_category_guess text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  existing_generated text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in to request a page' USING ERRCODE = '42501';
  END IF;
  IF p_slug IS NULL OR length(p_slug) > 120 OR p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     OR p_term IS NULL OR length(btrim(p_term)) NOT BETWEEN 1 AND 200
     OR length(coalesce(p_glossary_definition, '')) > 4000
     OR length(coalesce(p_category_guess, '')) > 80 THEN
    RAISE EXCEPTION 'Invalid page request' USING ERRCODE = '22023';
  END IF;

  -- Serialize requests and publishing for this slug without storing any identity.
  PERFORM pg_advisory_xact_lock(hashtext('compendium-page:' || p_slug));

  SELECT g.status INTO existing_generated
    FROM public.compendium_generated_entries g
   WHERE g.slug = p_slug;

  IF existing_generated = 'published' THEN
    RETURN;
  END IF;

  INSERT INTO public.compendium_page_requests AS q
    (slug, term, glossary_definition, category_guess, status)
  VALUES (
    p_slug,
    btrim(p_term),
    coalesce(p_glossary_definition, ''),
    coalesce(nullif(btrim(p_category_guess), ''), 'terms'),
    CASE WHEN existing_generated = 'draft' THEN 'written' ELSE 'requested' END
  )
  ON CONFLICT (slug) DO UPDATE
    SET request_count = q.request_count + 1,
        last_requested_at = now()
    WHERE q.last_requested_at <= now() - interval '5 seconds'
      AND q.request_count < 2147483647;
END;
$$;

-- Use the same per-slug lock when publishing, so concurrent first visits and publishing stay consistent.
CREATE OR REPLACE FUNCTION public.lock_compendium_generated_entry()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('compendium-page:' || NEW.slug));
  RETURN NEW;
END;
$$;

CREATE TRIGGER compendium_generated_entries_a_lock
  BEFORE INSERT OR UPDATE ON public.compendium_generated_entries
  FOR EACH ROW EXECUTE FUNCTION public.lock_compendium_generated_entry();

-- If a request is inserted directly by an admin or service role, inherit an already published state.
CREATE OR REPLACE FUNCTION public.sync_compendium_new_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.compendium_generated_entries g
     WHERE g.slug = NEW.slug AND g.status = 'published'
  ) THEN
    NEW.status := 'published';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER compendium_page_requests_sync
  BEFORE INSERT ON public.compendium_page_requests
  FOR EACH ROW EXECUTE FUNCTION public.sync_compendium_new_request();

REVOKE ALL ON FUNCTION public.request_compendium_page(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_compendium_page(text, text, text, text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.sync_compendium_generated_entry() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.lock_compendium_generated_entry() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_compendium_new_request() FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';
