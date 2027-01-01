-- M09: Opt-in Moon & Sabbat Reminders (polish spec §4.4)
-- Strictly community-side, owner-only RLS (no admin read; couples, vendor_guest, and anon refused).

create table if not exists public.member_reminder_prefs (
  user_id            uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  enabled            boolean not null default false,
  full_moon          boolean not null default false,
  full_moon_eve      boolean not null default false,
  new_moon           boolean not null default false,
  sabbats            boolean not null default false,
  sabbats_lead_days  smallint not null default 0 check (sabbats_lead_days in (0, 1, 3)),
  wheel_of_week      boolean not null default false,
  hemisphere         text not null default 'north' check (hemisphere in ('north', 'south')),
  delivery_hour      smallint not null default 9 check (delivery_hour between 8 and 20),
  timezone           text check (timezone is null or length(timezone) between 1 and 64),
  quiet_weekdays     smallint[] not null default '{}' check (quiet_weekdays <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create or replace function public.touch_member_reminder_prefs()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists member_reminder_prefs_touch on public.member_reminder_prefs;
create trigger member_reminder_prefs_touch
  before update on public.member_reminder_prefs
  for each row execute function public.touch_member_reminder_prefs();

create table if not exists public.push_subscriptions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade default auth.uid(),
  endpoint        text not null unique check (endpoint ~ '^https://' and length(endpoint) <= 2000),
  p256dh          text not null check (length(p256dh) between 16 and 255),
  auth_secret     text not null check (length(auth_secret) between 8 and 255),
  device_label    text check (device_label is null or length(device_label) <= 60),
  failure_count   smallint not null default 0 check (failure_count >= 0),
  last_success_at timestamptz,
  created_at      timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

create table if not exists public.reminder_deliveries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  local_date  date not null,
  event_keys  text[] not null default '{}',
  sent_at     timestamptz not null default now(),
  unique (user_id, local_date)
);
create index if not exists reminder_deliveries_sent_idx on public.reminder_deliveries (sent_at);

alter table public.member_reminder_prefs enable row level security;
alter table public.push_subscriptions    enable row level security;
alter table public.reminder_deliveries   enable row level security;

revoke all on public.member_reminder_prefs, public.push_subscriptions, public.reminder_deliveries from anon;
grant select, insert, update, delete on public.member_reminder_prefs, public.push_subscriptions to authenticated;
grant select on public.reminder_deliveries to authenticated;

drop policy if exists reminder_prefs_own on public.member_reminder_prefs;
create policy reminder_prefs_own on public.member_reminder_prefs for all to authenticated
  using (user_id = (select auth.uid()) and public.current_profile_role() = 'community')
  with check (user_id = (select auth.uid()) and public.current_profile_role() = 'community');

drop policy if exists push_subscriptions_own on public.push_subscriptions;
create policy push_subscriptions_own on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid()) and public.current_profile_role() = 'community')
  with check (user_id = (select auth.uid()) and public.current_profile_role() = 'community');

drop policy if exists reminder_deliveries_own_read on public.reminder_deliveries;
create policy reminder_deliveries_own_read on public.reminder_deliveries for select to authenticated
  using (user_id = (select auth.uid()) and public.current_profile_role() = 'community');
