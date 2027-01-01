-- Potluck dish sign-up: "What I'm Bringing to the Table".
-- Members add the dish they are bringing to a potluck gathering (Soul Care Sunday Brunch / Supper,
-- Ceremony Day feasts). Community participants see the dish list for each gathering; each member can
-- add, edit and remove only their own dishes; admins (Gussy & Grymm) can read and manage every dish
-- from the Office (/admin/events).
-- Strictly community-side. Additive only: no existing table, policy or row is changed.
-- NOT yet applied to the live Supabase project.

create table if not exists public.community_event_potluck_dishes (
  id            uuid primary key default gen_random_uuid(),
  event_id      text not null check (length(event_id) between 3 and 160),
  user_id       uuid not null references auth.users (id) on delete cascade default auth.uid(),
  display_name  text not null default 'Community member' check (length(display_name) between 1 and 80),
  dish_name     text not null check (length(btrim(dish_name)) between 1 and 120),
  category      text not null default 'other' check (category in ('main', 'side', 'dessert', 'drink', 'other')),
  dietary_note  text check (dietary_note is null or length(dietary_note) <= 200),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.community_event_potluck_dishes is
  'Potluck dish sign-ups ("What I''m Bringing to the Table") for community gatherings. event_id is the gathering id used by /community/events/<event_id>.';
comment on column public.community_event_potluck_dishes.display_name is
  'Snapshot of the member''s profile display name, set by trigger on insert; shown beside the dish.';

-- Listing the dishes for one gathering, in the order they were added.
create index if not exists community_event_potluck_dishes_event_idx
  on public.community_event_potluck_dishes (event_id, created_at);
-- Foreign key to auth.users: look up / cascade a member's dishes.
create index if not exists community_event_potluck_dishes_user_idx
  on public.community_event_potluck_dishes (user_id);

-- Keep the display name honest (taken from the member's profile, never typed by the client),
-- pin ownership and the gathering, and stamp updated_at.
create or replace function public.guard_community_event_potluck_dish()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  prof_name text;
begin
  if tg_op = 'INSERT' then
    if (select auth.uid()) is not null then
      new.user_id := (select auth.uid());
    end if;
    select p.display_name into prof_name from public.profiles p where p.user_id = new.user_id;
    new.display_name := left(coalesce(nullif(btrim(prof_name), ''), 'Community member'), 80);
    new.dish_name := btrim(new.dish_name);
    new.dietary_note := nullif(btrim(coalesce(new.dietary_note, '')), '');
    new.created_at := now();
    new.updated_at := now();
    return new;
  end if;
  -- UPDATE: a dish stays with its member and its gathering.
  new.id := old.id;
  new.user_id := old.user_id;
  new.event_id := old.event_id;
  new.display_name := old.display_name;
  new.created_at := old.created_at;
  new.dish_name := btrim(new.dish_name);
  new.dietary_note := nullif(btrim(coalesce(new.dietary_note, '')), '');
  new.updated_at := now();
  return new;
end $$;
revoke all on function public.guard_community_event_potluck_dish() from public, anon, authenticated;

drop trigger if exists community_event_potluck_dishes_guard on public.community_event_potluck_dishes;
create trigger community_event_potluck_dishes_guard
  before insert or update on public.community_event_potluck_dishes
  for each row execute function public.guard_community_event_potluck_dish();

alter table public.community_event_potluck_dishes enable row level security;
revoke all on public.community_event_potluck_dishes from anon;
grant select, insert, update, delete on public.community_event_potluck_dishes to authenticated;

-- Community participants (members and admins acting as members) see every dish on the table.
drop policy if exists potluck_dishes_participant_read on public.community_event_potluck_dishes;
create policy potluck_dishes_participant_read on public.community_event_potluck_dishes
  for select to authenticated
  using ((select public.is_community_participant()));

-- Members add only their own dishes.
drop policy if exists potluck_dishes_insert_own on public.community_event_potluck_dishes;
create policy potluck_dishes_insert_own on public.community_event_potluck_dishes
  for insert to authenticated
  with check ((select auth.uid()) = user_id and (select public.is_community_participant()));

-- Members edit only their own dishes.
drop policy if exists potluck_dishes_update_own on public.community_event_potluck_dishes;
create policy potluck_dishes_update_own on public.community_event_potluck_dishes
  for update to authenticated
  using ((select auth.uid()) = user_id and (select public.is_community_participant()))
  with check ((select auth.uid()) = user_id and (select public.is_community_participant()));

-- Members remove only their own dishes.
drop policy if exists potluck_dishes_delete_own on public.community_event_potluck_dishes;
create policy potluck_dishes_delete_own on public.community_event_potluck_dishes
  for delete to authenticated
  using ((select auth.uid()) = user_id and (select public.is_community_participant()));

-- Admins manage every dish (Office view). Admin read is already covered by participant read.
drop policy if exists potluck_dishes_admin_manage on public.community_event_potluck_dishes;
create policy potluck_dishes_admin_manage on public.community_event_potluck_dishes
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
