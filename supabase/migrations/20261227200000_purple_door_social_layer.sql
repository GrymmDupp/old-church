-- Purple Door Community Social Layer (Phases 1–3)
-- Additive, idempotent migration. Strictly light-touch reactive moderation only:
-- every member posts freely right away (status = 'published'); flags exist solely
-- for verbal abuse, bullying, harassment, threats, spam, or safety concerns.

-- =====================================================================
-- 1. Profile extensions (optional craft name / handle, bio, sigil, zone, DMs, mute)
-- =====================================================================
alter table public.profiles
  add column if not exists craft_name text,
  add column if not exists bio text,
  add column if not exists avatar_sigil text,
  add column if not exists usda_zone text,
  add column if not exists allow_dms boolean not null default false,
  add column if not exists is_muted boolean not null default false,
  add column if not exists muted_reason text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_craft_name_format_chk'
  ) then
    alter table public.profiles
      add constraint profiles_craft_name_format_chk
      check (craft_name is null or craft_name ~ '^[a-zA-Z0-9._-]{3,30}$');
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'profiles_bio_length_chk'
  ) then
    alter table public.profiles
      add constraint profiles_bio_length_chk
      check (bio is null or char_length(bio) <= 400);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'profiles_avatar_sigil_length_chk'
  ) then
    alter table public.profiles
      add constraint profiles_avatar_sigil_length_chk
      check (avatar_sigil is null or char_length(avatar_sigil) <= 64);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'profiles_usda_zone_format_chk'
  ) then
    alter table public.profiles
      add constraint profiles_usda_zone_format_chk
      check (usda_zone is null or usda_zone ~ '^([3-9]|10)[ab]?$');
  end if;
end $$;

create unique index if not exists profiles_craft_name_lower_uidx
  on public.profiles (lower(craft_name))
  where craft_name is not null;

-- Update handle_new_user to accept optional valid unique craft_name on signup without failing signup.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_raw_craft text;
  v_craft text := null;
begin
  v_raw_craft := nullif(trim(coalesce(new.raw_user_meta_data ->> 'craft_name', '')), '');
  if v_raw_craft is not null and v_raw_craft ~ '^[a-zA-Z0-9._-]{3,30}$' then
    if not exists (
      select 1 from public.profiles p where lower(p.craft_name) = lower(v_raw_craft)
    ) then
      v_craft := v_raw_craft;
    end if;
  end if;

  insert into public.profiles (user_id, role, email, display_name, craft_name)
  values (
    new.id,
    'community',
    new.email,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), ''),
    v_craft
  )
  on conflict (user_id) do nothing;
  return new;
end $$;

-- Helper: check whether the current caller is muted.
create or replace function public.is_current_user_muted()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select p.is_muted from public.profiles p where p.user_id = auth.uid()
  ), false);
$$;

revoke all on function public.is_current_user_muted() from public, anon;
grant execute on function public.is_current_user_muted() to authenticated;

-- Safe member directory projection (NEVER exposes email).
create or replace function public.get_community_member_profiles(p_user_ids uuid[] default null)
returns table (
  user_id uuid,
  display_name text,
  craft_name text,
  bio text,
  avatar_sigil text,
  usda_zone text,
  allow_dms boolean,
  is_muted boolean,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_community_participant() then
    return;
  end if;

  return query
  select
    p.user_id,
    p.display_name,
    p.craft_name,
    p.bio,
    p.avatar_sigil,
    p.usda_zone,
    p.allow_dms,
    p.is_muted,
    p.created_at
  from public.profiles p
  where p.role in ('community', 'admin')
    and (p_user_ids is null or p.user_id = any(p_user_ids))
  order by
    coalesce(nullif(trim(p.craft_name), ''), nullif(trim(p.display_name), ''), 'zz') asc,
    p.created_at asc;
end $$;

revoke all on function public.get_community_member_profiles(uuid[]) from public, anon;
grant execute on function public.get_community_member_profiles(uuid[]) to authenticated;

-- Safe lookup of a single member profile by @craft_name or user_id.
create or replace function public.get_community_profile_by_handle(p_handle text)
returns table (
  user_id uuid,
  display_name text,
  craft_name text,
  bio text,
  avatar_sigil text,
  usda_zone text,
  allow_dms boolean,
  is_muted boolean,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_clean text := ltrim(trim(coalesce(p_handle, '')), '@');
begin
  if auth.uid() is null or not public.is_community_participant() or v_clean = '' then
    return;
  end if;

  return query
  select
    p.user_id,
    p.display_name,
    p.craft_name,
    p.bio,
    p.avatar_sigil,
    p.usda_zone,
    p.allow_dms,
    p.is_muted,
    p.created_at
  from public.profiles p
  where p.role in ('community', 'admin')
    and (lower(p.craft_name) = lower(v_clean) or p.user_id::text = v_clean)
  limit 1;
end $$;

revoke all on function public.get_community_profile_by_handle(text) from public, anon;
grant execute on function public.get_community_profile_by_handle(text) to authenticated;

-- Self-service update of strictly allowed profile fields (cannot touch role, email, or mute status).
create or replace function public.update_my_community_profile(
  p_display_name text,
  p_craft_name text,
  p_bio text,
  p_avatar_sigil text,
  p_usda_zone text,
  p_allow_dms boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_display text := nullif(left(trim(coalesce(p_display_name, '')), 80), '');
  v_craft text := nullif(ltrim(trim(coalesce(p_craft_name, '')), '@'), '');
  v_bio text := nullif(left(trim(coalesce(p_bio, '')), 400), '');
  v_sigil text := nullif(left(trim(coalesce(p_avatar_sigil, '')), 64), '');
  v_zone text := nullif(lower(trim(coalesce(p_usda_zone, ''))), '');
begin
  if v_uid is null or not public.is_community_participant() then
    raise exception 'Not authorized';
  end if;

  if v_craft is not null then
    if v_craft !~ '^[a-zA-Z0-9._-]{3,30}$' then
      raise exception 'Craft name must be 3–30 characters (letters, numbers, dot, underscore, or dash).';
    end if;
    if exists (
      select 1 from public.profiles p
      where lower(p.craft_name) = lower(v_craft) and p.user_id <> v_uid
    ) then
      raise exception 'That craft name is already taken. Try another.';
    end if;
  end if;

  if v_zone is not null and v_zone !~ '^([3-9]|10)[ab]?$' then
    raise exception 'USDA zone should be between 3 and 10 (e.g. 6a).';
  end if;

  update public.profiles
  set
    display_name = v_display,
    craft_name = v_craft,
    bio = v_bio,
    avatar_sigil = v_sigil,
    usda_zone = v_zone,
    allow_dms = coalesce(p_allow_dms, false),
    updated_at = now()
  where user_id = v_uid;
end $$;

revoke all on function public.update_my_community_profile(text, text, text, text, text, boolean) from public, anon;
grant execute on function public.update_my_community_profile(text, text, text, text, text, boolean) to authenticated;

-- Public-to-members guild memberships & badges for member profile pages.
create or replace function public.get_member_public_guilds(p_user_id uuid)
returns table (
  guild_id text,
  rank text,
  joined_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_community_participant() then
    return;
  end if;

  return query
  select gm.guild_id, gm.rank::text, gm.joined_at
  from public.guild_memberships gm
  where gm.user_id = p_user_id
  order by gm.joined_at asc;
end $$;

revoke all on function public.get_member_public_guilds(uuid) from public, anon;
grant execute on function public.get_member_public_guilds(uuid) to authenticated;

create or replace function public.get_member_public_badges(p_user_id uuid)
returns table (
  badge_id text,
  guild_slug text,
  tier text,
  earned_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_community_participant() then
    return;
  end if;

  return query
  select gb.badge_id, gb.guild_slug, gb.tier, gb.earned_at
  from public.guild_member_badges gb
  where gb.user_id = p_user_id
  order by gb.earned_at desc;
end $$;

revoke all on function public.get_member_public_badges(uuid) from public, anon;
grant execute on function public.get_member_public_badges(uuid) to authenticated;

-- Admin-only mute/unmute for civility enforcement.
create or replace function public.admin_set_member_mute(
  p_user_id uuid,
  p_is_muted boolean,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Admin access required';
  end if;

  update public.profiles
  set
    is_muted = coalesce(p_is_muted, false),
    muted_reason = case when coalesce(p_is_muted, false) then nullif(left(trim(coalesce(p_reason, '')), 400), '') else null end,
    updated_at = now()
  where user_id = p_user_id;
end $$;

revoke all on function public.admin_set_member_mute(uuid, boolean, text) from public, anon;
grant execute on function public.admin_set_member_mute(uuid, boolean, text) to authenticated;

-- =====================================================================
-- 2. The Hearth Feed (public.hearth_posts)
-- =====================================================================
create table if not exists public.hearth_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 3000),
  guild_slug text,
  wheel_tag text check (wheel_tag is null or char_length(wheel_tag) <= 60),
  image_path text check (image_path is null or char_length(image_path) <= 260),
  source_kind text not null default 'manual' check (source_kind in ('manual', 'divination', 'foraging', 'showcase', 'altar')),
  source_meta jsonb,
  status text not null default 'published' check (status in ('published', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists hearth_posts_feed_idx
  on public.hearth_posts (status, created_at desc);

create index if not exists hearth_posts_guild_idx
  on public.hearth_posts (guild_slug, status, created_at desc)
  where guild_slug is not null;

create index if not exists hearth_posts_user_idx
  on public.hearth_posts (user_id, created_at desc);

alter table public.hearth_posts enable row level security;

drop policy if exists "hearth_posts_read" on public.hearth_posts;
create policy "hearth_posts_read" on public.hearth_posts
  for select to authenticated
  using (
    (select public.is_admin())
    or (status = 'published' and (select public.is_community_participant()))
    or (user_id = (select auth.uid()) and (select public.is_community_participant()))
  );

drop policy if exists "hearth_posts_insert_own" on public.hearth_posts;
create policy "hearth_posts_insert_own" on public.hearth_posts
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select public.is_community_participant())
    and status = 'published'
    and not (select public.is_current_user_muted())
  );

drop policy if exists "hearth_posts_update_own" on public.hearth_posts;
create policy "hearth_posts_update_own" on public.hearth_posts
  for update to authenticated
  using (user_id = (select auth.uid()) and (select public.is_community_participant()))
  with check (user_id = (select auth.uid()) and (select public.is_community_participant()));

drop policy if exists "hearth_posts_update_admin" on public.hearth_posts;
create policy "hearth_posts_update_admin" on public.hearth_posts
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "hearth_posts_delete" on public.hearth_posts;
create policy "hearth_posts_delete" on public.hearth_posts
  for delete to authenticated
  using (
    (user_id = (select auth.uid()) and (select public.is_community_participant()))
    or (select public.is_admin())
  );

grant select, insert, update, delete on public.hearth_posts to authenticated;

-- =====================================================================
-- 3. Threaded Comments (public.social_comments)
-- =====================================================================
create table if not exists public.social_comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('hearth_post', 'guild_post', 'showcase', 'event', 'altar_candle')),
  target_id text not null check (char_length(trim(target_id)) between 1 and 200),
  parent_id uuid references public.social_comments(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 1500),
  status text not null default 'published' check (status in ('published', 'hidden')),
  created_at timestamptz not null default now()
);

create index if not exists social_comments_target_idx
  on public.social_comments (target_type, target_id, status, created_at asc);

create index if not exists social_comments_parent_idx
  on public.social_comments (parent_id)
  where parent_id is not null;

create index if not exists social_comments_user_idx
  on public.social_comments (user_id, created_at desc);

alter table public.social_comments enable row level security;

drop policy if exists "social_comments_read" on public.social_comments;
create policy "social_comments_read" on public.social_comments
  for select to authenticated
  using (
    (select public.is_admin())
    or (status = 'published' and (select public.is_community_participant()))
    or (user_id = (select auth.uid()) and (select public.is_community_participant()))
  );

drop policy if exists "social_comments_insert_own" on public.social_comments;
create policy "social_comments_insert_own" on public.social_comments
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select public.is_community_participant())
    and status = 'published'
    and not (select public.is_current_user_muted())
  );

drop policy if exists "social_comments_update_admin" on public.social_comments;
create policy "social_comments_update_admin" on public.social_comments
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "social_comments_delete" on public.social_comments;
create policy "social_comments_delete" on public.social_comments
  for delete to authenticated
  using (
    (user_id = (select auth.uid()) and (select public.is_community_participant()))
    or (select public.is_admin())
  );

grant select, insert, update, delete on public.social_comments to authenticated;

-- =====================================================================
-- 4. Witchy Reactions (public.social_reactions)
-- =====================================================================
create table if not exists public.social_reactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('hearth_post', 'guild_post', 'showcase', 'event', 'altar_candle', 'comment')),
  target_id text not null check (char_length(trim(target_id)) between 1 and 200),
  emoji text not null check (emoji in ('🕯️', '🌿', '✨', '💜', '🔥')),
  created_at timestamptz not null default now()
);

create unique index if not exists social_reactions_unique_idx
  on public.social_reactions (user_id, target_type, target_id, emoji);

create index if not exists social_reactions_target_idx
  on public.social_reactions (target_type, target_id);

alter table public.social_reactions enable row level security;

drop policy if exists "social_reactions_read" on public.social_reactions;
create policy "social_reactions_read" on public.social_reactions
  for select to authenticated
  using ((select public.is_community_participant()));

drop policy if exists "social_reactions_insert_own" on public.social_reactions;
create policy "social_reactions_insert_own" on public.social_reactions
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select public.is_community_participant())
  );

drop policy if exists "social_reactions_delete_own" on public.social_reactions;
create policy "social_reactions_delete_own" on public.social_reactions
  for delete to authenticated
  using (
    (user_id = (select auth.uid()) and (select public.is_community_participant()))
    or (select public.is_admin())
  );

grant select, insert, delete on public.social_reactions to authenticated;

-- =====================================================================
-- 5. In-App Notifications (public.community_notifications)
-- =====================================================================
create table if not exists public.community_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  kind text not null check (kind in ('reply', 'reaction', 'mention', 'dm', 'candle', 'moderation')),
  title text not null check (char_length(trim(title)) between 1 and 180),
  body text check (body is null or char_length(body) <= 400),
  href text check (href is null or (char_length(href) <= 300 and href like '/%')),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists community_notifications_inbox_idx
  on public.community_notifications (user_id, read_at, created_at desc);

alter table public.community_notifications enable row level security;

drop policy if exists "community_notifications_select_own" on public.community_notifications;
create policy "community_notifications_select_own" on public.community_notifications
  for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_community_participant()));

drop policy if exists "community_notifications_insert" on public.community_notifications;
create policy "community_notifications_insert" on public.community_notifications
  for insert to authenticated
  with check (
    (select public.is_community_participant())
    and (
      (actor_id = (select auth.uid()) and user_id <> (select auth.uid()))
      or (select public.is_admin())
    )
  );

drop policy if exists "community_notifications_update_own" on public.community_notifications;
create policy "community_notifications_update_own" on public.community_notifications
  for update to authenticated
  using (user_id = (select auth.uid()) and (select public.is_community_participant()))
  with check (user_id = (select auth.uid()) and (select public.is_community_participant()));

drop policy if exists "community_notifications_delete_own" on public.community_notifications;
create policy "community_notifications_delete_own" on public.community_notifications
  for delete to authenticated
  using (user_id = (select auth.uid()) and (select public.is_community_participant()));

grant select, insert, update, delete on public.community_notifications to authenticated;

-- =====================================================================
-- 6. Light-touch Civility Flags (public.community_moderation_flags)
--    No pre-approval settings, no pending queue — members post freely.
-- =====================================================================
create table if not exists public.community_moderation_flags (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users(id) on delete set null,
  target_type text not null check (target_type in ('hearth_post', 'comment', 'dm_message', 'member')),
  target_id text not null check (char_length(trim(target_id)) between 1 and 200),
  reason_code text not null default 'verbal_abuse' check (reason_code in ('verbal_abuse', 'harassment_threats', 'spam_scam', 'other_safety')),
  reason text check (reason is null or char_length(reason) <= 1000),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  admin_notes text check (admin_notes is null or char_length(admin_notes) <= 1000),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists community_moderation_flags_status_idx
  on public.community_moderation_flags (status, created_at desc);

alter table public.community_moderation_flags enable row level security;

drop policy if exists "moderation_flags_select" on public.community_moderation_flags;
create policy "moderation_flags_select" on public.community_moderation_flags
  for select to authenticated
  using (
    (select public.is_admin())
    or (reporter_id = (select auth.uid()) and (select public.is_community_participant()))
  );

drop policy if exists "moderation_flags_insert" on public.community_moderation_flags;
create policy "moderation_flags_insert" on public.community_moderation_flags
  for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and (select public.is_community_participant())
  );

drop policy if exists "moderation_flags_update_admin" on public.community_moderation_flags;
create policy "moderation_flags_update_admin" on public.community_moderation_flags
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "moderation_flags_delete_admin" on public.community_moderation_flags;
create policy "moderation_flags_delete_admin" on public.community_moderation_flags
  for delete to authenticated
  using ((select public.is_admin()));

grant select, insert, update, delete on public.community_moderation_flags to authenticated;

-- =====================================================================
-- 7. Opt-in 1-to-1 DMs & Member Blocks
-- =====================================================================
create table if not exists public.community_member_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint community_member_blocks_not_self check (blocker_id <> blocked_id)
);

alter table public.community_member_blocks enable row level security;

drop policy if exists "member_blocks_select" on public.community_member_blocks;
create policy "member_blocks_select" on public.community_member_blocks
  for select to authenticated
  using (blocker_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "member_blocks_insert_own" on public.community_member_blocks;
create policy "member_blocks_insert_own" on public.community_member_blocks
  for insert to authenticated
  with check (blocker_id = (select auth.uid()) and (select public.is_community_participant()));

drop policy if exists "member_blocks_delete_own" on public.community_member_blocks;
create policy "member_blocks_delete_own" on public.community_member_blocks
  for delete to authenticated
  using (blocker_id = (select auth.uid()) and (select public.is_community_participant()));

grant select, insert, delete on public.community_member_blocks to authenticated;

create table if not exists public.community_dm_threads (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references auth.users(id) on delete cascade,
  user_b uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint community_dm_threads_order_chk check (user_a < user_b),
  constraint community_dm_threads_pair_unique unique (user_a, user_b)
);

create index if not exists community_dm_threads_user_a_idx on public.community_dm_threads (user_a, updated_at desc);
create index if not exists community_dm_threads_user_b_idx on public.community_dm_threads (user_b, updated_at desc);

create table if not exists public.community_dm_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.community_dm_threads(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists community_dm_messages_thread_idx
  on public.community_dm_messages (thread_id, created_at asc);

-- Helper: check if two users have blocked each other either way.
create or replace function public.is_dm_blocked(p_u1 uuid, p_u2 uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.community_member_blocks b
    where (b.blocker_id = p_u1 and b.blocked_id = p_u2)
       or (b.blocker_id = p_u2 and b.blocked_id = p_u1)
  );
$$;

revoke all on function public.is_dm_blocked(uuid, uuid) from public, anon;
grant execute on function public.is_dm_blocked(uuid, uuid) to authenticated;

-- Helper: get recipient's allow_dms flag safely.
create or replace function public.member_allows_dms(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select p.allow_dms from public.profiles p where p.user_id = p_user_id
  ), false);
$$;

revoke all on function public.member_allows_dms(uuid) from public, anon;
grant execute on function public.member_allows_dms(uuid) to authenticated;

-- RPC to open or create a 1-to-1 DM thread safely (checks opt-in & blocks).
create or replace function public.get_or_create_dm_thread(p_other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_a uuid;
  v_b uuid;
  v_id uuid;
begin
  if v_me is null or not public.is_community_participant() then
    raise exception 'Not authorized';
  end if;
  if p_other_user_id is null or p_other_user_id = v_me then
    raise exception 'Choose another member to message.';
  end if;
  if public.is_dm_blocked(v_me, p_other_user_id) then
    raise exception 'Direct messages are blocked between these accounts.';
  end if;

  v_a := least(v_me, p_other_user_id);
  v_b := greatest(v_me, p_other_user_id);

  select t.id into v_id
  from public.community_dm_threads t
  where t.user_a = v_a and t.user_b = v_b;

  if v_id is not null then
    return v_id;
  end if;

  if not public.member_allows_dms(p_other_user_id) then
    raise exception 'This member has direct messages turned off.';
  end if;

  if not public.member_allows_dms(v_me) then
    raise exception 'Turn on direct messages in your Profile settings before starting a new message.';
  end if;

  insert into public.community_dm_threads (user_a, user_b)
  values (v_a, v_b)
  on conflict (user_a, user_b) do update set updated_at = now()
  returning id into v_id;

  return v_id;
end $$;

revoke all on function public.get_or_create_dm_thread(uuid) from public, anon;
grant execute on function public.get_or_create_dm_thread(uuid) to authenticated;

-- Bump thread updated_at whenever a message is inserted.
create or replace function public.touch_dm_thread_on_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.community_dm_threads set updated_at = now() where id = new.thread_id;
  return new;
end $$;

drop trigger if exists trg_touch_dm_thread_on_message on public.community_dm_messages;
create trigger trg_touch_dm_thread_on_message
  after insert on public.community_dm_messages
  for each row execute function public.touch_dm_thread_on_message();

alter table public.community_dm_threads enable row level security;
alter table public.community_dm_messages enable row level security;

drop policy if exists "dm_threads_select" on public.community_dm_threads;
create policy "dm_threads_select" on public.community_dm_threads
  for select to authenticated
  using (
    (select public.is_community_participant())
    and (user_a = (select auth.uid()) or user_b = (select auth.uid()))
  );

drop policy if exists "dm_messages_select" on public.community_dm_messages;
create policy "dm_messages_select" on public.community_dm_messages
  for select to authenticated
  using (
    (select public.is_community_participant())
    and exists (
      select 1 from public.community_dm_threads t
      where t.id = community_dm_messages.thread_id
        and (t.user_a = (select auth.uid()) or t.user_b = (select auth.uid()))
    )
  );

drop policy if exists "dm_messages_insert" on public.community_dm_messages;
create policy "dm_messages_insert" on public.community_dm_messages
  for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and (select public.is_community_participant())
    and not (select public.is_current_user_muted())
    and exists (
      select 1 from public.community_dm_threads t
      where t.id = community_dm_messages.thread_id
        and (t.user_a = (select auth.uid()) or t.user_b = (select auth.uid()))
        and not public.is_dm_blocked(t.user_a, t.user_b)
        and public.member_allows_dms(case when t.user_a = (select auth.uid()) then t.user_b else t.user_a end)
    )
  );

drop policy if exists "dm_messages_update_read" on public.community_dm_messages;
create policy "dm_messages_update_read" on public.community_dm_messages
  for update to authenticated
  using (
    sender_id <> (select auth.uid())
    and (select public.is_community_participant())
    and exists (
      select 1 from public.community_dm_threads t
      where t.id = community_dm_messages.thread_id
        and (t.user_a = (select auth.uid()) or t.user_b = (select auth.uid()))
    )
  )
  with check (
    sender_id <> (select auth.uid())
    and (select public.is_community_participant())
    and exists (
      select 1 from public.community_dm_threads t
      where t.id = community_dm_messages.thread_id
        and (t.user_a = (select auth.uid()) or t.user_b = (select auth.uid()))
    )
  );

grant select on public.community_dm_threads to authenticated;
grant select, insert, update on public.community_dm_messages to authenticated;

-- =====================================================================
-- 8. Private Storage bucket for EXIF-stripped Hearth photos
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'hearth-photos',
  'hearth-photos',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "hearth_photos_select_member" on storage.objects;
create policy "hearth_photos_select_member" on storage.objects
  for select to authenticated
  using (bucket_id = 'hearth-photos' and (select public.is_community_participant()));

drop policy if exists "hearth_photos_insert_own" on storage.objects;
create policy "hearth_photos_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'hearth-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_community_participant())
    and not (select public.is_current_user_muted())
  );

drop policy if exists "hearth_photos_update_own" on storage.objects;
create policy "hearth_photos_update_own" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'hearth-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_community_participant())
  )
  with check (
    bucket_id = 'hearth-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_community_participant())
  );

drop policy if exists "hearth_photos_delete_own_or_admin" on storage.objects;
create policy "hearth_photos_delete_own_or_admin" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'hearth-photos'
    and (
      ((storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_community_participant()))
      or (select public.is_admin())
    )
  );
