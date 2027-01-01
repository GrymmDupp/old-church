-- Steward role helpers, community RLS alignment, Office-to-Office messaging, and Fundraisers manager.
-- Wedding/client tables (admins, couples, bookings, stage_history, calendar_milestones, booking_documents,
-- payments, vendors, share_links, guest_uploads, office_calendar_sync_log, office_event_notes,
-- office_venue_busy_dates) remain strictly admin-only via public.is_admin().

-- ---------------------------------------------------------------------------
-- 1. Role helper functions (fixed search_path)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_steward()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND public.current_profile_role() = 'steward'::public.profile_role;
$$;

CREATE OR REPLACE FUNCTION public.is_office_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT public.is_admin() OR public.is_steward();
$$;

CREATE OR REPLACE FUNCTION public.is_community_participant()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT public.current_profile_role() IN (
    'community'::public.profile_role,
    'admin'::public.profile_role,
    'steward'::public.profile_role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_chat_member()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT public.is_admin()
    OR public.current_profile_role() IN (
      'community'::public.profile_role,
      'steward'::public.profile_role
    );
$$;

-- ---------------------------------------------------------------------------
-- 2. Keep all community member features working for stewards
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "audio_practices_read" ON public.audio_practices;
CREATE POLICY "audio_practices_read" ON public.audio_practices
  FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()) OR (published AND (SELECT public.is_community_participant())));

DROP POLICY IF EXISTS "candles_delete_own" ON public.community_candles;
CREATE POLICY "candles_delete_own" ON public.community_candles
  FOR DELETE TO authenticated
  USING (((user_id = (SELECT auth.uid())) AND (SELECT public.is_community_participant())) OR (SELECT public.is_admin()));

DROP POLICY IF EXISTS "candles_read_board" ON public.community_candles;
CREATE POLICY "candles_read_board" ON public.community_candles
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_community_participant())
    AND (((hidden = false) AND (expires_at > now())) OR (user_id = (SELECT auth.uid())) OR (SELECT public.is_admin()))
  );

DROP POLICY IF EXISTS "community_feedback_insert_own" ON public.community_feedback;
CREATE POLICY "community_feedback_insert_own" ON public.community_feedback
  FOR INSERT TO authenticated
  WITH CHECK (
    (user_id = (SELECT auth.uid()))
    AND ((SELECT public.is_community_participant()) OR (public.current_profile_role() = 'vendor_guest'::public.profile_role))
  );

DROP POLICY IF EXISTS "community_items_read" ON public.community_items;
CREATE POLICY "community_items_read" ON public.community_items
  FOR SELECT TO authenticated
  USING (published AND (SELECT public.is_community_participant()));

DROP POLICY IF EXISTS "map_pins_read_public" ON public.community_map_pins;
CREATE POLICY "map_pins_read_public" ON public.community_map_pins
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_community_participant())
    AND (status = 'approved'::text)
    AND (share_to_purple_door = true)
    AND ((expires_at IS NULL) OR (expires_at > now()))
  );

DROP POLICY IF EXISTS "guild_leaders_read" ON public.guild_leaders;
CREATE POLICY "guild_leaders_read" ON public.guild_leaders
  FOR SELECT TO authenticated
  USING ((SELECT public.is_community_participant()));

DROP POLICY IF EXISTS "guild_lessons_read" ON public.guild_lessons;
CREATE POLICY "guild_lessons_read" ON public.guild_lessons
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_admin())
    OR (
      (SELECT public.is_community_participant())
      AND EXISTS (SELECT 1 FROM public.guild_tracks t WHERE t.id = guild_lessons.track_id AND t.published)
    )
  );

DROP POLICY IF EXISTS "guild_quiz_read" ON public.guild_quiz_questions;
CREATE POLICY "guild_quiz_read" ON public.guild_quiz_questions
  FOR SELECT TO authenticated
  USING ((SELECT public.is_community_participant()));

DROP POLICY IF EXISTS "guild_tiers_read" ON public.guild_tiers;
CREATE POLICY "guild_tiers_read" ON public.guild_tiers
  FOR SELECT TO authenticated
  USING ((SELECT public.is_community_participant()));

DROP POLICY IF EXISTS "guild_tracks_read" ON public.guild_tracks;
CREATE POLICY "guild_tracks_read" ON public.guild_tracks
  FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()) OR (published AND (SELECT public.is_community_participant())));

DROP POLICY IF EXISTS "member_uploads_shared_read" ON public.member_uploads;
CREATE POLICY "member_uploads_shared_read" ON public.member_uploads
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.upload_shares s
      WHERE s.upload_id = member_uploads.id
        AND s.revoked_at IS NULL
        AND (
          (s.tier = 'guild_submission'::text AND public.can_review_guild_work(s.guild_id))
          OR (s.tier = 'community_showcase'::text AND s.hidden = false AND (SELECT public.is_community_participant()))
          OR (s.tier = 'community_showcase'::text AND (SELECT public.is_admin()))
        )
    )
  );

DROP POLICY IF EXISTS "sanctuary_project_items_own" ON public.sanctuary_project_items;
CREATE POLICY "sanctuary_project_items_own" ON public.sanctuary_project_items
  FOR ALL TO authenticated
  USING ((user_id = (SELECT auth.uid())) AND (SELECT public.is_community_participant()))
  WITH CHECK ((user_id = (SELECT auth.uid())) AND (SELECT public.is_community_participant()));

DROP POLICY IF EXISTS "sanctuary_project_shares_own" ON public.sanctuary_project_shares;
CREATE POLICY "sanctuary_project_shares_own" ON public.sanctuary_project_shares
  FOR ALL TO authenticated
  USING ((user_id = (SELECT auth.uid())) AND (SELECT public.is_community_participant()))
  WITH CHECK ((user_id = (SELECT auth.uid())) AND (SELECT public.is_community_participant()));

DROP POLICY IF EXISTS "sanctuary_project_shares_showcase" ON public.sanctuary_project_shares;
CREATE POLICY "sanctuary_project_shares_showcase" ON public.sanctuary_project_shares
  FOR SELECT TO authenticated
  USING ((tier = 'community_showcase'::text) AND (revoked_at IS NULL) AND (SELECT public.is_community_participant()));

DROP POLICY IF EXISTS "sanctuary_projects_own" ON public.sanctuary_projects;
CREATE POLICY "sanctuary_projects_own" ON public.sanctuary_projects
  FOR ALL TO authenticated
  USING ((user_id = (SELECT auth.uid())) AND (SELECT public.is_community_participant()))
  WITH CHECK ((user_id = (SELECT auth.uid())) AND (SELECT public.is_community_participant()));

DROP POLICY IF EXISTS "sanctuary_settings_own" ON public.sanctuary_settings;
CREATE POLICY "sanctuary_settings_own" ON public.sanctuary_settings
  FOR ALL TO authenticated
  USING ((user_id = (SELECT auth.uid())) AND (SELECT public.is_community_participant()))
  WITH CHECK ((user_id = (SELECT auth.uid())) AND (SELECT public.is_community_participant()));

DROP POLICY IF EXISTS "sanctuary_working_tables_own" ON public.sanctuary_working_tables;
CREATE POLICY "sanctuary_working_tables_own" ON public.sanctuary_working_tables
  FOR ALL TO authenticated
  USING ((user_id = (SELECT auth.uid())) AND (SELECT public.is_community_participant()))
  WITH CHECK ((user_id = (SELECT auth.uid())) AND (SELECT public.is_community_participant()));

DROP POLICY IF EXISTS "upload_shares_showcase_read" ON public.upload_shares;
CREATE POLICY "upload_shares_showcase_read" ON public.upload_shares
  FOR SELECT TO authenticated
  USING (
    (tier = 'community_showcase'::text)
    AND (revoked_at IS NULL)
    AND (hidden = false)
    AND (SELECT public.is_community_participant())
  );

-- ---------------------------------------------------------------------------
-- 3. Grant Steward Office access on allowed community-management tables ONLY
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "community_feedback_admin_select" ON public.community_feedback;
CREATE POLICY "community_feedback_admin_select" ON public.community_feedback
  FOR SELECT TO authenticated
  USING ((SELECT public.is_office_staff()));

DROP POLICY IF EXISTS "community_feedback_admin_update" ON public.community_feedback;
CREATE POLICY "community_feedback_admin_update" ON public.community_feedback
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_office_staff()))
  WITH CHECK ((SELECT public.is_office_staff()));

DROP POLICY IF EXISTS "community_events_read" ON public.community_events;
CREATE POLICY "community_events_read" ON public.community_events
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_office_staff())
    OR ((status = 'published'::text) AND (visibility = 'community'::text) AND (SELECT public.is_community_participant()))
  );

DROP POLICY IF EXISTS "community_events_admin_insert" ON public.community_events;
CREATE POLICY "community_events_admin_insert" ON public.community_events
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_office_staff()));

DROP POLICY IF EXISTS "community_events_admin_update" ON public.community_events;
CREATE POLICY "community_events_admin_update" ON public.community_events
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_office_staff()))
  WITH CHECK ((SELECT public.is_office_staff()));

DROP POLICY IF EXISTS "community_events_admin_delete" ON public.community_events;
CREATE POLICY "community_events_admin_delete" ON public.community_events
  FOR DELETE TO authenticated
  USING ((SELECT public.is_office_staff()));

DROP POLICY IF EXISTS "rsvps_admin_read" ON public.community_event_rsvps;
CREATE POLICY "rsvps_admin_read" ON public.community_event_rsvps
  FOR SELECT TO authenticated
  USING ((SELECT public.is_office_staff()));

DROP POLICY IF EXISTS "rsvps_admin_update" ON public.community_event_rsvps;
CREATE POLICY "rsvps_admin_update" ON public.community_event_rsvps
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_office_staff()))
  WITH CHECK ((SELECT public.is_office_staff()));

DROP POLICY IF EXISTS "potluck_dishes_admin_manage" ON public.community_event_potluck_dishes;
CREATE POLICY "potluck_dishes_admin_manage" ON public.community_event_potluck_dishes
  FOR ALL TO authenticated
  USING ((SELECT public.is_office_staff()))
  WITH CHECK ((SELECT public.is_office_staff()));

DROP POLICY IF EXISTS "community_usage_events_admin_select" ON public.community_usage_events;
CREATE POLICY "community_usage_events_admin_select" ON public.community_usage_events
  FOR SELECT TO authenticated
  USING ((SELECT public.is_office_staff()));

-- ---------------------------------------------------------------------------
-- 4. Office-to-Office private 1:1 messaging (admin <-> steward)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.office_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  steward_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT office_threads_distinct_users CHECK (admin_user_id <> steward_user_id),
  CONSTRAINT office_threads_unique_pair UNIQUE (admin_user_id, steward_user_id)
);

CREATE INDEX IF NOT EXISTS office_threads_admin_idx ON public.office_threads (admin_user_id);
CREATE INDEX IF NOT EXISTS office_threads_steward_idx ON public.office_threads (steward_user_id);
CREATE INDEX IF NOT EXISTS office_threads_updated_idx ON public.office_threads (updated_at DESC);

ALTER TABLE public.office_threads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "office_threads_select" ON public.office_threads;
CREATE POLICY "office_threads_select" ON public.office_threads
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_office_staff())
    AND ((SELECT auth.uid()) = admin_user_id OR (SELECT auth.uid()) = steward_user_id)
  );

DROP POLICY IF EXISTS "office_threads_insert" ON public.office_threads;
CREATE POLICY "office_threads_insert" ON public.office_threads
  FOR INSERT TO authenticated
  WITH CHECK (
    ((SELECT auth.uid()) = admin_user_id AND (SELECT public.is_admin()))
    OR ((SELECT auth.uid()) = steward_user_id AND (SELECT public.is_steward()))
  );

DROP POLICY IF EXISTS "office_threads_update" ON public.office_threads;
CREATE POLICY "office_threads_update" ON public.office_threads
  FOR UPDATE TO authenticated
  USING (
    (SELECT public.is_office_staff())
    AND ((SELECT auth.uid()) = admin_user_id OR (SELECT auth.uid()) = steward_user_id)
  )
  WITH CHECK (
    (SELECT public.is_office_staff())
    AND ((SELECT auth.uid()) = admin_user_id OR (SELECT auth.uid()) = steward_user_id)
  );

CREATE TABLE IF NOT EXISTS public.office_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES public.office_threads(id) ON DELETE CASCADE,
  sender_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL DEFAULT '',
  attachment_path text,
  attachment_name text,
  attachment_mime text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT office_messages_has_content CHECK (char_length(btrim(body)) > 0 OR attachment_path IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS office_messages_thread_created_idx ON public.office_messages (thread_id, created_at DESC);
CREATE INDEX IF NOT EXISTS office_messages_unread_idx ON public.office_messages (thread_id, sender_user_id) WHERE read_at IS NULL;

ALTER TABLE public.office_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "office_messages_select" ON public.office_messages;
CREATE POLICY "office_messages_select" ON public.office_messages
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_office_staff())
    AND EXISTS (
      SELECT 1 FROM public.office_threads t
      WHERE t.id = office_messages.thread_id
        AND ((SELECT auth.uid()) = t.admin_user_id OR (SELECT auth.uid()) = t.steward_user_id)
    )
  );

DROP POLICY IF EXISTS "office_messages_insert" ON public.office_messages;
CREATE POLICY "office_messages_insert" ON public.office_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.is_office_staff())
    AND sender_user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.office_threads t
      WHERE t.id = office_messages.thread_id
        AND ((SELECT auth.uid()) = t.admin_user_id OR (SELECT auth.uid()) = t.steward_user_id)
    )
  );

DROP POLICY IF EXISTS "office_messages_mark_read" ON public.office_messages;
CREATE POLICY "office_messages_mark_read" ON public.office_messages
  FOR UPDATE TO authenticated
  USING (
    (SELECT public.is_office_staff())
    AND sender_user_id <> (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.office_threads t
      WHERE t.id = office_messages.thread_id
        AND ((SELECT auth.uid()) = t.admin_user_id OR (SELECT auth.uid()) = t.steward_user_id)
    )
  )
  WITH CHECK (
    (SELECT public.is_office_staff())
    AND sender_user_id <> (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.office_threads t
      WHERE t.id = office_messages.thread_id
        AND ((SELECT auth.uid()) = t.admin_user_id OR (SELECT auth.uid()) = t.steward_user_id)
    )
  );

CREATE OR REPLACE FUNCTION public.touch_office_thread_on_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE public.office_threads SET updated_at = now() WHERE id = NEW.thread_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_touch_office_thread ON public.office_messages;
CREATE TRIGGER trg_touch_office_thread
  AFTER INSERT ON public.office_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_office_thread_on_message();

-- Private storage bucket for Office-to-Office attachments
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'office-attachments',
  'office-attachments',
  false,
  15728640,
  ARRAY[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'application/pdf', 'text/plain', 'text/csv',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "office_attachments_read" ON storage.objects;
CREATE POLICY "office_attachments_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'office-attachments'
    AND (SELECT public.is_office_staff())
    AND EXISTS (
      SELECT 1 FROM public.office_threads t
      WHERE t.id::text = (storage.foldername(name))[1]
        AND ((SELECT auth.uid()) = t.admin_user_id OR (SELECT auth.uid()) = t.steward_user_id)
    )
  );

DROP POLICY IF EXISTS "office_attachments_insert" ON storage.objects;
CREATE POLICY "office_attachments_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'office-attachments'
    AND (SELECT public.is_office_staff())
    AND EXISTS (
      SELECT 1 FROM public.office_threads t
      WHERE t.id::text = (storage.foldername(name))[1]
        AND ((SELECT auth.uid()) = t.admin_user_id OR (SELECT auth.uid()) = t.steward_user_id)
    )
  );

DROP POLICY IF EXISTS "office_attachments_update" ON storage.objects;
CREATE POLICY "office_attachments_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'office-attachments'
    AND (SELECT public.is_office_staff())
    AND EXISTS (
      SELECT 1 FROM public.office_threads t
      WHERE t.id::text = (storage.foldername(name))[1]
        AND ((SELECT auth.uid()) = t.admin_user_id OR (SELECT auth.uid()) = t.steward_user_id)
    )
  )
  WITH CHECK (
    bucket_id = 'office-attachments'
    AND (SELECT public.is_office_staff())
    AND EXISTS (
      SELECT 1 FROM public.office_threads t
      WHERE t.id::text = (storage.foldername(name))[1]
        AND ((SELECT auth.uid()) = t.admin_user_id OR (SELECT auth.uid()) = t.steward_user_id)
    )
  );

DROP POLICY IF EXISTS "office_attachments_delete" ON storage.objects;
CREATE POLICY "office_attachments_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'office-attachments'
    AND (SELECT public.is_office_staff())
    AND EXISTS (
      SELECT 1 FROM public.office_threads t
      WHERE t.id::text = (storage.foldername(name))[1]
        AND ((SELECT auth.uid()) = t.admin_user_id OR (SELECT auth.uid()) = t.steward_user_id)
    )
  );

-- ---------------------------------------------------------------------------
-- 5. Fundraisers Manager (community-side + steward/admin office CRUD)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fundraisers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  image_url text,
  start_date date,
  cutoff_date date,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'live', 'closed')),
  pickup_enabled boolean NOT NULL DEFAULT true,
  pickup_details text NOT NULL DEFAULT 'Free pickup at The Old Church with the Purple Door, 101 Main St, Horton, MI.',
  shipping_enabled boolean NOT NULL DEFAULT false,
  shipping_flat_cents integer NOT NULL DEFAULT 0 CHECK (shipping_flat_cents >= 0),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS fundraisers_status_idx ON public.fundraisers (status, start_date DESC);

ALTER TABLE public.fundraisers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "fundraisers_select" ON public.fundraisers;
CREATE POLICY "fundraisers_select" ON public.fundraisers
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_office_staff())
    OR (status = 'live' AND (SELECT public.is_community_participant()))
  );

DROP POLICY IF EXISTS "fundraisers_office_insert" ON public.fundraisers;
CREATE POLICY "fundraisers_office_insert" ON public.fundraisers
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_office_staff()));

DROP POLICY IF EXISTS "fundraisers_office_update" ON public.fundraisers;
CREATE POLICY "fundraisers_office_update" ON public.fundraisers
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_office_staff()))
  WITH CHECK ((SELECT public.is_office_staff()));

DROP POLICY IF EXISTS "fundraisers_office_delete" ON public.fundraisers;
CREATE POLICY "fundraisers_office_delete" ON public.fundraisers
  FOR DELETE TO authenticated
  USING ((SELECT public.is_office_staff()));

CREATE TABLE IF NOT EXISTS public.fundraiser_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fundraiser_id uuid NOT NULL REFERENCES public.fundraisers(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  price_cents integer NOT NULL CHECK (price_cents >= 0),
  quantity_limit integer CHECK (quantity_limit IS NULL OR quantity_limit >= 0),
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS fundraiser_items_fundraiser_idx ON public.fundraiser_items (fundraiser_id, sort_order, created_at);

ALTER TABLE public.fundraiser_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "fundraiser_items_select" ON public.fundraiser_items;
CREATE POLICY "fundraiser_items_select" ON public.fundraiser_items
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_office_staff())
    OR (
      active = true
      AND (SELECT public.is_community_participant())
      AND EXISTS (SELECT 1 FROM public.fundraisers f WHERE f.id = fundraiser_items.fundraiser_id AND f.status = 'live')
    )
  );

DROP POLICY IF EXISTS "fundraiser_items_office_insert" ON public.fundraiser_items;
CREATE POLICY "fundraiser_items_office_insert" ON public.fundraiser_items
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_office_staff()));

DROP POLICY IF EXISTS "fundraiser_items_office_update" ON public.fundraiser_items;
CREATE POLICY "fundraiser_items_office_update" ON public.fundraiser_items
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_office_staff()))
  WITH CHECK ((SELECT public.is_office_staff()));

DROP POLICY IF EXISTS "fundraiser_items_office_delete" ON public.fundraiser_items;
CREATE POLICY "fundraiser_items_office_delete" ON public.fundraiser_items
  FOR DELETE TO authenticated
  USING ((SELECT public.is_office_staff()));

CREATE TABLE IF NOT EXISTS public.fundraiser_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fundraiser_id uuid NOT NULL REFERENCES public.fundraisers(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  member_name text NOT NULL,
  member_email text NOT NULL,
  member_phone text,
  fulfillment_method text NOT NULL CHECK (fulfillment_method IN ('pickup', 'shipping')),
  shipping_address text,
  subtotal_cents integer NOT NULL DEFAULT 0 CHECK (subtotal_cents >= 0),
  shipping_cents integer NOT NULL DEFAULT 0 CHECK (shipping_cents >= 0),
  total_cents integer NOT NULL DEFAULT 0 CHECK (total_cents >= 0),
  status text NOT NULL DEFAULT 'reserved' CHECK (status IN ('new', 'reserved', 'pending_payment', 'paid', 'ready', 'picked_up', 'shipped', 'canceled')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS fundraiser_orders_fundraiser_idx ON public.fundraiser_orders (fundraiser_id, created_at DESC);
CREATE INDEX IF NOT EXISTS fundraiser_orders_user_idx ON public.fundraiser_orders (user_id, created_at DESC);

ALTER TABLE public.fundraiser_orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "fundraiser_orders_select" ON public.fundraiser_orders;
CREATE POLICY "fundraiser_orders_select" ON public.fundraiser_orders
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_office_staff())
    OR (user_id = (SELECT auth.uid()) AND (SELECT public.is_community_participant()))
  );

DROP POLICY IF EXISTS "fundraiser_orders_insert_own" ON public.fundraiser_orders;
CREATE POLICY "fundraiser_orders_insert_own" ON public.fundraiser_orders
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (SELECT public.is_community_participant())
    AND EXISTS (SELECT 1 FROM public.fundraisers f WHERE f.id = fundraiser_orders.fundraiser_id AND f.status = 'live')
  );

DROP POLICY IF EXISTS "fundraiser_orders_office_update" ON public.fundraiser_orders;
CREATE POLICY "fundraiser_orders_office_update" ON public.fundraiser_orders
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_office_staff()))
  WITH CHECK ((SELECT public.is_office_staff()));

DROP POLICY IF EXISTS "fundraiser_orders_office_delete" ON public.fundraiser_orders;
CREATE POLICY "fundraiser_orders_office_delete" ON public.fundraiser_orders
  FOR DELETE TO authenticated
  USING ((SELECT public.is_office_staff()));

CREATE TABLE IF NOT EXISTS public.fundraiser_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.fundraiser_orders(id) ON DELETE CASCADE,
  item_id uuid REFERENCES public.fundraiser_items(id) ON DELETE SET NULL,
  item_name text NOT NULL,
  unit_price_cents integer NOT NULL CHECK (unit_price_cents >= 0),
  quantity integer NOT NULL CHECK (quantity > 0)
);

CREATE INDEX IF NOT EXISTS fundraiser_order_items_order_idx ON public.fundraiser_order_items (order_id);

ALTER TABLE public.fundraiser_order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "fundraiser_order_items_select" ON public.fundraiser_order_items;
CREATE POLICY "fundraiser_order_items_select" ON public.fundraiser_order_items
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_office_staff())
    OR EXISTS (
      SELECT 1 FROM public.fundraiser_orders o
      WHERE o.id = fundraiser_order_items.order_id
        AND o.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "fundraiser_order_items_insert" ON public.fundraiser_order_items;
CREATE POLICY "fundraiser_order_items_insert" ON public.fundraiser_order_items
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.is_office_staff())
    OR EXISTS (
      SELECT 1 FROM public.fundraiser_orders o
      WHERE o.id = fundraiser_order_items.order_id
        AND o.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "fundraiser_order_items_office_update" ON public.fundraiser_order_items;
CREATE POLICY "fundraiser_order_items_office_update" ON public.fundraiser_order_items
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_office_staff()))
  WITH CHECK ((SELECT public.is_office_staff()));

DROP POLICY IF EXISTS "fundraiser_order_items_office_delete" ON public.fundraiser_order_items;
CREATE POLICY "fundraiser_order_items_office_delete" ON public.fundraiser_order_items
  FOR DELETE TO authenticated
  USING ((SELECT public.is_office_staff()));

-- Public storage bucket for fundraiser cover images (office staff write only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'fundraiser-images',
  'fundraiser-images',
  true,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "fundraiser_images_public_read" ON storage.objects;
CREATE POLICY "fundraiser_images_public_read" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'fundraiser-images');

DROP POLICY IF EXISTS "fundraiser_images_office_insert" ON storage.objects;
CREATE POLICY "fundraiser_images_office_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'fundraiser-images' AND (SELECT public.is_office_staff()));

DROP POLICY IF EXISTS "fundraiser_images_office_update" ON storage.objects;
CREATE POLICY "fundraiser_images_office_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'fundraiser-images' AND (SELECT public.is_office_staff()))
  WITH CHECK (bucket_id = 'fundraiser-images' AND (SELECT public.is_office_staff()));

DROP POLICY IF EXISTS "fundraiser_images_office_delete" ON storage.objects;
CREATE POLICY "fundraiser_images_office_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'fundraiser-images' AND (SELECT public.is_office_staff()));
