-- Stage 3A: Guild Progression Constraint Alignment, Leader/Admin Review RLS & Free Ancestor Core
-- Strictly community-side only. No wedding table, route, or bucket is referenced or changed.
-- Additive and idempotent.

-- 1. Align guild_id CHECK constraints on M04 progression tables to accept both
--    app IDs ('guilds-*', already stored in guild_memberships) and Codex IDs ('guild--*').
do $$
declare
  tbl text;
  cname text;
begin
  foreach tbl in array array[
    'guild_tiers',
    'guild_tracks',
    'guild_contributions',
    'guild_advancement_requests',
    'guild_leaders'
  ] loop
    for cname in
      select conname from pg_constraint
      where conrelid = ('public.' || tbl)::regclass
        and contype = 'c'
        and pg_get_constraintdef(oid) like '%guild_id%'
    loop
      execute format('alter table public.%I drop constraint if exists %I', tbl, cname);
    end loop;
    execute format(
      'alter table public.%I add constraint %I check (guild_id ~ %L)',
      tbl,
      tbl || '_guild_id_format_check',
      '^(guild--|guilds-)[a-z0-9-]{1,60}$'
    );
  end loop;
end $$;

-- 2. Helpful indexes for progression reads and leader/admin review queues.
create index if not exists guild_tracks_guild_tier_idx on public.guild_tracks (guild_id, tier_level, sort_order);
create index if not exists guild_lessons_track_sort_idx on public.guild_lessons (track_id, sort_order);
create index if not exists guild_quiz_lesson_idx on public.guild_quiz_questions (lesson_id);
create index if not exists guild_lesson_progress_user_idx on public.guild_lesson_progress (user_id);
create index if not exists guild_contributions_guild_status_idx on public.guild_contributions (guild_id, status, created_at desc);
create index if not exists guild_advancement_guild_status_idx on public.guild_advancement_requests (guild_id, status, created_at desc);

-- 3. Update is_guild_leader(p_guild_id) to recognize both guild_memberships (journeyman/master)
--    and explicit guild_leaders assignments, normalizing 'guilds-' vs 'guild--' slugs.
create or replace function public.is_guild_leader(p_guild_id text)
returns boolean language sql stable security definer set search_path = public as $$
  with norm as (
    select regexp_replace(coalesce(p_guild_id, ''), '^(guild--|guilds-)', '') as slug
  )
  select public.current_profile_role() = 'community'
    and (
      exists (
        select 1 from public.guild_memberships g, norm n
        where g.user_id = (select auth.uid())
          and regexp_replace(g.guild_id, '^(guild--|guilds-)', '') = n.slug
          and g.rank in ('journeyman', 'master')
      )
      or exists (
        select 1 from public.guild_leaders gl, norm n
        where gl.user_id = (select auth.uid())
          and regexp_replace(gl.guild_id, '^(guild--|guilds-)', '') = n.slug
          and gl.role in ('leader', 'elder', 'admin')
      )
    )
$$;
revoke all on function public.is_guild_leader(text) from public, anon;
grant execute on function public.is_guild_leader(text) to authenticated;

-- 4. Update guard_guild_rank() so designated Guild Leaders may promote members up to 'journeyman',
--    while 'master' remains Admin / Elder Council / service_role only.
create or replace function public.guard_guild_rank()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin()
     or coalesce(nullif(current_setting('role', true), 'none'), session_user) in ('postgres', 'service_role', 'supabase_admin') then
    return new;
  end if;
  if tg_op = 'INSERT' and new.rank <> 'seeker' then
    raise exception 'Members join a guild as seeker; rank is confirmed by the Elder Guild';
  end if;
  if tg_op = 'UPDATE' then
    if new.user_id <> old.user_id or new.guild_id <> old.guild_id then
      raise exception 'Guild membership owner and guild cannot be reassigned';
    end if;
    if new.rank <> old.rank then
      if public.is_guild_leader(new.guild_id)
         and new.user_id <> (select auth.uid())
         and new.rank in ('seeker', 'apprentice', 'journeyman') then
        return new;
      end if;
      raise exception 'Guild rank can only be changed by the owner or an authorized Guild Leader (Master requires Elder/Admin sign-off)';
    end if;
  end if;
  return new;
end $$;

-- 5. Leader & Admin review RLS policies on progression tables.
drop policy if exists guild_tiers_admin_all on public.guild_tiers;
create policy guild_tiers_admin_all on public.guild_tiers for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists guild_tracks_admin_all on public.guild_tracks;
create policy guild_tracks_admin_all on public.guild_tracks for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists guild_lessons_admin_all on public.guild_lessons;
create policy guild_lessons_admin_all on public.guild_lessons for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists guild_quiz_admin_all on public.guild_quiz_questions;
create policy guild_quiz_admin_all on public.guild_quiz_questions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists guild_contrib_review_select on public.guild_contributions;
create policy guild_contrib_review_select on public.guild_contributions for select to authenticated
  using (public.is_admin() or public.is_guild_leader(guild_id));

drop policy if exists guild_contrib_review_update on public.guild_contributions;
create policy guild_contrib_review_update on public.guild_contributions for update to authenticated
  using (public.is_admin() or public.is_guild_leader(guild_id))
  with check (public.is_admin() or public.is_guild_leader(guild_id));

drop policy if exists guild_adv_review_select on public.guild_advancement_requests;
create policy guild_adv_review_select on public.guild_advancement_requests for select to authenticated
  using (public.is_admin() or public.is_guild_leader(guild_id));

drop policy if exists guild_adv_review_update on public.guild_advancement_requests;
create policy guild_adv_review_update on public.guild_advancement_requests for update to authenticated
  using (public.is_admin() or public.is_guild_leader(guild_id))
  with check (public.is_admin() or public.is_guild_leader(guild_id));

drop policy if exists guild_adv_own_delete on public.guild_advancement_requests;
create policy guild_adv_own_delete on public.guild_advancement_requests for delete to authenticated
  using (user_id = (select auth.uid()) and public.current_profile_role() = 'community' and status = 'pending');

drop policy if exists guild_leaders_read on public.guild_leaders;
create policy guild_leaders_read on public.guild_leaders for select to authenticated
  using (public.current_profile_role() in ('community', 'admin'));

drop policy if exists guild_leaders_admin_all on public.guild_leaders;
create policy guild_leaders_admin_all on public.guild_leaders for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists guild_memberships_leader_read on public.guild_memberships;
create policy guild_memberships_leader_read on public.guild_memberships for select to authenticated
  using (public.is_guild_leader(guild_id));

drop policy if exists guild_memberships_leader_promote on public.guild_memberships;
create policy guild_memberships_leader_promote on public.guild_memberships for update to authenticated
  using (public.is_guild_leader(guild_id) and user_id <> (select auth.uid()))
  with check (public.is_guild_leader(guild_id) and user_id <> (select auth.uid()) and rank in ('seeker', 'apprentice', 'journeyman'));

-- 6. Free Ancestor Core: Private Ancestor Altar & Remembrance Dates (owner-only community RLS; NO admin read).
create table if not exists public.ancestor_remembrances (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users(id) on delete cascade default auth.uid(),
  honored_name      text not null check (length(trim(honored_name)) between 1 and 140),
  relationship      text check (relationship is null or length(relationship) <= 120),
  kind              text not null default 'beloved_dead'
                      check (kind in ('beloved_dead','birthday','anniversary','samhain','supernatural_saturday','altar_refresh','place_milestone')),
  remembrance_date  date,
  annual_recurrence boolean not null default true,
  place_note        text check (place_note is null or length(place_note) <= 200),
  era_note          text check (era_note is null or length(era_note) <= 80),
  offering_note     text check (offering_note is null or length(offering_note) <= 400),
  story_note        text check (story_note is null or length(story_note) <= 10000),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists ancestor_remembrances_user_date_idx
  on public.ancestor_remembrances (user_id, remembrance_date, created_at desc);

create or replace function public.touch_ancestor_remembrances()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists ancestor_remembrances_touch on public.ancestor_remembrances;
create trigger ancestor_remembrances_touch before update on public.ancestor_remembrances
  for each row execute function public.touch_ancestor_remembrances();

alter table public.ancestor_remembrances enable row level security;
revoke all on public.ancestor_remembrances from anon;
grant select, insert, update, delete on public.ancestor_remembrances to authenticated;

drop policy if exists ancestor_remembrances_own on public.ancestor_remembrances;
create policy ancestor_remembrances_own on public.ancestor_remembrances for all to authenticated
  using (user_id = (select auth.uid()) and public.current_profile_role() = 'community')
  with check (user_id = (select auth.uid()) and public.current_profile_role() = 'community');
-- Deliberately NO admin read policy (matches Book of Shadows privacy standard).
