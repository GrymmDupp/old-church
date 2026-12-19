-- M04 community_guild_memberships_multi (Master Build Roadmap §6.1, copied verbatim).
-- Multi-guild membership, default rank 'seeker', fixed guard_guild_rank(), guild progression tables + RLS.
-- Community side only; no wedding table is referenced or changed. Requires M03.
-- Multi-guild membership + 'seeker' rank (additive; keeps existing rows)

do $$
declare pk_cols text;
begin
  select string_agg(a.attname, ',' order by k.ord) into pk_cols
  from pg_constraint c
  join unnest(c.conkey) with ordinality as k(attnum, ord) on true
  join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.attnum
  where c.conrelid = 'public.guild_memberships'::regclass and c.contype = 'p';
  if pk_cols = 'user_id' then
    alter table public.guild_memberships drop constraint guild_memberships_pkey;
    alter table public.guild_memberships add constraint guild_memberships_pkey primary key (user_id, guild_id);
  end if;
end $$;

alter table public.guild_memberships alter column rank set default 'seeker';

create index if not exists guild_memberships_guild_idx on public.guild_memberships (guild_id, rank);

-- Members join as seeker (was: apprentice). Rank changes stay admin/owner only.
create or replace function public.guard_guild_rank()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- NOTE: this function is SECURITY DEFINER, so current_user is always the owner here.
  -- Check the request role instead (existing guard used current_user, which never blocked anyone).
  if public.is_admin()
     or coalesce(nullif(current_setting('role', true), 'none'), session_user) in ('postgres', 'service_role', 'supabase_admin') then
    return new;
  end if;
  if tg_op = 'INSERT' and new.rank <> 'seeker' then
    raise exception 'Members join a guild as seeker; rank is confirmed by the Elder Guild';
  end if;
  if tg_op = 'UPDATE' and (new.rank <> old.rank or new.user_id <> old.user_id or new.guild_id <> old.guild_id) then
    raise exception 'Guild rank can only be changed by the owner';
  end if;
  return new;
end $$;

-- Progression tables (progression plan §3), adapted: public schema, FKs to auth.users, RLS.
create table if not exists public.guild_tiers (
  id uuid primary key default gen_random_uuid(),
  guild_id text not null check (guild_id ~ '^guild--[a-z0-9-]{1,60}$'),
  tier_level smallint not null check (tier_level between 0 and 3),
  name text not null check (length(name) between 1 and 60),
  description text,
  requires_leader_signoff boolean not null default false,
  unique (guild_id, tier_level)
);
create table if not exists public.guild_tracks (
  id uuid primary key default gen_random_uuid(),
  guild_id text not null check (guild_id ~ '^guild--[a-z0-9-]{1,60}$'),
  tier_level smallint not null check (tier_level between 0 and 3),
  title text not null, summary text, sort_order int not null default 0,
  published boolean not null default false
);
create table if not exists public.guild_lessons (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references public.guild_tracks(id) on delete cascade,
  title text not null, body_md text,
  codex_entry_ids text[] not null default '{}',
  ezine_article_ids text[] not null default '{}',
  reflection_prompt text,
  is_safety_check boolean not null default false,
  sort_order int not null default 0
);
create table if not exists public.guild_quiz_questions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.guild_lessons(id) on delete cascade,
  question text not null, choices jsonb not null, correct_index smallint,
  explanation text
);
create table if not exists public.guild_lesson_progress (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  lesson_id uuid not null references public.guild_lessons(id) on delete cascade,
  completed_at timestamptz, quiz_score numeric check (quiz_score is null or quiz_score between 0 and 100),
  reflection_text text check (reflection_text is null or length(reflection_text) <= 20000),
  primary key (user_id, lesson_id)
);
create table if not exists public.guild_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  guild_id text not null check (guild_id ~ '^guild--[a-z0-9-]{1,60}$'),
  tier_level smallint check (tier_level is null or tier_level between 0 and 3),
  kind text check (kind is null or kind in ('weekly_focus','ezine','event_help','philanthropy','mentoring')),
  title text, description text, link text,
  status text not null default 'submitted' check (status in ('submitted','approved','needs_changes')),
  reviewed_by uuid references auth.users(id) on delete set null, reviewed_at timestamptz, reviewer_note text,
  created_at timestamptz not null default now()
);
create table if not exists public.guild_advancement_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  guild_id text not null check (guild_id ~ '^guild--[a-z0-9-]{1,60}$'),
  from_tier smallint check (from_tier is null or from_tier between 0 and 3),
  to_tier smallint check (to_tier is null or to_tier between 0 and 3),
  status text not null default 'pending' check (status in ('pending','approved','declined')),
  leader_approved_by uuid references auth.users(id) on delete set null,
  elder_approved_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz, note text,
  created_at timestamptz not null default now()
);
create table if not exists public.guild_leaders (
  user_id uuid not null references auth.users(id) on delete cascade,
  guild_id text not null check (guild_id ~ '^guild--[a-z0-9-]{1,60}$'),
  role text not null default 'leader' check (role in ('leader','elder','admin')),
  primary key (user_id, guild_id, role)
);

-- RLS: curriculum tables readable by signed-in community members + admins when published; progress private.
alter table public.guild_tiers enable row level security;
alter table public.guild_tracks enable row level security;
alter table public.guild_lessons enable row level security;
alter table public.guild_quiz_questions enable row level security;
alter table public.guild_lesson_progress enable row level security;
alter table public.guild_contributions enable row level security;
alter table public.guild_advancement_requests enable row level security;
alter table public.guild_leaders enable row level security;
revoke all on public.guild_tiers, public.guild_tracks, public.guild_lessons, public.guild_quiz_questions,
  public.guild_lesson_progress, public.guild_contributions, public.guild_advancement_requests, public.guild_leaders from anon;
grant select on public.guild_tiers, public.guild_tracks, public.guild_lessons, public.guild_quiz_questions to authenticated;
grant select, insert, update, delete on public.guild_lesson_progress to authenticated;
grant select, insert, update, delete on public.guild_contributions, public.guild_advancement_requests to authenticated;
grant select on public.guild_leaders to authenticated;

drop policy if exists guild_tiers_read on public.guild_tiers;
create policy guild_tiers_read on public.guild_tiers for select to authenticated
  using (public.current_profile_role() in ('community','admin'));
drop policy if exists guild_tracks_read on public.guild_tracks;
create policy guild_tracks_read on public.guild_tracks for select to authenticated
  using (public.current_profile_role() = 'admin' or (published and public.current_profile_role() = 'community'));
drop policy if exists guild_lessons_read on public.guild_lessons;
create policy guild_lessons_read on public.guild_lessons for select to authenticated
  using (public.current_profile_role() = 'admin' or (public.current_profile_role() = 'community'
    and exists (select 1 from public.guild_tracks t where t.id = track_id and t.published)));
drop policy if exists guild_quiz_read on public.guild_quiz_questions;
create policy guild_quiz_read on public.guild_quiz_questions for select to authenticated
  using (public.current_profile_role() in ('community','admin'));
-- Quiz answers: correct_index is visible; grade server-side if quizzes must be tamper-proof (optional).
drop policy if exists guild_progress_own on public.guild_lesson_progress;
create policy guild_progress_own on public.guild_lesson_progress for all to authenticated
  using (user_id = auth.uid() and public.current_profile_role() = 'community')
  with check (user_id = auth.uid() and public.current_profile_role() = 'community');
drop policy if exists guild_contrib_own on public.guild_contributions;
create policy guild_contrib_own on public.guild_contributions for all to authenticated
  using (user_id = auth.uid() and public.current_profile_role() = 'community')
  with check (user_id = auth.uid() and public.current_profile_role() = 'community');
drop policy if exists guild_adv_own on public.guild_advancement_requests;
create policy guild_adv_own on public.guild_advancement_requests for select to authenticated
  using (user_id = auth.uid() and public.current_profile_role() = 'community');
drop policy if exists guild_adv_own_insert on public.guild_advancement_requests;
create policy guild_adv_own_insert on public.guild_advancement_requests for insert to authenticated
  with check (user_id = auth.uid() and public.current_profile_role() = 'community' and status = 'pending'
              and leader_approved_by is null and elder_approved_by is null);
drop policy if exists guild_leaders_read on public.guild_leaders;
create policy guild_leaders_read on public.guild_leaders for select to authenticated
