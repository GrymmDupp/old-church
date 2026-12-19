-- M05: Community member locale, is_guild_leader() helper, and community_map_pins + review helpers.
-- Strictly community-side only. Additive and idempotent.

-- 1. Optional private member locale (community only, owner only; no admin read)
create table if not exists public.community_member_locale (
  user_id        uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  postal_code    text check (postal_code is null or postal_code ~ '^[0-9]{5}$'),
  state_code     text check (state_code is null or state_code ~ '^[A-Z]{2}$'),
  usda_zone      text check (usda_zone is null or usda_zone ~ '^(1[0-3]|[1-9])[ab]?$'),
  bioregion      text check (bioregion is null or bioregion in (
                   'great_lakes_midwest','northeast_appalachian','southeast_gulf',
                   'plains_prairie','rocky_mountain_high_desert','southwest_arid',
                   'pacific_northwest_west_coast')),
  timezone       text check (timezone is null or length(timezone) between 2 and 64),
  center_lat     double precision check (center_lat is null or center_lat between -90 and 90),
  center_lon     double precision check (center_lon is null or center_lon between -180 and 180),
  use_for_map    boolean not null default true,
  updated_at     timestamptz not null default now()
);

create or replace function public.touch_community_member_locale()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists community_member_locale_touch on public.community_member_locale;
create trigger community_member_locale_touch before update on public.community_member_locale
  for each row execute function public.touch_community_member_locale();

alter table public.community_member_locale enable row level security;
revoke all on public.community_member_locale from anon;
grant select, insert, update, delete on public.community_member_locale to authenticated;

drop policy if exists member_locale_own on public.community_member_locale;
create policy member_locale_own on public.community_member_locale for all to authenticated
  using (user_id = (select auth.uid()) and public.current_profile_role() = 'community')
  with check (user_id = (select auth.uid()) and public.current_profile_role() = 'community');
-- Deliberately no admin read policy.

-- 2. Guild Leader check (Journeyman = Guild Leader, Master = Master)
create or replace function public.is_guild_leader(p_guild_id text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.guild_memberships g
    where g.user_id = auth.uid()
      and g.guild_id = p_guild_id
      and g.rank in ('journeyman','master')
  ) and public.current_profile_role() = 'community'
$$;
revoke all on function public.is_guild_leader(text) from public, anon;
grant execute on function public.is_guild_leader(text) to authenticated;

-- 3. Community map pins (map UI ships in Stage 5; schema & review helpers land in M05)
create table if not exists public.community_map_pins (
  id                   text primary key check (id ~ '^pin--[a-z0-9-]{1,120}$'),
  layer                text not null check (layer in ('wild_foraging','urban_foraging','ancestor_archives','artisan_shops','gatherings')),
  pin_kind             text,
  name                 text not null check (length(name) between 2 and 200),
  summary              text check (summary is null or length(summary) <= 1000),
  address              text,
  city                 text,
  county               text,
  state_code           text check (state_code is null or state_code ~ '^[A-Z]{2}$'),
  postal_code          text,
  lat                  double precision check (lat is null or lat between -90 and 90),
  lon                  double precision check (lon is null or lon between -180 and 180),
  geocode_precision    text check (geocode_precision is null or geocode_precision in ('rooftop','address_range','building','park_centroid','area_centroid','manual')),
  geo_source           text,
  usda_zones           text[] not null default '{}',
  bioregion            text,
  access_notes         text,
  website_url          text check (website_url is null or website_url ~ '^https://'),
  source_urls          text[] not null default '{}',
  guild_ids            text[] not null default '{}',
  codex_entry_ids      text[] not null default '{}',
  event_id             text,
  active_from          timestamptz,
  expires_at           timestamptz,
  status               text not null default 'pending' check (status in ('pending','approved','rejected','archived')),
  review_note          text,
  reviewed_by          uuid references auth.users(id) on delete set null,
  reviewed_at          timestamptz,
  submitted_by         uuid references auth.users(id) on delete set null default auth.uid(),
  last_verified_at     date,
  share_to_purple_door boolean not null default true,
  source_feed          text not null default 'purple_door' check (source_feed in ('purple_door','member_submission','twisted_trails','twisted_deeds')),
  source_ref           text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint pins_external_requires_share check (source_feed in ('purple_door','member_submission') or share_to_purple_door = true),
  constraint pins_member_submission_owner check (source_feed <> 'member_submission' or submitted_by is not null)
);

create index if not exists community_map_pins_layer_idx on public.community_map_pins (layer, status);
create index if not exists community_map_pins_state_idx on public.community_map_pins (state_code);

create or replace function public.community_map_layer_guild(p_layer text)
returns text language sql immutable as $$
  select case p_layer
    when 'wild_foraging' then 'guilds-forager-guild'
    when 'urban_foraging' then 'guilds-forager-guild'
    when 'ancestor_archives' then 'guilds-ancestor-guild'
    when 'artisan_shops' then 'guilds-artisan-guild'
    else null end
$$;

create or replace function public.can_review_map_pin(p_layer text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
      or (public.community_map_layer_guild(p_layer) is not null
          and public.is_guild_leader(public.community_map_layer_guild(p_layer)))
$$;
revoke all on function public.can_review_map_pin(text) from public, anon;
grant execute on function public.can_review_map_pin(text) to authenticated;

-- Guard before update: submitters cannot change moderation/feed columns; reviewers cannot self-approve their own pin.
create or replace function public.guard_community_map_pin_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  req_role text := coalesce(nullif(current_setting('role', true), 'none'), session_user);
  can_rev  boolean := public.can_review_map_pin(old.layer);
begin
  new.updated_at := now();
  if req_role in ('postgres', 'service_role', 'supabase_admin') then
    return new;
  end if;

  if not can_rev then
    if new.status is distinct from old.status
       or new.reviewed_by is distinct from old.reviewed_by
       or new.reviewed_at is distinct from old.reviewed_at
       or new.review_note is distinct from old.review_note
       or new.source_feed is distinct from old.source_feed
       or new.share_to_purple_door is distinct from old.share_to_purple_door
       or new.submitted_by is distinct from old.submitted_by then
      raise exception 'Submitters cannot modify pin review or feed metadata' using errcode = 'insufficient_privilege';
    end if;
    return new;
  end if;

  -- Reviewer (non-admin) cannot approve a pin they submitted themselves
  if not public.is_admin()
     and old.submitted_by is not null
     and old.submitted_by = auth.uid()
     and new.status is distinct from old.status
     and new.status = 'approved' then
    raise exception 'Reviewers cannot approve a pin they submitted themselves' using errcode = 'insufficient_privilege';
  end if;

  if new.status is distinct from old.status and new.status in ('approved','rejected','archived') then
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
  end if;

  return new;
end $$;

drop trigger if exists community_map_pins_guard_update on public.community_map_pins;
create trigger community_map_pins_guard_update before update on public.community_map_pins
  for each row execute function public.guard_community_map_pin_update();

alter table public.community_map_pins enable row level security;
revoke all on public.community_map_pins from anon;
grant select, insert, update, delete on public.community_map_pins to authenticated;

drop policy if exists map_pins_read_public on public.community_map_pins;
create policy map_pins_read_public on public.community_map_pins for select to authenticated
  using ((public.current_profile_role() = 'community' or public.is_admin())
         and status = 'approved' and share_to_purple_door = true
         and (expires_at is null or expires_at > now()));

drop policy if exists map_pins_read_own on public.community_map_pins;
create policy map_pins_read_own on public.community_map_pins for select to authenticated
  using (submitted_by = (select auth.uid()) and public.current_profile_role() = 'community');

drop policy if exists map_pins_read_review on public.community_map_pins;
create policy map_pins_read_review on public.community_map_pins for select to authenticated
  using (public.can_review_map_pin(layer));

drop policy if exists map_pins_submit on public.community_map_pins;
create policy map_pins_submit on public.community_map_pins for insert to authenticated
  with check (submitted_by = (select auth.uid()) and public.current_profile_role() = 'community'
              and status = 'pending' and source_feed = 'member_submission'
              and reviewed_by is null and reviewed_at is null);

drop policy if exists map_pins_edit_own_pending on public.community_map_pins;
create policy map_pins_edit_own_pending on public.community_map_pins for update to authenticated
  using (submitted_by = (select auth.uid()) and status = 'pending' and public.current_profile_role() = 'community')
  with check (submitted_by = (select auth.uid()) and status = 'pending');

drop policy if exists map_pins_delete_own_pending on public.community_map_pins;
create policy map_pins_delete_own_pending on public.community_map_pins for delete to authenticated
  using ((submitted_by = (select auth.uid()) and status = 'pending') or public.is_admin());

drop policy if exists map_pins_review on public.community_map_pins;
create policy map_pins_review on public.community_map_pins for update to authenticated
  using (public.can_review_map_pin(layer)) with check (public.can_review_map_pin(layer));

drop policy if exists map_pins_admin_insert on public.community_map_pins;
create policy map_pins_admin_insert on public.community_map_pins for insert to authenticated
  with check (public.is_admin());

-- Public read view (hides submitter identity, source_feed, source_ref)
create or replace view public.community_map_pins_public
with (security_invoker = true) as
  select id, layer, pin_kind, name, summary, address, city, county, state_code, postal_code,
         lat, lon, geocode_precision, usda_zones, bioregion, access_notes, website_url,
         guild_ids, codex_entry_ids, event_id, active_from, expires_at, last_verified_at
  from public.community_map_pins
  where status = 'approved' and share_to_purple_door = true
    and (expires_at is null or expires_at > now());

revoke all on public.community_map_pins_public from anon;
grant select on public.community_map_pins_public to authenticated;
