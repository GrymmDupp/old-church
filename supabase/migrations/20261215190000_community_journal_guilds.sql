-- Community-only member data: a private journal and a guild membership.
-- Clean break: only profiles with role = 'community' can read or write these rows. Couples, vendor_guest
-- accounts and (for the journal) even the owner have no policy that grants access.
-- The guild list itself lives in the Codex snapshot (data/community/codex), not in the database; guild_id
-- is the Codex entry id (e.g. 'guilds-herbalist-guild').

do $$ begin
  create type public.guild_rank as enum ('apprentice', 'journeyman', 'master');
exception when duplicate_object then null; end $$;

create table if not exists public.journal_entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  title       text check (title is null or length(title) <= 200),
  body        text not null check (length(body) between 1 and 20000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists journal_entries_user_idx on public.journal_entries (user_id, created_at desc);

create table if not exists public.guild_memberships (
  user_id     uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  guild_id    text not null check (guild_id ~ '^guilds-[a-z0-9-]{1,60}$'),
  rank        public.guild_rank not null default 'apprentice',
  joined_at   timestamptz not null default now(),
  rank_updated_at timestamptz not null default now()
);

-- Rank is earned, not a button: members can only join as apprentice. Journeyman and master are set
-- by the owner (admin) after the Elder Guild confirms.
create or replace function public.guard_guild_rank()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() or current_user in ('postgres', 'service_role', 'supabase_admin') then
    return new;
  end if;
  if tg_op = 'INSERT' and new.rank <> 'apprentice' then
    raise exception 'Members join a guild as apprentice; rank is confirmed by the Elder Guild';
  end if;
  if tg_op = 'UPDATE' and (new.rank <> old.rank or new.user_id <> old.user_id) then
    raise exception 'Guild rank can only be changed by the owner';
  end if;
  return new;
end $$;

drop trigger if exists guild_memberships_guard on public.guild_memberships;
create trigger guild_memberships_guard before insert or update on public.guild_memberships
  for each row execute function public.guard_guild_rank();

create or replace function public.touch_journal()
returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists journal_entries_touch on public.journal_entries;
create trigger journal_entries_touch before update on public.journal_entries
  for each row execute function public.touch_journal();

alter table public.journal_entries   enable row level security;
alter table public.guild_memberships enable row level security;

revoke all on public.journal_entries, public.guild_memberships from anon;
grant select, insert, update, delete on public.journal_entries to authenticated;
grant select, insert, update, delete on public.guild_memberships to authenticated;  -- update is reachable only through guild_admin_all

-- Journal: private to the community member who wrote it. No admin read policy on purpose.
drop policy if exists journal_own on public.journal_entries;
create policy journal_own on public.journal_entries for all to authenticated
  using (user_id = auth.uid() and public.current_profile_role() = 'community')
  with check (user_id = auth.uid() and public.current_profile_role() = 'community');

-- Guild membership: members manage their own row (join as apprentice, leave); the owner can see and rank.
drop policy if exists guild_own_read on public.guild_memberships;
create policy guild_own_read on public.guild_memberships for select to authenticated
  using (user_id = auth.uid() and public.current_profile_role() = 'community');

drop policy if exists guild_own_join on public.guild_memberships;
create policy guild_own_join on public.guild_memberships for insert to authenticated
  with check (user_id = auth.uid() and public.current_profile_role() = 'community');

drop policy if exists guild_own_leave on public.guild_memberships;
create policy guild_own_leave on public.guild_memberships for delete to authenticated
  using (user_id = auth.uid() and public.current_profile_role() = 'community');

drop policy if exists guild_admin_all on public.guild_memberships;
create policy guild_admin_all on public.guild_memberships for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
