-- M08: Community Personal Foraging Log
-- Strictly community-side, owner-only field log. No admin read policy; couples, vendor_guest, and anon refused.
-- Never stores GPS coordinates; photo_upload_id links to member_uploads (M06) which strips EXIF on upload.

create table if not exists public.foraging_log_entries (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users(id) on delete cascade default auth.uid(),
  observed_on       date not null default current_date,
  kind              text not null default 'observed' check (kind in ('observed','harvested')),
  codex_entry_id    text check (codex_entry_id is null or codex_entry_id ~ '^(plant|forager|eco|animal)--[a-z0-9-]{1,120}$'),
  unidentified_name text check (unidentified_name is null or length(unidentified_name) <= 120),
  photo_upload_id   uuid,
  habitat           text check (habitat is null or habitat in ('woodland','meadow','wetland','waterside','urban','garden','roadside','coastal','other')),
  location_note     text check (location_note is null or length(location_note) <= 500),
  usda_zone         text check (usda_zone is null or usda_zone ~ '^(1[0-3]|[1-9])[ab]?$'),
  season            text check (season is null or season in ('spring','summer','autumn','winter')),
  weather_note      text check (weather_note is null or length(weather_note) <= 200),
  confidence        text check (confidence is null or confidence in ('certain','likely','unsure')),
  verified_checks   text[] not null default '{}' check (cardinality(verified_checks) <= 10),
  notes             text check (notes is null or length(notes) <= 20000),
  tags              text[] not null default '{}' check (cardinality(tags) <= 20),
  journal_entry_id  uuid references public.journal_entries(id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists foraging_log_user_date_idx
  on public.foraging_log_entries (user_id, observed_on desc);

create index if not exists foraging_log_user_plant_idx
  on public.foraging_log_entries (user_id, codex_entry_id);

-- Photo link to member_uploads (M06).
do $$
begin
  if to_regclass('public.member_uploads') is not null then
    alter table public.foraging_log_entries drop constraint if exists foraging_log_photo_fk;
    alter table public.foraging_log_entries add constraint foraging_log_photo_fk
      foreign key (photo_upload_id) references public.member_uploads(id) on delete set null;
  end if;
end $$;

-- Linked Book of Shadows reflection and photo must belong to the same member.
create or replace function public.foraging_log_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.journal_entry_id is not null and not exists (
       select 1 from public.journal_entries j where j.id = new.journal_entry_id and j.user_id = new.user_id) then
    raise exception 'Book of Shadows entry does not belong to this member';
  end if;
  if new.photo_upload_id is not null and to_regclass('public.member_uploads') is not null then
    if not exists (select 1 from public.member_uploads u where u.id = new.photo_upload_id and u.user_id = new.user_id) then
      raise exception 'Photo does not belong to this member';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists foraging_log_guard on public.foraging_log_entries;
create trigger foraging_log_guard
  before insert or update on public.foraging_log_entries
  for each row execute function public.foraging_log_guard();

alter table public.foraging_log_entries enable row level security;
revoke all on public.foraging_log_entries from anon;
grant select, insert, update, delete on public.foraging_log_entries to authenticated;

drop policy if exists foraging_log_own on public.foraging_log_entries;
create policy foraging_log_own on public.foraging_log_entries for all to authenticated
  using (user_id = auth.uid() and public.current_profile_role() = 'community')
  with check (user_id = auth.uid() and public.current_profile_role() = 'community');
-- Deliberately no admin read policy.
