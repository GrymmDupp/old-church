-- Roles (clean break), community content, vendor assignments, booking documents.
-- Additive only: new types, tables, functions, triggers, policies, one storage bucket.
--
-- Roles (public.profiles.role)
--   admin        owner; must be listed in public.admins
--   couple       only after an owner invite is linked to a couple record WITH a recorded deposit
--   community    default for every self sign-up; sees only community content
--   vendor_guest account that exists only because it was assigned as a vendor (needs a vendor row)
-- A role never changes automatically: self sign-up is always 'community', and the couple
-- link requires an invited (not self-registered) auth user.

do $$ begin
  create type public.profile_role as enum ('admin', 'couple', 'community', 'vendor_guest');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.community_item_kind as enum ('guild', 'soul_care_sunday', 'event', 'class');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  role         public.profile_role not null default 'community',
  email        text,
  display_name text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists profiles_email_idx on public.profiles (lower(email));

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- vendors can be linked to an (optional) account: community member hired as a vendor
alter table public.vendors add column if not exists user_id uuid references auth.users (id) on delete set null;
create unique index if not exists vendors_booking_user_uniq on public.vendors (booking_id, user_id) where user_id is not null;
create index if not exists vendors_user_idx on public.vendors (user_id) where user_id is not null;

-- ---------------------------------------------------------------- role guard
create or replace function public.guard_profile_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role = 'couple' and not exists (
    select 1 from public.couples c
    where c.user_id = new.user_id and public.booking_has_deposit(c.booking_id)
  ) then
    raise exception 'Role couple requires a couple record with a recorded deposit'
      using errcode = 'check_violation';
  end if;
  if new.role = 'admin' and not exists (select 1 from public.admins a where a.user_id = new.user_id) then
    raise exception 'Role admin requires an entry in public.admins' using errcode = 'check_violation';
  end if;
  if new.role = 'vendor_guest' and not exists (select 1 from public.vendors v where v.user_id = new.user_id) then
    raise exception 'Role vendor_guest requires a vendor assignment' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard_role on public.profiles;
create trigger profiles_guard_role before insert or update of role on public.profiles
  for each row execute function public.guard_profile_role();

-- Every new auth user (self sign-up OR invite) starts as 'community'. Metadata is ignored,
-- so nobody can ask for another role at sign-up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id, role, email, display_name)
  values (new.id, 'community', new.email, nullif(new.raw_user_meta_data ->> 'display_name', ''))
  on conflict (user_id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- existing auth users (if any) become community members; admins are promoted below
insert into public.profiles (user_id, role, email)
select u.id, 'community', u.email from auth.users u
on conflict (user_id) do nothing;

-- ---------------------------------------------------------------- admins <-> profiles
create or replace function public.sync_admin_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    update public.profiles set role = 'community' where user_id = old.user_id and role = 'admin';
    return old;
  end if;
  if exists (select 1 from public.profiles p where p.user_id = new.user_id and p.role = 'couple') then
    raise exception 'A couple account cannot be made an admin' using errcode = 'check_violation';
  end if;
  insert into public.profiles (user_id, role, email) values (new.user_id, 'admin', new.email)
  on conflict (user_id) do update set role = 'admin';
  return new;
end $$;
drop trigger if exists admins_sync_profile on public.admins;
create trigger admins_sync_profile after insert or delete on public.admins
  for each row execute function public.sync_admin_profile();

update public.profiles set role = 'admin' where user_id in (select user_id from public.admins) and role <> 'admin';

-- ---------------------------------------------------------------- couples: invite-only link
-- A couple's account can only be an auth user created by an owner INVITE (invited_at set),
-- with the same email as the couple record, and never an admin/vendor account.
create or replace function public.enforce_couple_invite_only()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is not null and (tg_op = 'INSERT' or new.user_id is distinct from old.user_id) then
    if not exists (
      select 1 from auth.users u
      where u.id = new.user_id and u.invited_at is not null and lower(u.email) = lower(new.email)
    ) then
      raise exception 'Couple accounts are created only by owner invite (self sign-ups never become couples)'
        using errcode = 'check_violation';
    end if;
    if exists (select 1 from public.profiles p where p.user_id = new.user_id and p.role in ('admin', 'vendor_guest')) then
      raise exception 'This account cannot become a couple account' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists couples_invite_only on public.couples;
create trigger couples_invite_only before insert or update of user_id on public.couples
  for each row execute function public.enforce_couple_invite_only();

-- Linking the invited user to the couple record sets role = couple (guard re-checks the deposit).
create or replace function public.sync_couple_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is not null then
    insert into public.profiles (user_id, role, email) values (new.user_id, 'couple', new.email)
    on conflict (user_id) do update set role = 'couple';
  end if;
  return new;
end $$;
drop trigger if exists couples_sync_profile on public.couples;
create trigger couples_sync_profile after insert or update of user_id on public.couples
  for each row execute function public.sync_couple_profile();

-- ---------------------------------------------------------------- vendor assignment guard
create or replace function public.guard_vendor_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is not null and not exists (
    select 1 from public.profiles p where p.user_id = new.user_id and p.role in ('community', 'vendor_guest')
  ) then
    raise exception 'Only community or vendor accounts can be assigned as a vendor' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists vendors_guard_user on public.vendors;
create trigger vendors_guard_user before insert or update of user_id on public.vendors
  for each row execute function public.guard_vendor_user();

-- ---------------------------------------------------------------- helpers
create or replace function public.current_profile_role()
returns public.profile_role language sql stable security definer set search_path = public as $$
  select role from public.profiles where user_id = auth.uid();
$$;

-- couples also need role = couple (defense in depth on top of couple link + deposit + stage)
create or replace function public.is_couple_of(p_booking uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.couples c
    join public.bookings b on b.id = c.booking_id
    where c.booking_id = p_booking
      and c.user_id = auth.uid()
      and public.current_profile_role() = 'couple'
      and public.booking_has_deposit(b.id)
      and b.stage in ('booked', 'planning', 'complete')
  );
$$;

-- ---------------------------------------------------------------- community content (non-wedding)
create table if not exists public.community_items (
  id          uuid primary key default gen_random_uuid(),
  kind        public.community_item_kind not null,
  title       text not null,
  description text,
  schedule    text,          -- human-readable, e.g. "Every Sunday"
  starts_at   timestamptz,
  location    text,
  published   boolean not null default true,
  created_at  timestamptz not null default now()
);
create index if not exists community_items_kind_idx on public.community_items (kind);

-- ---------------------------------------------------------------- booking documents
create table if not exists public.booking_documents (
  id                uuid primary key default gen_random_uuid(),
  booking_id        uuid not null references public.bookings (id) on delete cascade,
  name              text not null,
  storage_path      text not null unique,
  mime_type         text,
  size_bytes        bigint,
  visible_to_couple boolean not null default true,
  uploaded_by       uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now()
);
create index if not exists booking_documents_booking_idx on public.booking_documents (booking_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('booking-documents', 'booking-documents', false, 26214400,
        array['application/pdf', 'image/jpeg', 'image/png', 'text/plain',
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do nothing;

-- ---------------------------------------------------------------- views for restricted surfaces
-- A community member / vendor sees ONLY the assigned booking's logistics: no payments,
-- no contact details, no internal notes, no couple record. Requires a recorded deposit.
create or replace view public.my_vendor_gigs
with (security_barrier = true) as
  select v.id as vendor_id, v.booking_id, v.name, v.role, v.load_in_at, v.notes,
         b.couple_names, b.event_date, b.ceremony_time
  from public.vendors v
  join public.bookings b on b.id = v.booking_id
  where v.user_id is not null
    and v.user_id = auth.uid()
    and public.booking_has_deposit(b.id)
    and b.stage in ('booked', 'planning', 'complete');

revoke all on public.my_vendor_gigs from anon, authenticated;
grant select on public.my_vendor_gigs to authenticated;

-- ---------------------------------------------------------------- RLS
alter table public.profiles          enable row level security;
alter table public.community_items   enable row level security;
alter table public.booking_documents enable row level security;

drop policy if exists profiles_self_read on public.profiles;
create policy profiles_self_read on public.profiles for select to authenticated
  using (user_id = auth.uid());

drop policy if exists profiles_admin_all on public.profiles;
create policy profiles_admin_all on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists community_items_admin_all on public.community_items;
create policy community_items_admin_all on public.community_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- community content is for community + vendor accounts (and the owner), never couples
drop policy if exists community_items_read on public.community_items;
create policy community_items_read on public.community_items for select to authenticated
  using (published and public.current_profile_role() in ('community', 'vendor_guest', 'admin'));

drop policy if exists booking_documents_admin_all on public.booking_documents;
create policy booking_documents_admin_all on public.booking_documents for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists booking_documents_couple_read on public.booking_documents;
create policy booking_documents_couple_read on public.booking_documents for select to authenticated
  using (visible_to_couple and public.is_couple_of(booking_id));

-- an assigned vendor may read ONLY their own vendor row (their notes), nothing else
drop policy if exists vendors_assigned_read on public.vendors;
create policy vendors_assigned_read on public.vendors for select to authenticated
  using (user_id is not null and user_id = auth.uid());

-- storage: booking-documents (folder = booking id)
drop policy if exists booking_documents_admin_all_obj on storage.objects;
create policy booking_documents_admin_all_obj on storage.objects for all to authenticated
  using (bucket_id = 'booking-documents' and public.is_admin())
  with check (bucket_id = 'booking-documents' and public.is_admin());

drop policy if exists booking_documents_couple_read_obj on storage.objects;
create policy booking_documents_couple_read_obj on storage.objects for select to authenticated
  using (
    bucket_id = 'booking-documents'
    and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    and public.is_couple_of(((storage.foldername(name))[1])::uuid)
  );

-- ---------------------------------------------------------------- grants
revoke all on public.profiles, public.community_items, public.booking_documents from anon;
grant select, insert, update, delete on public.profiles, public.community_items, public.booking_documents to authenticated;
grant execute on function public.current_profile_role() to authenticated;
