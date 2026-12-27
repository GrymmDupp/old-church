-- Office Event Dashboard & Google Calendar Auto-Sync (community-side only).
-- Strictly separate from Celebrations Wedding Chapel tables (bookings, couples, payments, calendar_milestones).
-- Zero couple names or wedding titles are ever stored in any table defined here.
-- Idempotent and additive: preserves all existing rows in public.community_event_rsvps.

-- 1. public.community_events — editable source of truth for community gatherings
create table if not exists public.community_events (
  id                 text primary key check (length(id) between 3 and 160),
  title              text not null check (length(btrim(title)) between 1 and 240),
  series             text not null default 'community' check (series in (
                       'soul-care', 'bond-fyre', 'wytch-craft', 'wheel-of-the-year',
                       'drum-sound', 'classes', 'community'
                     )),
  start_at           timestamptz not null,
  end_at             timestamptz,
  all_day            boolean not null default false,
  date_str           text not null check (date_str ~ '^\d{4}-\d{2}-\d{2}$'),
  time_label         text check (time_label is null or length(time_label) <= 80),
  location           text not null default 'The Old Church with the Purple Door, 101 Main St, Horton, MI',
  virtual_url        text check (virtual_url is null or virtual_url ~* '^https://'),
  host_name          text check (host_name is null or length(host_name) <= 120),
  guild_slug         text check (guild_slug is null or guild_slug in (
                       'guilds-alchemist-guild',
                       'guilds-ancestor-guild',
                       'guilds-animal-guild',
                       'guilds-artisan-guild',
                       'guilds-astrology-guild',
                       'guilds-divination-guild',
                       'guilds-eco-guild',
                       'guilds-elder-guild',
                       'guilds-forager-guild',
                       'guilds-healer-guild',
                       'guilds-herbalist-guild',
                       'guilds-lore-guild',
                       'guilds-musician-guild',
                       'guilds-oracle-guild',
                       'guilds-warrior-guild',
                       'guilds-witchling-guild'
                     )),
  guild_post_id      uuid references public.community_guild_posts(id) on delete set null,
  blurb              text not null default '' check (length(blurb) <= 2000),
  body               text not null default '' check (length(body) <= 20000),
  image_url          text check (image_url is null or image_url ~* '^(/|https://)'),
  capacity           integer check (capacity is null or (capacity >= 1 and capacity <= 5000)),
  rsvp_open          boolean not null default true,
  rsvp_closes_at     timestamptz,
  waitlist_enabled   boolean not null default true,
  status             text not null default 'published' check (status in ('draft', 'published', 'canceled')),
  visibility         text not null default 'community' check (visibility in ('community', 'office_only')),
  google_event_id    text unique,
  google_calendar_id text,
  created_by         uuid references auth.users(id) on delete set null,
  updated_by         uuid references auth.users(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

comment on table public.community_events is
  'Public community gatherings for The Old Church with the Purple Door. Never contains private wedding bookings or internal office notes.';

create index if not exists community_events_upcoming_idx
  on public.community_events (status, visibility, start_at)
  where status = 'published' and visibility = 'community';

create index if not exists community_events_date_idx
  on public.community_events (date_str, start_at);

create index if not exists community_events_guild_post_idx
  on public.community_events (guild_post_id)
  where guild_post_id is not null;

create or replace function public.touch_community_events()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists community_events_touch on public.community_events;
create trigger community_events_touch
  before update on public.community_events
  for each row execute function public.touch_community_events();

alter table public.community_events enable row level security;
revoke all on public.community_events from anon, authenticated;
grant select, insert, update, delete on public.community_events to authenticated;

drop policy if exists community_events_read on public.community_events;
create policy community_events_read on public.community_events for select to authenticated
  using (
    (select public.is_admin())
    or (status = 'published' and visibility = 'community' and (select public.is_community_participant()))
  );

drop policy if exists community_events_admin_insert on public.community_events;
create policy community_events_admin_insert on public.community_events for insert to authenticated
  with check ((select public.is_admin()));

drop policy if exists community_events_admin_update on public.community_events;
create policy community_events_admin_update on public.community_events for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists community_events_admin_delete on public.community_events;
create policy community_events_admin_delete on public.community_events for delete to authenticated
  using ((select public.is_admin()));

-- 2. public.office_event_notes — internal prep checklists, supplies, weather plan, pinned office notes
-- Strictly admin-only in a separate table so members can NEVER read internal office notes.
create table if not exists public.office_event_notes (
  event_id        text primary key references public.community_events(id) on delete cascade,
  office_notes    text not null default '' check (length(office_notes) <= 10000),
  weather_plan    text check (weather_plan is null or length(weather_plan) <= 1000),
  setup_checklist jsonb not null default '[]'::jsonb check (jsonb_typeof(setup_checklist) = 'array'),
  supplies_needed jsonb not null default '[]'::jsonb check (jsonb_typeof(supplies_needed) = 'array'),
  updated_by      uuid references auth.users(id) on delete set null,
  updated_at      timestamptz not null default now()
);

create or replace function public.touch_office_event_notes()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists office_event_notes_touch on public.office_event_notes;
create trigger office_event_notes_touch
  before update on public.office_event_notes
  for each row execute function public.touch_office_event_notes();

alter table public.office_event_notes enable row level security;
revoke all on public.office_event_notes from anon, authenticated;
grant select, insert, update, delete on public.office_event_notes to authenticated;

drop policy if exists office_event_notes_admin_all on public.office_event_notes;
create policy office_event_notes_admin_all on public.office_event_notes for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- 3. public.office_venue_busy_dates — strictly anonymous private-booking hold slots (admin-only)
-- CHECK constraint guarantees no couple name or wedding title can ever be stored in label.
create table if not exists public.office_venue_busy_dates (
  id              uuid primary key default gen_random_uuid(),
  google_event_id text unique,
  start_at        timestamptz not null,
  end_at          timestamptz,
  busy_date       date not null,
  busy_end_date   date,
  all_day         boolean not null default false,
  source          text not null default 'google_calendar' check (source in ('google_calendar', 'manual')),
  label           text not null default 'Venue busy — private booking' check (label = 'Venue busy — private booking'),
  synced_at       timestamptz not null default now(),
  created_at      timestamptz not null default now()
);

comment on table public.office_venue_busy_dates is
  'Anonymous date/time busy holds surfaced only inside /admin/events. Zero couple names, emails, or wedding titles.';

create index if not exists office_venue_busy_dates_range_idx
  on public.office_venue_busy_dates (busy_date, busy_end_date);

create index if not exists office_venue_busy_dates_start_idx
  on public.office_venue_busy_dates (start_at);

alter table public.office_venue_busy_dates enable row level security;
revoke all on public.office_venue_busy_dates from anon, authenticated;
grant select, insert, update, delete on public.office_venue_busy_dates to authenticated;

drop policy if exists office_venue_busy_dates_admin_all on public.office_venue_busy_dates;
create policy office_venue_busy_dates_admin_all on public.office_venue_busy_dates for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- 4. public.office_calendar_sync_log — admin-only sync audit trail (counts only, zero private titles)
create table if not exists public.office_calendar_sync_log (
  id                 uuid primary key default gen_random_uuid(),
  synced_at          timestamptz not null default now(),
  synced_by          uuid references auth.users(id) on delete set null,
  source             text not null check (source in ('manual', 'routine', 'google_api')),
  community_upserted integer not null default 0 check (community_upserted >= 0),
  busy_upserted      integer not null default 0 check (busy_upserted >= 0),
  ignored_count      integer not null default 0 check (ignored_count >= 0),
  status             text not null default 'ok' check (status in ('ok', 'partial', 'error')),
  summary            text check (summary is null or length(summary) <= 500)
);

alter table public.office_calendar_sync_log enable row level security;
revoke all on public.office_calendar_sync_log from anon, authenticated;
grant select, insert, update, delete on public.office_calendar_sync_log to authenticated;

drop policy if exists office_calendar_sync_log_admin_all on public.office_calendar_sync_log;
create policy office_calendar_sync_log_admin_all on public.office_calendar_sync_log for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- 5. Additive enhancements to public.community_event_rsvps (preserves all existing live rows)
alter table public.community_event_rsvps
  add column if not exists checked_in_at      timestamptz,
  add column if not exists checked_in_by      uuid references auth.users(id) on delete set null,
  add column if not exists checked_in_guests  smallint not null default 0 check (checked_in_guests between 0 and 10),
  add column if not exists dietary_note       text check (dietary_note is null or length(dietary_note) <= 300),
  add column if not exists accessibility_note text check (accessibility_note is null or length(accessibility_note) <= 300);

create index if not exists community_event_rsvps_event_status_idx
  on public.community_event_rsvps (event_id, status);

-- Widen status check safely to include 'maybe', 'waitlist', 'not_going' while keeping legacy 'interested'
do $$
declare
  c_name text;
begin
  for c_name in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname = 'community_event_rsvps'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%status%'
  loop
    execute format('alter table public.community_event_rsvps drop constraint if exists %I', c_name);
  end loop;
  alter table public.community_event_rsvps
    add constraint community_event_rsvps_status_check
    check (status in ('going', 'interested', 'maybe', 'waitlist', 'not_going'));
end $$;

-- Admin update policy for door check-in and waitlist promotion
drop policy if exists rsvps_admin_update on public.community_event_rsvps;
create policy rsvps_admin_update on public.community_event_rsvps for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Keep rsvps_own and rsvps_admin_read intact and ensure wrapped initPlan helpers
drop policy if exists rsvps_admin_read on public.community_event_rsvps;
create policy rsvps_admin_read on public.community_event_rsvps for select to authenticated
  using ((select public.is_admin()));

drop policy if exists rsvps_own on public.community_event_rsvps;
create policy rsvps_own on public.community_event_rsvps for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_community_participant()))
  with check (user_id = (select auth.uid()) and (select public.is_community_participant()));

-- Update aggregate count RPC: counts 'interested' and 'maybe' together as maybe (and keeps 'interested' alias for backward compatibility).
drop function if exists public.community_event_rsvp_counts(text[]);
create or replace function public.community_event_rsvp_counts(p_event_ids text[])
returns table (event_id text, going bigint, interested bigint, maybe bigint, waitlist bigint, guests bigint)
language sql security definer set search_path = public as $$
  select r.event_id,
         count(*) filter (where r.status = 'going'),
         count(*) filter (where r.status in ('interested', 'maybe')),
         count(*) filter (where r.status in ('interested', 'maybe')),
         count(*) filter (where r.status = 'waitlist'),
         coalesce(sum(r.guest_count) filter (where r.status = 'going'), 0)
  from public.community_event_rsvps r
  where r.event_id = any(p_event_ids)
    and ((select public.is_community_participant()) or (select public.is_admin()))
  group by r.event_id
$$;
revoke all on function public.community_event_rsvp_counts(text[]) from public, anon;
grant execute on function public.community_event_rsvp_counts(text[]) to authenticated;

-- 6. Seed all 24 existing community gatherings + 5 missing March 2027 gatherings (29 rows total)
insert into public.community_events (
  id, title, series, start_at, end_at, all_day, date_str, time_label, location, host_name,
  blurb, body, image_url, rsvp_open, waitlist_enabled, status, visibility,
  google_event_id, google_calendar_id
) values
  (
    'jtc47v9mp79nden8gdj48vqvek',
    'Soul Care Sunday Brunch: Hunter''s Moon & The Winter Pantry',
    'soul-care',
    '2026-10-25T12:00:00-04:00'::timestamptz,
    '2026-10-25T14:00:00-04:00'::timestamptz,
    false,
    '2026-10-25',
    '12:00 PM – 2:00 PM',
    'The Old Church with the Purple Door, Horton',
    'Gussy & Grymm',
    'Kitchen witchery and stocking the winter pantry, on the eve of the Hunter''s Moon.',
    '',
    '/events/type-soul-care.jpg',
    true,
    true,
    'published',
    'community',
    'jtc47v9mp79nden8gdj48vqvek',
    'primary'
  ),
  (
    'nmuqa75v385c56n657o49213r0',
    'Bond Fyre: Full Hunter''s Moon Communal Fire',
    'bond-fyre',
    '2026-10-26T18:45:00-04:00'::timestamptz,
    '2026-10-26T20:45:00-04:00'::timestamptz,
    false,
    '2026-10-26',
    '6:45 PM – 8:45 PM',
    'The Old Church with the Purple Door, Horton',
    'Gussy & Grymm',
    'A communal fire at sunset for the Full Hunter''s Moon. Outdoors if the weather allows.',
    '',
    '/events/type-bond-fyre.jpg',
    true,
    true,
    'published',
    'community',
    'nmuqa75v385c56n657o49213r0',
    'primary'
  ),
  (
    'bda2qadrqhf63s2gg4tues5mqs',
    'Wheel of the Year: Samhain Ritual, Sacred Fyre & Soul Care Feast',
    'wheel-of-the-year',
    '2026-11-01T12:00:00-05:00'::timestamptz,
    '2026-11-01T20:00:00-05:00'::timestamptz,
    false,
    '2026-11-01',
    '12:00 PM – 8:00 PM',
    'The Old Church with the Purple Door, Horton',
    'Gussy & Grymm',
    'Ancestor honoring, a silent supper, and a sacred fire. Doors open at noon.',
    '',
    '/events/type-samhain.jpg',
    true,
    true,
    'published',
    'community',
    'bda2qadrqhf63s2gg4tues5mqs',
    'primary'
  ),
  (
    'bap0fq1b7h2tspane5afb6kupc',
    'Soul Care Sunday Brunch: Scorpio New Moon & Shadow Work',
    'soul-care',
    '2026-11-08T12:00:00-05:00'::timestamptz,
    '2026-11-08T14:00:00-05:00'::timestamptz,
    false,
    '2026-11-08',
    '12:00 PM – 2:00 PM',
    'The Old Church with the Purple Door, Horton',
    'Gussy & Grymm',
    'Shadow work with compassion, and clearing what burnout has piled up.',
    '',
    '/events/type-soul-care.jpg',
    true,
    true,
    'published',
    'community',
    'bap0fq1b7h2tspane5afb6kupc',
    'primary'
  ),
  (
    '6k1fvpum9nghv8r5freee94fa0',
    'Bond Fyre: Scorpio New Moon Communal Fire',
    'bond-fyre',
    '2026-11-09T17:30:00-05:00'::timestamptz,
    '2026-11-09T19:30:00-05:00'::timestamptz,
    false,
    '2026-11-09',
    '5:30 PM – 7:30 PM',
    'The Old Church with the Purple Door, Horton',
    'Gussy & Grymm',
    'Dark-moon intentions around the fire.',
    '',
    '/events/type-bond-fyre.jpg',
    true,
    true,
    'published',
    'community',
    '6k1fvpum9nghv8r5freee94fa0',
    'primary'
  ),
  (
    'jbk23kvib62lenclkv04broi4s',
    'Soul Care Sunday Brunch: Waxing Moon & Daily Magic Habits',
    'soul-care',
    '2026-11-15T17:00:00-05:00'::timestamptz,
    '2026-11-15T19:00:00-05:00'::timestamptz,
    false,
    '2026-11-15',
    '5:00 PM – 7:00 PM',
    'The Old Church with the Purple Door, Horton',
    'Gussy & Grymm',
    'Small daily practices that can live inside a working week.',
    '',
    '/events/type-soul-care.jpg',
    true,
    true,
    'published',
    'community',
    'jbk23kvib62lenclkv04broi4s',
    'primary'
  ),
  (
    'ribeqlo2o4ht3j06nvfd67oli8',
    'Soul Care Sunday Brunch: Beaver Moon & Energetic Boundaries',
    'soul-care',
    '2026-11-22T12:00:00-05:00'::timestamptz,
    '2026-11-22T14:00:00-05:00'::timestamptz,
    false,
    '2026-11-22',
    '12:00 PM – 2:00 PM',
    'The Old Church with the Purple Door, Horton',
    'Gussy & Grymm',
    'Keeping your own peace at a crowded table.',
    '',
    '/events/type-soul-care.jpg',
    true,
    true,
    'published',
    'community',
    'ribeqlo2o4ht3j06nvfd67oli8',
    'primary'
  ),
  (
    'eumq9ktru149bamcg23gkkb3vg',
    'Bond Fyre: Full Beaver Moon Communal Fire',
    'bond-fyre',
    '2026-11-24T17:15:00-05:00'::timestamptz,
    '2026-11-24T19:15:00-05:00'::timestamptz,
    false,
    '2026-11-24',
    '5:15 PM – 7:15 PM',
    'The Old Church with the Purple Door, Horton',
    'Gussy & Grymm',
    'A fire to fortify the hearth before winter.',
    '',
    '/events/type-bond-fyre.jpg',
    true,
    true,
    'published',
    'community',
    'eumq9ktru149bamcg23gkkb3vg',
    'primary'
  ),
  (
    'f8os6h0t61qqop6912ievlqd9o',
    'Friends Giving Thanks: Soul Care Sunday Evening & Ceremony Fyre',
    'soul-care',
    '2026-11-29T17:00:00-05:00'::timestamptz,
    '2026-11-29T21:00:00-05:00'::timestamptz,
    false,
    '2026-11-29',
    '5:00 PM – 9:00 PM',
    'The Old Church with the Purple Door, Horton',
    'Gussy & Grymm',
    'Chosen family, ancestral food if you can bring it, and a gratitude fire.',
    '',
    '/events/type-soul-care.jpg',
    true,
    true,
    'published',
    'community',
    'f8os6h0t61qqop6912ievlqd9o',
    'primary'
  ),
  (
    'usrqfn3k8aeii5opu3mn4f3gf4',
    'Soul Care Sunday Brunch: Dark Moon & Financial Magic',
    'soul-care',
    '2026-12-06T12:00:00-05:00'::timestamptz,
    '2026-12-06T14:00:00-05:00'::timestamptz,
    false,
    '2026-12-06',
    '12:00 PM – 2:00 PM',
    'The Old Church with the Purple Door, Horton',
    'Gussy & Grymm',
    'Money as a practical craft, not a holiday spell.',
    '',
    '/events/type-soul-care.jpg',
    true,
    true,
    'published',
    'community',
    'usrqfn3k8aeii5opu3mn4f3gf4',
    'primary'
  ),
  (
    'pns644gg3hh45fqd7tlubbv4a8',
    'Bond Fyre: Sagittarius New Moon Communal Fire',
    'bond-fyre',
    '2026-12-09T17:00:00-05:00'::timestamptz,
    '2026-12-09T19:00:00-05:00'::timestamptz,
    false,
    '2026-12-09',
    '5:00 PM – 7:00 PM',
    'The Old Church with the Purple Door, Horton',
    'Gussy & Grymm',
    'Quiet hope and dark-of-the-moon intentions.',
    '',
    '/events/type-bond-fyre.jpg',
    true,
    true,
    'published',
    'community',
    'pns644gg3hh45fqd7tlubbv4a8',
    'primary'
  ),
  (
    '0ug8qvsiv0n909lpvtv590l55g',
    'Soul Care Sunday Brunch: Winter Greens & Threshold Magic',
    'soul-care',
    '2026-12-13T17:00:00-05:00'::timestamptz,
    '2026-12-13T19:00:00-05:00'::timestamptz,
    false,
    '2026-12-13',
    '5:00 PM – 7:00 PM',
    'The Old Church with the Purple Door, 101 Main St, Horton, MI',
    'Gussy & Grymm',
    'Pine, cedar, rosemary, and blessing the doorway for winter.',
    'Step into the warmth of The Old Church as dusk falls over Horton. As the seasons shift toward the quiet depth of midwinter, our homes become our sanctuaries. You are warmly invited to gather around the shared table for **Soul Care Sunday Brunch: Winter Greens & Threshold Magic**.

## **The Experience**

Rather than rushing through the holiday tide, this evening offers a dedicated pocket of calm to tend to your spirit and your living space. We will weave fragrant boughs of pine, cedar, spruce, and protective dried herbs into handcrafted threshold charms—traditional botanical bundles hung over doorways or entryways to welcome light, health, and peace into the home during the cold months.

Alongside hands-on making, we will share a comforting, seasonal winter brunch spread featuring warm hearth dishes, spiced infusions, and restorative flavors prepared for fellowship and grounding conversation.

## **Event Details**

* **When:** Sunday, December 13, 2026 | 5:00 PM – 7:00 PM
* **Where:** The Old Church, 101 Main St, Horton, MI

## **What to Bring & Know**

* **All Materials Provided:** Fresh regional greens, botanicals, floral wire, ribbons, and herbal accents are included. If you have personal garden shears or a favorite talisman you wish to weave in, you are welcome to bring them along.
* **Cozy Attire:** Dress comfortably in warm, relaxed layers suitable for crafting and slow dining in an antique venue.
* **Dietary Needs:** Our spread includes vegetarian, dairy-free, and gluten-friendly accommodations.
* **Reservations:** Space at the gathering table is intentionally limited to maintain an intimate environment. Advance registration is required.',
    '/events/type-soul-care.jpg',
    true,
    true,
    'published',
    'community',
    '0ug8qvsiv0n909lpvtv590l55g',
    'primary'
  ),
  (
    'pack-2026-12-19',
    'Kilted Santa Wrapping Night',
    'community',
    '2026-12-19T13:00:00-05:00'::timestamptz,
    '2026-12-19T18:00:00-05:00'::timestamptz,
    false,
    '2026-12-19',
    '1:00 PM – 6:00 PM',
    'The Old Church with the Purple Door, 101 Main St, Horton, MI',
    'Gussy & Grymm',
    'Confirmed Kilted Santa Project wrapping party at The Old Church with the Purple Door.',
    'Confirmed Kilted Santa Project wrapping party at The Old Church with the Purple Door.',
    '/events/chapel-purple-doors.jpg',
    true,
    true,
    'published',
    'community',
    null,
    null
  ),
  (
    'lko2t1fbtfn91kg3u5gs1sgf40',
    'Wheel of the Year: Yule Solstice Ritual, Sacred Fyre & Soul Care Feast',
    'wheel-of-the-year',
    '2026-12-20T12:00:00-05:00'::timestamptz,
    '2026-12-20T20:00:00-05:00'::timestamptz,
    false,
    '2026-12-20',
    '12:00 PM – 8:00 PM',
    'The Old Church with the Purple Door, 101 Main St, Horton, MI',
    'Gussy & Grymm',
    'Calling back the sun. Doors open at noon.',
    'Doors open at noon with coffee and tea—drop in anytime between 12:00 PM and 4:00 PM to settle in, head out with our Forager Guild to gather evergreens, help craft supplies for the ceremony, or simply be part of the day from beginning to end. As evening falls, the gathering shifts into a candlelit, contemplative solstice ritual centered around the Cailleach and the sacred elements of evergreen boughs, pomegranate, and apple—moving from a lantern-lit threshold to a slow, reflective spiral walk. The evening ceremony prominently features an immersive sacred soundscape of crystal singing bowls and grounding rhythm drums, led by Old Church Musician Guild Leader Angelica Marcella ([@where.dragons.sing](https://www.instagram.com/where.dragons.sing)), complemented by group song, shared seasonal offerings, a waterside Yule send-off, and a cozy potluck feast of root vegetables and beef shepherd''s pie before the night wraps up.
**Good to Know:**

* **Come for part or all of the day:** Arrive early for afternoon crafting and foraging, or join in time for the evening ritual and feast.
* **Dress for comfort:** Warm, comfortable layers are encouraged, especially if you step outdoors to forage or attend the waterside send-off.
* **Potluck welcome:** Hearty winter dishes and seasonal treats to share are warmly welcomed.

# **03 - Schedule Outline**

| :---- | :---- | :---- |
| 12:00 PM – 2:00 PM | Doors Open, Welcome Hearth & Seasonal Tea Service | Main Hall |
| 2:00 PM – 4:30 PM | Afternoon Reflections, Solstice Crafts & Quiet Contemplation | Lower Vestry & Sanctuary |
| 4:30 PM – 5:30 PM | Twilight Transition & Candle Lighting Prep | Sanctuary |
| 5:30 PM – 7:30 PM | Evening Solstice Ceremony & Immersive Soundscape (Sound Bowls & Drums led by Angelica Marcella) | The Sanctuary Altar |
| 7:30 PM – 9:00 PM | Communal Fellowship, Feast Offerings & Closing Circles | Fellowship Hall |',
    '/events/type-yule.jpg',
    true,
    true,
    'published',
    'community',
    'lko2t1fbtfn91kg3u5gs1sgf40',
    'primary'
  ),
  (
    'ovumd6b73nj2vfsoejler5ke4c',
    'Bond Fyre: Full Cold Moon Communal Fire',
    'bond-fyre',
    '2026-12-24T17:00:00-05:00'::timestamptz,
    '2026-12-24T19:00:00-05:00'::timestamptz,
    false,
    '2026-12-24',
    '5:00 PM – 7:00 PM',
    'The Old Church with the Purple Door, 101 Main St, Horton, MI',
    'Gussy & Grymm',
    'Warmth and company on the eve of the Cold Moon.',
    'Gather with us at twilight on the eve of the Cold Moon and Midwinter as we kindle the communal hearth. In the heart of the winter freeze, this gathering offers a sanctuary of radiant warmth, steady light, and fellowship. Together, we honor the turning of the season, sharing quiet presence and deep solidarity against the midwinter chill.

Weather permitting, our gathering will take place outdoors beneath the night sky around an open fire. In the event of severe weather, activities will transition indoors to maintain a comfortable and safe setting for all.

# **Good to Know**

* **Dress for the Elements:** Please dress warmly in insulated winter layers, including heavy coats, gloves, thermal wear, and sturdy boots suited for winter terrain.
* **Community Welcome:** This space is open to all community members seeking warmth, stillness, contemplation, and authentic connection amidst the longest nights of the year.
* **Inclement Weather:** Should winter conditions become unfavorable, indoor accommodations will be provided on-site.

# **Registration**',
    '/events/type-bond-fyre.jpg',
    true,
    true,
    'published',
    'community',
    'ovumd6b73nj2vfsoejler5ke4c',
    'primary'
  ),
  (
    'vqalvhhfr1kbbl4u5p0l24m724',
    'Soul Care Sunday Brunch: New Year Divination & Goal Mapping',
    'soul-care',
    '2026-12-27T17:00:00-05:00'::timestamptz,
    '2026-12-27T19:00:00-05:00'::timestamptz,
    false,
    '2026-12-27',
    '5:00 PM – 7:00 PM',
    'The Old Church with the Purple Door, 101 Main St, Horton, MI',
    'Gussy & Grymm',
    'A grounded look at the year ahead. Close what 2026 left open.',
    'Gather with us as the calendar turns to close out 2026 in thoughtful, grounding company. This evening edition of Soul Care Sunday Brunch offers an intentional pause between the rush of the holidays and the arrival of the new year.

Together, we will share a nourishing evening brunch spread complemented by:

* **Guided Reflection:** Space to acknowledge, honor, and integrate the lessons and milestones of the past twelve months.
* **Gentle Seasonal Divination:** Intuitive prompts and cards to illuminate themes, energies, and clarity for the threshold ahead.
* **Grounded Goal Mapping:** Practical, heart-centered framework design to anchor your intentions and visions for 2027 into clear, sustainable steps.

Step into a warm sanctuary designed for stillness, honest conversation, and empowered alignment as we welcome what lies ahead.

# **Good to Know**

* **What to Bring:** Please bring a journal or notebook and your favorite pen if you wish to record your reflections and insights.
* **Potluck Welcome:** A core brunch spread will be provided; feel free to bring a favorite brunch dish, pastry, or seasonal beverage to share if you feel called.
* **Arrival:** Doors open at 4:45 PM to allow everyone time to settle in before opening circle begins promptly at 5:00 PM.

# **Reservations & RSVP**',
    '/events/soul-care-2026-12-27.jpg',
    true,
    true,
    'published',
    'community',
    'ba0norjurlg2gthbgqotp49bj0',
    'primary'
  ),
  (
    'nbl42trtpd0o6jroor5qe36uoo',
    'Bond Fyre: Capricorn New Moon Communal Fire',
    'bond-fyre',
    '2027-01-08T17:15:00-05:00'::timestamptz,
    '2027-01-08T19:15:00-05:00'::timestamptz,
    false,
    '2027-01-08',
    '5:15 PM – 7:15 PM',
    'The Old Church with the Purple Door, Horton',
    'Gussy & Grymm',
    'Practical magic and intentions for the year ahead.',
    '',
    '/events/bond-fyre-2027-01-08.jpg',
    true,
    true,
    'published',
    'community',
    'nbl42trtpd0o6jroor5qe36uoo',
    'primary'
  ),
  (
    'oc-2027-01-14-wytch-craft',
    'Wytch Craft Night',
    'wytch-craft',
    '2027-01-14T18:00:00-05:00'::timestamptz,
    '2027-01-14T21:00:00-05:00'::timestamptz,
    false,
    '2027-01-14',
    '6:00 PM – 9:00 PM',
    'The Old Church with the Purple Door, 101 Main St, Horton, MI',
    'Gussy & Grymm',
    'Monthly Wytch Craft Night at The Old Church. Drop-in rate $20 per session.',
    'Join us for our monthly Wytch Craft Night at The Old Church. Spend a cozy winter evening crafting, sharing seasonal folk traditions, and building alongside fellow makers in community.

Drop-in rate: $20 per session.',
    '/events/wytch-craft-2027-01-14.jpg',
    true,
    true,
    'published',
    'community',
    'j3fgeslk4p15frrsiivvitd3hk',
    'primary'
  ),
  (
    'p8tgpsd8631fuoclgbghr3lfe0',
    'Bond Fyre: Full Wolf Moon Communal Fire',
    'bond-fyre',
    '2027-01-22T17:30:00-05:00'::timestamptz,
    '2027-01-22T19:30:00-05:00'::timestamptz,
    false,
    '2027-01-22',
    '5:30 PM – 7:30 PM',
    'The Old Church with the Purple Door, Horton',
    'Gussy & Grymm',
    'Midwinter fire and the resilience of the circle.',
    '',
    '/events/bond-fyre-2027-01-22.jpg',
    true,
    true,
    'published',
    'community',
    'p8tgpsd8631fuoclgbghr3lfe0',
    'primary'
  ),
  (
    'sos6p7vbmisji4ljap0dil6bjg',
    'Wheel of the Year: Imbolc Gathering, Candle Ritual & Ceremony Fyre',
    'wheel-of-the-year',
    '2027-01-31T12:00:00-05:00'::timestamptz,
    '2027-01-31T20:00:00-05:00'::timestamptz,
    false,
    '2027-01-31',
    '12:00 PM – 8:00 PM',
    'The Old Church with the Purple Door, Horton',
    'Gussy & Grymm',
    'Brigid''s blessing and the first stir of spring. Doors open at noon.',
    '',
    '/events/imbolc-2027-01-31.jpg',
    true,
    true,
    'published',
    'community',
    'sos6p7vbmisji4ljap0dil6bjg',
    'primary'
  ),
  (
    'oc-2027-01-31-drum-sound',
    'Drum & Sound Meditation: Imbolc Attunement',
    'drum-sound',
    '2027-01-31T19:30:00-05:00'::timestamptz,
    '2027-01-31T21:30:00-05:00'::timestamptz,
    false,
    '2027-01-31',
    '7:30 PM – 9:30 PM',
    'The Old Church with the Purple Door, 101 Main St, Horton, MI',
    'Gussy & Grymm',
    'Monthly drumming and sound bath meditation aligned with the Imbolc season.',
    'Settle into a grounding evening of rhythm and resonance. Our monthly drumming and sound bath meditation is aligned with the Imbolc season, a gentle way to close the Imbolc gathering day and attune to the first stirrings of the returning light.

Drums, percussion, and singing bowls carry you into rest. Come as you are; mats and seating are arranged for you.',
    '/events/drum-sound-2027-01-31.jpg',
    true,
    true,
    'published',
    'community',
    'edmmb377paruagrqlcgmqtkv50',
    'primary'
  ),
  (
    'oc-2027-02-05-bond-fyre',
    'Bond Fyre: Aquarius New Moon Communal Fire',
    'bond-fyre',
    '2027-02-05T17:30:00-05:00'::timestamptz,
    '2027-02-05T19:30:00-05:00'::timestamptz,
    false,
    '2027-02-05',
    '5:30 PM – 7:30 PM',
    'The Old Church with the Purple Door, 101 Main St, Horton, MI',
    'Gussy & Grymm',
    'Communal Bond Fyre gathering at sunset to honor the Aquarius New Moon.',
    'Gather with us at sunset to honor the Aquarius New Moon with a communal Bond Fyre. A midwinter fire for fresh vision, friendship, and the hopes we are ready to share with our community.

Outdoors weather permitting; moved indoors otherwise.',
    '/events/type-bond-fyre.jpg',
    true,
    true,
    'published',
    'community',
    'jipj6p9q1pjqof7rpnvqq2cufg',
    'primary'
  ),
  (
    'oc-2027-02-11-wytch-craft',
    'Wytch Craft Night',
    'wytch-craft',
    '2027-02-11T18:00:00-05:00'::timestamptz,
    '2027-02-11T21:00:00-05:00'::timestamptz,
    false,
    '2027-02-11',
    '6:00 PM – 9:00 PM',
    'The Old Church with the Purple Door, 101 Main St, Horton, MI',
    'Gussy & Grymm',
    'Monthly Wytch Craft Night at The Old Church. Drop-in rate $20 per session.',
    'Our monthly Wytch Craft Night returns to The Old Church. Spend a cozy February evening crafting by candlelight, sharing seasonal folk traditions, and making alongside fellow makers in community.

Drop-in rate: $20 per session.',
    '/events/type-wytch-craft.jpg',
    true,
    true,
    'published',
    'community',
    'u508lggbimotcr401nk8bpmov8',
    'primary'
  ),
  (
    'oc-2027-02-20-bond-fyre',
    'Bond Fyre: Full Snow Moon Communal Fire',
    'bond-fyre',
    '2027-02-20T18:00:00-05:00'::timestamptz,
    '2027-02-20T20:00:00-05:00'::timestamptz,
    false,
    '2027-02-20',
    '6:00 PM – 8:00 PM',
    'The Old Church with the Purple Door, 101 Main St, Horton, MI',
    'Gussy & Grymm',
    'Communal Bond Fyre gathering at sunset to honor the Full Snow Moon.',
    'Gather with us at sunset to honor the Full Snow Moon with a communal Bond Fyre. As winter begins to loosen its hold, we share warmth, stories, and good company around the fire.

Outdoors weather permitting; moved indoors otherwise.',
    '/events/type-bond-fyre.jpg',
    true,
    true,
    'published',
    'community',
    'eld4703kcphdb3k7vst6l677b8',
    'primary'
  ),
  (
    'oce-2027-03-04-bond-fyre',
    'Bond Fyre: Pisces New Moon Communal Fire',
    'bond-fyre',
    '2027-03-04T17:30:00-05:00'::timestamptz,
    '2027-03-04T19:30:00-05:00'::timestamptz,
    false,
    '2027-03-04',
    '5:30 PM – 7:30 PM',
    'The Old Church with the Purple Door, 101 Main St, Horton, MI',
    'Gussy & Grymm',
    'Communal Bond Fyre gathering at sunset to honor the Pisces New Moon. Outdoors weather permitting; moved indoors otherwise.',
    'Communal Bond Fyre gathering at sunset to honor the Pisces New Moon. Outdoors weather permitting; moved indoors otherwise.',
    '/events/type-bond-fyre.jpg',
    true,
    true,
    'published',
    'community',
    'h5ihl4vmvjrck2j1r13i291kto',
    'primary'
  ),
  (
    'oce-2027-03-11-wytch-craft',
    'Wytch Craft Night',
    'wytch-craft',
    '2027-03-11T18:00:00-05:00'::timestamptz,
    '2027-03-11T21:00:00-05:00'::timestamptz,
    false,
    '2027-03-11',
    '6:00 PM – 9:00 PM',
    'The Old Church with the Purple Door, 101 Main St, Horton, MI',
    'Gussy & Grymm',
    'Monthly Wytch Craft Night at The Old Church. Drop-in Rate: $20 per session.',
    'Monthly Wytch Craft Night at The Old Church. Drop-in Rate: $20 per session.',
    '/events/type-wytch-craft.jpg',
    true,
    true,
    'published',
    'community',
    'aue4qvjt45j6lg2sgvvcg7nd0s',
    'primary'
  ),
  (
    'oce-2027-03-21-ostara',
    'Wheel of the Year: Ostara Spring Equinox Gathering & Ceremony Fyre',
    'wheel-of-the-year',
    '2027-03-21T12:00:00-04:00'::timestamptz,
    '2027-03-21T20:00:00-04:00'::timestamptz,
    false,
    '2027-03-21',
    '12:00 PM – 8:00 PM',
    'The Old Church with the Purple Door, 101 Main St, Horton, MI',
    'Gussy & Grymm',
    'Doors open at noon for Vernal Equinox balance rites, garden and seed blessings, Ostara Spring Awakening potluck, and the spring ceremony fyre.',
    'Doors open at noon (12:00 PM) and conclude when the embers of the ceremony fyre turn black.

Potluck Theme: Ostara Spring Awakening (fresh spring greens, egg dishes, sprouts, hot cross buns, floral honey cakes).

Ritual & Fellowship: Vernal Equinox balance rites, garden and seed blessings, and lighting the spring ceremony fyre.',
    '/events/type-ostara.jpg',
    true,
    true,
    'published',
    'community',
    '97vmibauq315venlkovtvgndjs',
    'primary'
  ),
  (
    'oce-2027-03-21-drum-sound',
    'Drum & Sound Meditation: Ostara Equinox Attunement',
    'drum-sound',
    '2027-03-21T19:30:00-04:00'::timestamptz,
    '2027-03-21T21:30:00-04:00'::timestamptz,
    false,
    '2027-03-21',
    '7:30 PM – 9:30 PM',
    'The Old Church with the Purple Door, 101 Main St, Horton, MI',
    'Gussy & Grymm',
    'Monthly Drum & Sound Bath Meditation aligned with the Ostara Equinox season.',
    'Monthly Drum & Sound Bath Meditation aligned with the Ostara Equinox season.',
    '/events/type-drum-circle.jpg',
    true,
    true,
    'published',
    'community',
    '4gf62ch2d7qkse7mqsj2f5qnis',
    'primary'
  ),
  (
    'oce-2027-03-22-bond-fyre',
    'Bond Fyre: Full Worm Moon Communal Fire',
    'bond-fyre',
    '2027-03-22T18:00:00-04:00'::timestamptz,
    '2027-03-22T20:00:00-04:00'::timestamptz,
    false,
    '2027-03-22',
    '6:00 PM – 8:00 PM',
    'The Old Church with the Purple Door, 101 Main St, Horton, MI',
    'Gussy & Grymm',
    'Communal Bond Fyre gathering at sunset to honor the Full Worm Moon. Outdoors weather permitting; moved indoors otherwise.',
    'Communal Bond Fyre gathering at sunset to honor the Full Worm Moon. Outdoors weather permitting; moved indoors otherwise.',
    '/events/type-bond-fyre.jpg',
    true,
    true,
    'published',
    'community',
    'c27976f7fkh9sf0luau5puahkk',
    'primary'
  )
on conflict (id) do nothing;

-- Attach FK from community_event_rsvps.event_id -> community_events.id only if no orphan rows exist.
do $$
begin
  if not exists (
    select 1 from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname = 'community_event_rsvps'
      and con.conname = 'community_event_rsvps_event_id_fkey'
  ) and not exists (
    select 1 from public.community_event_rsvps r
    left join public.community_events e on e.id = r.event_id
    where e.id is null
  ) then
    alter table public.community_event_rsvps
      add constraint community_event_rsvps_event_id_fkey
      foreign key (event_id) references public.community_events(id) on delete cascade;
  end if;
end $$;
