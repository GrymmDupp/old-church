-- 16-Guild Lessons, Hands-On Tasks & Badges progression tables.
-- Additive and idempotent. Community-side only (never touches weddings/bookings/payments).
-- DO NOT lock any Purple Door Compendium content behind guild ranks.
-- Elder Council recognition stays invitation-only from Gussy & Grymm (never self-claimed).
-- Witchling Guild progress lives strictly on the adult parent/guardian account.

create table if not exists public.guild_task_completions (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users(id) on delete cascade default auth.uid(),
  guild_slug          text not null check (guild_slug ~ '^guilds-[a-z0-9-]{1,60}$'),
  rank_key            text not null check (rank_key in ('seeker', 'apprentice', 'journeyman', 'master')),
  task_id             text not null check (length(task_id) between 1 and 160),
  task_type           text not null check (task_type in ('checkbox', 'bos_entry', 'photo_or_note', 'guild_post', 'peer_review')),
  status              text not null default 'completed' check (status in ('completed', 'pending_review', 'needs_changes')),
  note                text check (note is null or length(note) <= 5000),
  evidence_url        text check (evidence_url is null or (length(evidence_url) <= 2000 and evidence_url ~* '^(https?://|/)')),
  bos_entry_id        uuid references public.journal_entries(id) on delete set null,
  safety_acknowledged boolean not null default false,
  completed_at        timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (user_id, task_id)
);

create index if not exists guild_task_completions_user_guild_idx
  on public.guild_task_completions (user_id, guild_slug);
create index if not exists guild_task_completions_user_rank_idx
  on public.guild_task_completions (user_id, rank_key);
create index if not exists guild_task_completions_bos_entry_idx
  on public.guild_task_completions (bos_entry_id) where bos_entry_id is not null;
create index if not exists guild_task_completions_pending_review_idx
  on public.guild_task_completions (guild_slug, completed_at desc) where status = 'pending_review';

drop trigger if exists guild_task_completions_set_updated_at on public.guild_task_completions;
create trigger guild_task_completions_set_updated_at
  before update on public.guild_task_completions
  for each row execute function public.set_updated_at();

create table if not exists public.guild_member_badges (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  badge_id   text not null check (length(badge_id) between 1 and 160),
  guild_slug text check (guild_slug is null or guild_slug ~ '^guilds-[a-z0-9-]{1,60}$'),
  tier       text not null check (tier in ('seeker', 'apprentice', 'journeyman', 'master', 'milestone')),
  awarded_by uuid references auth.users(id) on delete set null,
  earned_at  timestamptz not null default now(),
  unique (user_id, badge_id)
);

create index if not exists guild_member_badges_user_guild_idx
  on public.guild_member_badges (user_id, guild_slug);
create index if not exists guild_member_badges_badge_idx
  on public.guild_member_badges (badge_id);
create index if not exists guild_member_badges_awarded_by_idx
  on public.guild_member_badges (awarded_by) where awarded_by is not null;

-- RLS: strictly community participants (including admin in community view) for self-scoped rows,
-- plus admin oversight / Elder Council & leader sign-off. Couples, vendor guests, and anon excluded.
alter table public.guild_task_completions enable row level security;
alter table public.guild_member_badges enable row level security;

revoke all on public.guild_task_completions from anon, authenticated;
revoke all on public.guild_member_badges from anon, authenticated;
grant select, insert, update, delete on public.guild_task_completions to authenticated;
grant select, insert, update, delete on public.guild_member_badges to authenticated;

-- guild_task_completions policies
drop policy if exists guild_task_completions_select on public.guild_task_completions;
create policy guild_task_completions_select
  on public.guild_task_completions for select to authenticated
  using (
    (select public.is_admin())
    or ((select public.is_community_participant()) and (select auth.uid()) = user_id)
  );

drop policy if exists guild_task_completions_insert on public.guild_task_completions;
create policy guild_task_completions_insert
  on public.guild_task_completions for insert to authenticated
  with check (
    (select public.is_admin())
    or (
      (select public.is_community_participant())
      and (select auth.uid()) = user_id
      and status in ('completed', 'pending_review')
    )
  );

drop policy if exists guild_task_completions_update on public.guild_task_completions;
create policy guild_task_completions_update
  on public.guild_task_completions for update to authenticated
  using (
    (select public.is_admin())
    or ((select public.is_community_participant()) and (select auth.uid()) = user_id)
  )
  with check (
    (select public.is_admin())
    or (
      (select public.is_community_participant())
      and (select auth.uid()) = user_id
      and status in ('completed', 'pending_review')
    )
  );

drop policy if exists guild_task_completions_delete on public.guild_task_completions;
create policy guild_task_completions_delete
  on public.guild_task_completions for delete to authenticated
  using (
    (select public.is_admin())
    or ((select public.is_community_participant()) and (select auth.uid()) = user_id)
  );

-- guild_member_badges policies
-- Self-paced Seeker, Apprentice & cross-guild milestone badges can be recorded by the member upon completion.
-- Journeyman (Guild Leader), Master, and Elder Council recognition badges require admin / sign-off grant.
drop policy if exists guild_member_badges_select on public.guild_member_badges;
create policy guild_member_badges_select
  on public.guild_member_badges for select to authenticated
  using (
    (select public.is_admin())
    or ((select public.is_community_participant()) and (select auth.uid()) = user_id)
  );

drop policy if exists guild_member_badges_insert on public.guild_member_badges;
create policy guild_member_badges_insert
  on public.guild_member_badges for insert to authenticated
  with check (
    (select public.is_admin())
    or (
      (select public.is_community_participant())
      and (select auth.uid()) = user_id
      and tier in ('seeker', 'apprentice', 'milestone')
      and awarded_by is null
      and badge_id not like '%elder-council%'
    )
  );

drop policy if exists guild_member_badges_update on public.guild_member_badges;
create policy guild_member_badges_update
  on public.guild_member_badges for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists guild_member_badges_delete on public.guild_member_badges;
create policy guild_member_badges_delete
  on public.guild_member_badges for delete to authenticated
  using ((select public.is_admin()));
