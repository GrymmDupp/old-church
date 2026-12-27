-- The Purple Door 2027 Daily Majickal Planner (paid community add-on: planner_2027)
-- Local migration only: DO NOT apply until ready for release review.
-- Strictly community-side; does not touch wedding/couple/vendor tables.
-- Reuses public.is_community_participant(), public.is_admin(), and public.set_updated_at().
--
-- Verified auth.users accounts on old-church (nqqpadkdvvjodoeptyqu) as of 2026-12-26:
--   - gussyandgrymm@gmail.com  (role: admin,     shared Gussy & Grymm owner login) -> PRE-UNLOCKED below
--   - amybakersemail@gmail.com (role: community, member preview/test account)      -> intentionally NOT seeded
--   - gogeogeoff@gmail.com     (role: community, display_name: Grymm)              -> intentionally NOT seeded
-- If Gussy later creates a separate personal email account, insert a matching row with source = 'founder_gift'.

-- ---------------------------------------------------------------------------
-- 1. Reusable paid community add-on entitlements table
-- ---------------------------------------------------------------------------
create table if not exists public.community_addon_entitlements (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  addon_key   text not null check (length(trim(addon_key)) > 0),
  status      text not null default 'active' check (status in ('active', 'revoked', 'gifted')),
  source      text not null default 'purchase' check (length(trim(source)) > 0),
  granted_at  timestamptz not null default now(),
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, addon_key)
);

create index if not exists idx_community_addon_entitlements_addon_status
  on public.community_addon_entitlements (addon_key, status);

drop trigger if exists community_addon_entitlements_set_updated_at on public.community_addon_entitlements;
create trigger community_addon_entitlements_set_updated_at
  before update on public.community_addon_entitlements
  for each row execute function public.set_updated_at();

alter table public.community_addon_entitlements enable row level security;

revoke all on table public.community_addon_entitlements from public, anon;
grant select, insert, update, delete on table public.community_addon_entitlements to authenticated;
grant all on table public.community_addon_entitlements to service_role;

drop policy if exists addon_entitlements_select_own on public.community_addon_entitlements;
create policy addon_entitlements_select_own on public.community_addon_entitlements
  for select to authenticated
  using (
    ((select auth.uid()) = user_id and public.is_community_participant())
    or public.is_admin()
  );

drop policy if exists addon_entitlements_admin_insert on public.community_addon_entitlements;
create policy addon_entitlements_admin_insert on public.community_addon_entitlements
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists addon_entitlements_admin_update on public.community_addon_entitlements;
create policy addon_entitlements_admin_update on public.community_addon_entitlements
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists addon_entitlements_admin_delete on public.community_addon_entitlements;
create policy addon_entitlements_admin_delete on public.community_addon_entitlements
  for delete to authenticated
  using (public.is_admin());

-- Helper: true when the signed-in community participant holds an active/gifted entitlement for p_addon_key.
create or replace function public.has_community_addon(p_addon_key text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    (select auth.uid()) is not null
    and public.is_community_participant()
    and exists (
      select 1
      from public.community_addon_entitlements e
      where e.user_id = (select auth.uid())
        and e.addon_key = p_addon_key
        and e.status in ('active', 'gifted')
    );
$$;

revoke all on function public.has_community_addon(text) from public, anon;
grant execute on function public.has_community_addon(text) to authenticated, service_role;

-- Idempotent seed: pre-unlock planner_2027 for Gussy's verified account as a founder gift.
insert into public.community_addon_entitlements (user_id, addon_key, status, source, notes)
select u.id, 'planner_2027', 'active', 'founder_gift', 'Pre-unlocked for Gussy'
from auth.users u
where lower(u.email) in ('gussyandgrymm@gmail.com')
on conflict (user_id, addon_key) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Day 1 -> Day 366 Letter to Self
-- ---------------------------------------------------------------------------
create table if not exists public.planner_2027_letters (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  planner_year    int not null default 2027 check (planner_year = 2027),
  title           text not null default '',
  body            text not null default '',
  sealed_at       timestamptz,
  unlock_date     date not null default date '2028-01-01',
  reflection_body text not null default '',
  reopened_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (user_id, planner_year)
);

drop trigger if exists planner_2027_letters_set_updated_at on public.planner_2027_letters;
create trigger planner_2027_letters_set_updated_at
  before update on public.planner_2027_letters
  for each row execute function public.set_updated_at();

alter table public.planner_2027_letters enable row level security;

revoke all on table public.planner_2027_letters from public, anon;
grant select, insert, update, delete on table public.planner_2027_letters to authenticated;
grant all on table public.planner_2027_letters to service_role;

drop policy if exists planner_2027_letters_select_own on public.planner_2027_letters;
create policy planner_2027_letters_select_own on public.planner_2027_letters
  for select to authenticated
  using (
    public.is_community_participant()
    and (select auth.uid()) = user_id
    and public.has_community_addon('planner_2027')
  );

drop policy if exists planner_2027_letters_insert_own on public.planner_2027_letters;
create policy planner_2027_letters_insert_own on public.planner_2027_letters
  for insert to authenticated
  with check (
    public.is_community_participant()
    and (select auth.uid()) = user_id
    and public.has_community_addon('planner_2027')
  );

drop policy if exists planner_2027_letters_update_own on public.planner_2027_letters;
create policy planner_2027_letters_update_own on public.planner_2027_letters
  for update to authenticated
  using (
    public.is_community_participant()
    and (select auth.uid()) = user_id
    and public.has_community_addon('planner_2027')
  )
  with check (
    public.is_community_participant()
    and (select auth.uid()) = user_id
    and public.has_community_addon('planner_2027')
  );

drop policy if exists planner_2027_letters_delete_own on public.planner_2027_letters;
create policy planner_2027_letters_delete_own on public.planner_2027_letters
  for delete to authenticated
  using (
    public.is_community_participant()
    and (select auth.uid()) = user_id
    and public.has_community_addon('planner_2027')
  );

-- ---------------------------------------------------------------------------
-- 3. Monthly Planner Spreads (appointments, goals, important dates, notes)
-- ---------------------------------------------------------------------------
create table if not exists public.planner_2027_months (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  planner_year    int not null default 2027 check (planner_year = 2027),
  month           int not null check (month between 1 and 12),
  appointments    jsonb not null default '[]'::jsonb check (jsonb_typeof(appointments) = 'array'),
  goals           jsonb not null default '[]'::jsonb check (jsonb_typeof(goals) = 'array'),
  important_dates jsonb not null default '[]'::jsonb check (jsonb_typeof(important_dates) = 'array'),
  notes           text not null default '',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (user_id, planner_year, month)
);

drop trigger if exists planner_2027_months_set_updated_at on public.planner_2027_months;
create trigger planner_2027_months_set_updated_at
  before update on public.planner_2027_months
  for each row execute function public.set_updated_at();

alter table public.planner_2027_months enable row level security;

revoke all on table public.planner_2027_months from public, anon;
grant select, insert, update, delete on table public.planner_2027_months to authenticated;
grant all on table public.planner_2027_months to service_role;

drop policy if exists planner_2027_months_select_own on public.planner_2027_months;
create policy planner_2027_months_select_own on public.planner_2027_months
  for select to authenticated
  using (
    public.is_community_participant()
    and (select auth.uid()) = user_id
    and public.has_community_addon('planner_2027')
  );

drop policy if exists planner_2027_months_insert_own on public.planner_2027_months;
create policy planner_2027_months_insert_own on public.planner_2027_months
  for insert to authenticated
  with check (
    public.is_community_participant()
    and (select auth.uid()) = user_id
    and public.has_community_addon('planner_2027')
  );

drop policy if exists planner_2027_months_update_own on public.planner_2027_months;
create policy planner_2027_months_update_own on public.planner_2027_months
  for update to authenticated
  using (
    public.is_community_participant()
    and (select auth.uid()) = user_id
    and public.has_community_addon('planner_2027')
  )
  with check (
    public.is_community_participant()
    and (select auth.uid()) = user_id
    and public.has_community_addon('planner_2027')
  );

drop policy if exists planner_2027_months_delete_own on public.planner_2027_months;
create policy planner_2027_months_delete_own on public.planner_2027_months
  for delete to authenticated
  using (
    public.is_community_participant()
    and (select auth.uid()) = user_id
    and public.has_community_addon('planner_2027')
  );

-- ---------------------------------------------------------------------------
-- 4. Daily & Weekly Planner Entries (Day 1: 2027-01-01 through Day 366: 2028-01-01)
-- ---------------------------------------------------------------------------
create table if not exists public.planner_2027_entries (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users(id) on delete cascade,
  entry_date        date not null check (entry_date between date '2027-01-01' and date '2028-01-01'),
  check_in          text not null default '',
  notes             text not null default '',
  soul_care_note    text not null default '',
  tarot_card        text not null default '',
  tarot_reflection  text not null default '',
  wort_of_week_note text not null default '',
  deep_dive_note    text not null default '',
  reminders         jsonb not null default '[]'::jsonb check (jsonb_typeof(reminders) = 'array'),
  wishlist          jsonb not null default '[]'::jsonb check (jsonb_typeof(wishlist) = 'array'),
  mood              text not null default '',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (user_id, entry_date)
);

drop trigger if exists planner_2027_entries_set_updated_at on public.planner_2027_entries;
create trigger planner_2027_entries_set_updated_at
  before update on public.planner_2027_entries
  for each row execute function public.set_updated_at();

alter table public.planner_2027_entries enable row level security;

revoke all on table public.planner_2027_entries from public, anon;
grant select, insert, update, delete on table public.planner_2027_entries to authenticated;
grant all on table public.planner_2027_entries to service_role;

drop policy if exists planner_2027_entries_select_own on public.planner_2027_entries;
create policy planner_2027_entries_select_own on public.planner_2027_entries
  for select to authenticated
  using (
    public.is_community_participant()
    and (select auth.uid()) = user_id
    and public.has_community_addon('planner_2027')
  );

drop policy if exists planner_2027_entries_insert_own on public.planner_2027_entries;
create policy planner_2027_entries_insert_own on public.planner_2027_entries
  for insert to authenticated
  with check (
    public.is_community_participant()
    and (select auth.uid()) = user_id
    and public.has_community_addon('planner_2027')
  );

drop policy if exists planner_2027_entries_update_own on public.planner_2027_entries;
create policy planner_2027_entries_update_own on public.planner_2027_entries
  for update to authenticated
  using (
    public.is_community_participant()
    and (select auth.uid()) = user_id
    and public.has_community_addon('planner_2027')
  )
  with check (
    public.is_community_participant()
    and (select auth.uid()) = user_id
    and public.has_community_addon('planner_2027')
  );

drop policy if exists planner_2027_entries_delete_own on public.planner_2027_entries;
create policy planner_2027_entries_delete_own on public.planner_2027_entries
  for delete to authenticated
  using (
    public.is_community_participant()
    and (select auth.uid()) = user_id
    and public.has_community_addon('planner_2027')
  );
