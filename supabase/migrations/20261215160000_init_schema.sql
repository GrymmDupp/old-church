-- Old Church with the Purple Door — client app schema (MVP)
-- Additive only: creates new types, tables, functions, policies and one storage bucket.
-- Nothing here drops or alters pre-existing objects.
--
-- Access model
--   admin   : Supabase auth user listed in public.admins -> full access
--   couple  : Supabase auth user linked in public.couples (row created only once a
--             deposit payment is recorded) -> read own booking only
--   guest / vendor : no auth. Tokenized share links are resolved server-side with the
--             service role in route handlers / server actions. anon has no table access.


-- ---------------------------------------------------------------- types
do $$ begin
  create type public.booking_stage as enum ('inquiry', 'tour', 'booked', 'planning', 'complete');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_kind as enum ('deposit', 'balance', 'addon', 'refund');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_method as enum ('cash', 'check', 'card', 'venmo', 'paypal', 'zelle', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.share_audience as enum ('guest', 'vendor');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.invite_status as enum ('pending', 'sent', 'accepted', 'failed');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------- helpers
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------- admins
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;

-- ---------------------------------------------------------------- bookings
create table if not exists public.bookings (
  id             uuid primary key default gen_random_uuid(),
  couple_names   text not null,
  primary_email  text not null,
  primary_phone  text,
  event_date     date,
  ceremony_time  text,
  event_type     text not null default 'Wedding',
  package_tier   text,
  base_rate      numeric(10,2) not null default 0 check (base_rate >= 0),
  reception_hold boolean not null default false,
  notes          text,          -- admin-only internal notes
  stage          public.booking_stage not null default 'inquiry',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists bookings_stage_idx on public.bookings (stage);
create index if not exists bookings_event_date_idx on public.bookings (event_date);

drop trigger if exists bookings_set_updated_at on public.bookings;
create trigger bookings_set_updated_at before update on public.bookings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- payments (deposits etc.)
create table if not exists public.payments (
  id             uuid primary key default gen_random_uuid(),
  booking_id     uuid not null references public.bookings (id) on delete cascade,
  kind           public.payment_kind not null,
  amount         numeric(10,2) not null check (amount > 0),
  method         public.payment_method not null default 'other',
  reference      text,                       -- check #, transaction id
  paid_at        timestamptz not null default now(),
  receipt_number text unique,
  receipt_sent_at timestamptz,
  notes          text,
  recorded_by    uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now()
);
create index if not exists payments_booking_idx on public.payments (booking_id);

create or replace function public.booking_has_deposit(p_booking uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.payments p
    where p.booking_id = p_booking and p.kind = 'deposit'
  );
$$;

-- receipt numbers: OC-YYYY-0001
create sequence if not exists public.receipt_number_seq;
create or replace function public.set_receipt_number()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.receipt_number is null then
    new.receipt_number := 'OC-' || to_char(coalesce(new.paid_at, now()), 'YYYY') || '-' ||
      lpad(nextval('public.receipt_number_seq')::text, 4, '0');
  end if;
  return new;
end $$;
drop trigger if exists payments_set_receipt_number on public.payments;
create trigger payments_set_receipt_number before insert on public.payments
  for each row execute function public.set_receipt_number();

-- ---------------------------------------------------------------- couples (app access after deposit)
create table if not exists public.couples (
  id            uuid primary key default gen_random_uuid(),
  booking_id    uuid not null unique references public.bookings (id) on delete cascade,
  user_id       uuid unique references auth.users (id) on delete set null,
  email         text not null,
  invite_status public.invite_status not null default 'pending',
  invited_at    timestamptz,
  created_at    timestamptz not null default now()
);
create index if not exists couples_user_idx on public.couples (user_id);

-- Deposit gate: a couple (account link) can only exist once a deposit is recorded.
create or replace function public.enforce_couple_deposit_gate()
returns trigger language plpgsql set search_path = public as $$
begin
  if not public.booking_has_deposit(new.booking_id) then
    raise exception 'Couple access requires a recorded deposit for booking %', new.booking_id
      using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists couples_deposit_gate on public.couples;
create trigger couples_deposit_gate before insert or update of booking_id on public.couples
  for each row execute function public.enforce_couple_deposit_gate();

create or replace function public.is_couple_of(p_booking uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.couples c
    join public.bookings b on b.id = c.booking_id
    where c.booking_id = p_booking
      and c.user_id = auth.uid()
      and public.booking_has_deposit(b.id)
      and b.stage in ('booked', 'planning', 'complete')
  );
$$;

-- ---------------------------------------------------------------- stage history
create table if not exists public.stage_history (
  id          uuid primary key default gen_random_uuid(),
  booking_id  uuid not null references public.bookings (id) on delete cascade,
  from_stage  public.booking_stage,
  to_stage    public.booking_stage not null,
  changed_by  uuid references auth.users (id) on delete set null,
  note        text,
  changed_at  timestamptz not null default now()
);
create index if not exists stage_history_booking_idx on public.stage_history (booking_id, changed_at);

-- Every stage value lands in history, including the initial one.
create or replace function public.log_stage_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.stage_history (booking_id, from_stage, to_stage, changed_by)
    values (new.id, null, new.stage, auth.uid());
  elsif new.stage is distinct from old.stage then
    insert into public.stage_history (booking_id, from_stage, to_stage, changed_by)
    values (new.id, old.stage, new.stage, auth.uid());
  end if;
  return new;
end $$;
drop trigger if exists bookings_log_stage on public.bookings;
create trigger bookings_log_stage after insert or update of stage on public.bookings
  for each row execute function public.log_stage_change();

-- Deposit gate on the tracker: Booked and later stages require a recorded deposit.
create or replace function public.enforce_stage_deposit_gate()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.stage in ('booked', 'planning', 'complete')
     and (tg_op = 'INSERT' or new.stage is distinct from old.stage)
     and not public.booking_has_deposit(new.id) then
    raise exception 'Record a deposit before moving this booking to %', new.stage
      using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists bookings_stage_deposit_gate on public.bookings;
create trigger bookings_stage_deposit_gate before insert or update of stage on public.bookings
  for each row execute function public.enforce_stage_deposit_gate();

-- Admin action: move a booking to a stage (deposit gate enforced by trigger).
-- When the booking reaches Booked, a couple row is created with invite_status 'pending';
-- the app then sends the invite (Supabase auth admin invite) server-side.
create or replace function public.move_booking_stage(
  p_booking uuid,
  p_to public.booking_stage,
  p_note text default null
) returns public.bookings
language plpgsql security invoker set search_path = public as $$
declare
  v_row public.bookings;
begin
  if not public.is_admin() then
    raise exception 'Only admins can move bookings between stages' using errcode = 'insufficient_privilege';
  end if;

  update public.bookings set stage = p_to where id = p_booking returning * into v_row;
  if v_row.id is null then
    raise exception 'Booking % not found', p_booking;
  end if;

  if p_note is not null then
    update public.stage_history set note = p_note
    where id = (select id from public.stage_history where booking_id = p_booking order by changed_at desc limit 1);
  end if;

  if v_row.stage in ('booked', 'planning', 'complete') then
    insert into public.couples (booking_id, email)
    values (v_row.id, v_row.primary_email)
    on conflict (booking_id) do nothing;
  end if;

  return v_row;
end $$;

-- ---------------------------------------------------------------- vendors
create table if not exists public.vendors (
  id          uuid primary key default gen_random_uuid(),
  booking_id  uuid not null references public.bookings (id) on delete cascade,
  name        text not null,
  role        text,              -- photographer, officiant (if outside), florist...
  email       text,
  phone       text,
  load_in_at  timestamptz,
  notes       text,              -- logistics notes shown on the vendor view
  created_at  timestamptz not null default now()
);
create index if not exists vendors_booking_idx on public.vendors (booking_id);

-- ---------------------------------------------------------------- share links (guest / vendor)
-- Only a SHA-256 hash of the token is stored; the raw token lives only in the URL.
create table if not exists public.share_links (
  id             uuid primary key default gen_random_uuid(),
  booking_id     uuid not null references public.bookings (id) on delete cascade,
  audience       public.share_audience not null,
  vendor_id      uuid references public.vendors (id) on delete cascade,
  token_hash     text not null unique,
  label          text,
  expires_at     timestamptz,
  revoked_at     timestamptz,
  last_access_at timestamptz,
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  constraint share_links_vendor_only_for_vendor check (vendor_id is null or audience = 'vendor')
);
create index if not exists share_links_booking_idx on public.share_links (booking_id);

-- ---------------------------------------------------------------- guest photo uploads
create table if not exists public.guest_uploads (
  id            uuid primary key default gen_random_uuid(),
  booking_id    uuid not null references public.bookings (id) on delete cascade,
  share_link_id uuid references public.share_links (id) on delete set null,
  uploader_name text,
  caption       text,
  storage_path  text not null unique,
  mime_type     text,
  size_bytes    bigint,
  approved      boolean not null default true,
  created_at    timestamptz not null default now()
);
create index if not exists guest_uploads_booking_idx on public.guest_uploads (booking_id);

-- private bucket; files are served through short-lived signed URLs from the server
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('guest-photos', 'guest-photos', false, 15728640,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do nothing;

-- ---------------------------------------------------------------- calendar milestones (stubs)
create table if not exists public.calendar_milestones (
  id              uuid primary key default gen_random_uuid(),
  booking_id      uuid not null references public.bookings (id) on delete cascade,
  kind            text not null check (kind in ('tour', 'deposit_due', 'final_payment', 'rehearsal', 'wedding_day')),
  starts_at       timestamptz not null,
  google_event_id text,
  synced_at       timestamptz,
  created_at      timestamptz not null default now(),
  unique (booking_id, kind)
);

-- ---------------------------------------------------------------- RLS
alter table public.admins              enable row level security;
alter table public.bookings            enable row level security;
alter table public.payments            enable row level security;
alter table public.couples             enable row level security;
alter table public.stage_history       enable row level security;
alter table public.vendors             enable row level security;
alter table public.share_links         enable row level security;
alter table public.guest_uploads       enable row level security;
alter table public.calendar_milestones enable row level security;

-- admins: full access
drop policy if exists admins_admin_all on public.admins;
create policy admins_admin_all on public.admins for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists bookings_admin_all on public.bookings;
create policy bookings_admin_all on public.bookings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists payments_admin_all on public.payments;
create policy payments_admin_all on public.payments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists couples_admin_all on public.couples;
create policy couples_admin_all on public.couples for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists stage_history_admin_all on public.stage_history;
create policy stage_history_admin_all on public.stage_history for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists vendors_admin_all on public.vendors;
create policy vendors_admin_all on public.vendors for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists share_links_admin_all on public.share_links;
create policy share_links_admin_all on public.share_links for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists guest_uploads_admin_all on public.guest_uploads;
create policy guest_uploads_admin_all on public.guest_uploads for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists calendar_milestones_admin_all on public.calendar_milestones;
create policy calendar_milestones_admin_all on public.calendar_milestones for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- couples: NO direct select on public.bookings, because bookings.notes holds admin-only
-- internal notes and RLS is row-level. Couples read their booking through the
-- public.couple_bookings view below (security definer, filtered to their own booking).

drop policy if exists couples_couple_read on public.couples;
create policy couples_couple_read on public.couples for select to authenticated
  using (user_id = auth.uid() and public.is_couple_of(booking_id));

drop policy if exists payments_couple_read on public.payments;
create policy payments_couple_read on public.payments for select to authenticated
  using (public.is_couple_of(booking_id));

drop policy if exists guest_uploads_couple_read on public.guest_uploads;
create policy guest_uploads_couple_read on public.guest_uploads for select to authenticated
  using (public.is_couple_of(booking_id));

create or replace view public.couple_bookings
with (security_barrier = true) as
  select b.id, b.couple_names, b.primary_email, b.primary_phone, b.event_date, b.ceremony_time,
         b.event_type, b.package_tier, b.base_rate, b.reception_hold, b.stage, b.created_at, b.updated_at
  from public.bookings b
  where public.is_couple_of(b.id);

revoke all on public.couple_bookings from anon, authenticated;
grant select on public.couple_bookings to authenticated;

-- guest / vendor share links: intentionally NO anon policies. Tokens are resolved
-- server-side with the service role, which bypasses RLS.

-- storage: admins manage the bucket; couples read their booking's folder (<booking_id>/...)
drop policy if exists guest_photos_admin_all on storage.objects;
create policy guest_photos_admin_all on storage.objects for all to authenticated
  using (bucket_id = 'guest-photos' and public.is_admin())
  with check (bucket_id = 'guest-photos' and public.is_admin());

drop policy if exists guest_photos_couple_read on storage.objects;
create policy guest_photos_couple_read on storage.objects for select to authenticated
  using (
    bucket_id = 'guest-photos'
    and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    and public.is_couple_of(((storage.foldername(name))[1])::uuid)
  );

-- ---------------------------------------------------------------- grants
revoke all on public.admins, public.bookings, public.payments, public.couples,
  public.stage_history, public.vendors, public.share_links, public.guest_uploads,
  public.calendar_milestones from anon;

grant select, insert, update, delete on public.admins, public.bookings, public.payments,
  public.couples, public.stage_history, public.vendors, public.share_links,
  public.guest_uploads, public.calendar_milestones to authenticated;

grant usage, select on sequence public.receipt_number_seq to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_couple_of(uuid) to authenticated;
grant execute on function public.booking_has_deposit(uuid) to authenticated;
grant execute on function public.move_booking_stage(uuid, public.booking_stage, text) to authenticated;
