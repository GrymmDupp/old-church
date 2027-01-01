-- Align fundraisers with the reusable fundraiser suite:
-- program_id, beneficiary, goal_cents, guild_charities, future_ideas, and opt-in donor recognition.

CREATE TABLE IF NOT EXISTS public.fundraiser_guild_charities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guild_id text,
  guild_name text NOT NULL,
  charity_name text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'planned', 'archived')),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS fundraiser_guild_charities_status_idx
  ON public.fundraiser_guild_charities (status, guild_name);

ALTER TABLE public.fundraiser_guild_charities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "fundraiser_guild_charities_select" ON public.fundraiser_guild_charities;
CREATE POLICY "fundraiser_guild_charities_select" ON public.fundraiser_guild_charities
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_office_staff())
    OR (status = 'active' AND (SELECT public.is_community_participant()))
  );

DROP POLICY IF EXISTS "fundraiser_guild_charities_office_insert" ON public.fundraiser_guild_charities;
CREATE POLICY "fundraiser_guild_charities_office_insert" ON public.fundraiser_guild_charities
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_office_staff()));

DROP POLICY IF EXISTS "fundraiser_guild_charities_office_update" ON public.fundraiser_guild_charities;
CREATE POLICY "fundraiser_guild_charities_office_update" ON public.fundraiser_guild_charities
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_office_staff()))
  WITH CHECK ((SELECT public.is_office_staff()));

DROP POLICY IF EXISTS "fundraiser_guild_charities_office_delete" ON public.fundraiser_guild_charities;
CREATE POLICY "fundraiser_guild_charities_office_delete" ON public.fundraiser_guild_charities
  FOR DELETE TO authenticated
  USING ((SELECT public.is_office_staff()));

CREATE TABLE IF NOT EXISTS public.fundraiser_future_ideas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guild_charity_id uuid REFERENCES public.fundraiser_guild_charities(id) ON DELETE SET NULL,
  guild_name text NOT NULL DEFAULT '',
  charity_name text NOT NULL DEFAULT '',
  title text NOT NULL,
  format text NOT NULL DEFAULT '',
  est_potential text NOT NULL DEFAULT '',
  season_priority text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'idea' CHECK (status IN ('idea', 'planned', 'launched', 'archived')),
  notes text NOT NULL DEFAULT '',
  added_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS fundraiser_future_ideas_status_idx
  ON public.fundraiser_future_ideas (status, created_at DESC);

ALTER TABLE public.fundraiser_future_ideas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "fundraiser_future_ideas_office_all" ON public.fundraiser_future_ideas;
CREATE POLICY "fundraiser_future_ideas_office_all" ON public.fundraiser_future_ideas
  FOR ALL TO authenticated
  USING ((SELECT public.is_office_staff()))
  WITH CHECK ((SELECT public.is_office_staff()));

ALTER TABLE public.fundraisers
  ADD COLUMN IF NOT EXISTS program_id text,
  ADD COLUMN IF NOT EXISTS beneficiary text NOT NULL DEFAULT 'The Old Church With The Purple Door',
  ADD COLUMN IF NOT EXISTS goal_cents integer CHECK (goal_cents IS NULL OR goal_cents >= 0),
  ADD COLUMN IF NOT EXISTS event_date date,
  ADD COLUMN IF NOT EXISTS guild_charity_id uuid REFERENCES public.fundraiser_guild_charities(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS fundraisers_program_id_unique
  ON public.fundraisers (program_id)
  WHERE program_id IS NOT NULL;

ALTER TABLE public.fundraiser_orders
  ADD COLUMN IF NOT EXISTS donor_recognition_opt_in boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS donor_display_name text;

-- Opt-in donor recognition list for a live fundraiser: exposes ONLY opted-in display names,
-- never email, phone, address, or non-opted-in orders.
CREATE OR REPLACE FUNCTION public.list_fundraiser_donors(p_fundraiser_id uuid)
RETURNS TABLE (donor_display_name text, created_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT btrim(o.donor_display_name) AS donor_display_name, o.created_at
  FROM public.fundraiser_orders o
  JOIN public.fundraisers f ON f.id = o.fundraiser_id
  WHERE o.fundraiser_id = p_fundraiser_id
    AND f.status = 'live'
    AND (SELECT public.is_community_participant())
    AND o.donor_recognition_opt_in = true
    AND o.status <> 'canceled'
    AND nullif(btrim(coalesce(o.donor_display_name, '')), '') IS NOT NULL
  ORDER BY o.created_at DESC
  LIMIT 200;
$$;

REVOKE ALL ON FUNCTION public.list_fundraiser_donors(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_fundraiser_donors(uuid) TO authenticated, service_role;
