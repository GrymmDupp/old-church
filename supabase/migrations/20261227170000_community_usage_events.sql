-- Privacy-safe Beta Interaction Tracking (Beta Pulse).
-- Additive and idempotent. Community side only; never touches wedding tables.
-- NOT YET APPLIED to live Supabase: review before applying.
--
-- Broom-Closet Privacy Promise: this table stores ONLY product-level signals
-- (route path without query string, short sanitized hub/button names, zero-result
-- Compendium search terms, truncated error messages). It must never hold Book of
-- Shadows text, journal entries, private foraging photos/locations, chat messages, or PII.
-- The API route (app/api/community/telemetry/route.ts) enforces this before insert.

create table if not exists public.community_usage_events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users(id) on delete set null default auth.uid(),
  event_type  text not null check (event_type in ('page_view', 'search_empty', 'ui_error', 'feature_tap')),
  route       text not null check (length(route) between 1 and 200),
  label       text check (label is null or length(label) <= 240),
  created_at  timestamptz not null default now()
);

create index if not exists community_usage_events_created_idx
  on public.community_usage_events (created_at desc);
create index if not exists community_usage_events_type_created_idx
  on public.community_usage_events (event_type, created_at desc);
create index if not exists community_usage_events_user_idx
  on public.community_usage_events (user_id) where user_id is not null;

alter table public.community_usage_events enable row level security;

revoke all on public.community_usage_events from anon, authenticated;
grant select, insert on public.community_usage_events to authenticated;
-- No update/delete grants or policies for anyone through the API: events are append-only.

-- Insert: a signed-in community participant (or admin) may only record their own events.
drop policy if exists community_usage_events_insert_own on public.community_usage_events;
create policy community_usage_events_insert_own
  on public.community_usage_events for insert to authenticated
  with check (
    (select public.is_admin())
    or (
      (select auth.uid()) = user_id
      and (select public.is_community_participant())
    )
  );

-- Select: owner/admin only. (public.profiles is keyed by user_id.)
drop policy if exists community_usage_events_admin_select on public.community_usage_events;
create policy community_usage_events_admin_select
  on public.community_usage_events for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.user_id = (select auth.uid()) and p.role = 'admin'
    )
  );
