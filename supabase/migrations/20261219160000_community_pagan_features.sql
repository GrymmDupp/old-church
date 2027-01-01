-- M01: Pagan community features (Book of Shadows extensions, bookmarks, community altar candles, event RSVPs).
-- Strictly community-side only. No wedding tables referenced. Additive and idempotent.

-- 1. Extend public.journal_entries for Book of Shadows basics
alter table public.journal_entries
  add column if not exists entry_type text not null default 'note'
    check (entry_type in ('ritual','tarot','dream','sabbat','study','note')),
  add column if not exists moon_phase text
    check (moon_phase is null or moon_phase in (
      'New Moon','Waxing Crescent','First Quarter','Waxing Gibbous',
      'Full Moon','Waning Gibbous','Last Quarter','Waning Crescent'
    )),
  add column if not exists moon_illumination smallint
    check (moon_illumination is null or (moon_illumination between 0 and 100)),
  add column if not exists entry_date date,
  add column if not exists tags text[] not null default '{}';

create index if not exists journal_entries_user_type_idx
  on public.journal_entries (user_id, entry_type, created_at desc);

-- 2. Codex entries linked to a journal entry (Keeper ids, e.g. 'plant--mugwort')
create table if not exists public.journal_entry_links (
  journal_id uuid not null references public.journal_entries(id) on delete cascade,
  entry_id   text not null check (entry_id ~ '^[a-z-]+--[a-z0-9-]{1,120}$'),
  primary key (journal_id, entry_id)
);

alter table public.journal_entry_links enable row level security;
revoke all on public.journal_entry_links from anon;
grant select, insert, update, delete on public.journal_entry_links to authenticated;

drop policy if exists journal_links_own on public.journal_entry_links;
create policy journal_links_own on public.journal_entry_links for all to authenticated
  using (exists (
    select 1 from public.journal_entries j
    where j.id = journal_id
      and j.user_id = (select auth.uid())
      and public.current_profile_role() = 'community'
  ))
  with check (exists (
    select 1 from public.journal_entries j
    where j.id = journal_id
      and j.user_id = (select auth.uid())
      and public.current_profile_role() = 'community'
  ));

-- 3. Community bookmarks (Codex entries, guilds, eZine issues)
create table if not exists public.community_bookmarks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  target_kind text not null check (target_kind in ('codex','guild','zine')),
  target_id   text not null check (length(target_id) between 3 and 160),
  note        text check (note is null or length(note) <= 500),
  created_at  timestamptz not null default now(),
  unique (user_id, target_kind, target_id)
);
create index if not exists community_bookmarks_user_idx
  on public.community_bookmarks (user_id, created_at desc);

alter table public.community_bookmarks enable row level security;
revoke all on public.community_bookmarks from anon;
grant select, insert, update, delete on public.community_bookmarks to authenticated;

drop policy if exists bookmarks_own on public.community_bookmarks;
create policy bookmarks_own on public.community_bookmarks for all to authenticated
  using (user_id = (select auth.uid()) and public.current_profile_role() = 'community')
  with check (user_id = (select auth.uid()) and public.current_profile_role() = 'community');

-- 4. Community Altar candles & moderation reports
create table if not exists public.community_candles (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade default auth.uid(),
  display_name   text check (display_name is null or length(display_name) <= 80),
  is_anonymous   boolean not null default false,
  intention_type text not null check (intention_type in ('healing','gratitude','remembrance','blessing','solstice_sabbat')),
  candle_color   text not null default 'white'
                   check (candle_color in ('white','red','orange','yellow','green','blue','purple','pink','black','gold','silver')),
  message        text check (message is null or length(message) <= 280),
  hidden         boolean not null default false,
  hidden_reason  text check (hidden_reason is null or length(hidden_reason) <= 300),
  report_count   integer not null default 0 check (report_count >= 0),
  created_at     timestamptz not null default now(),
  expires_at     timestamptz not null default (now() + interval '7 days')
);
create index if not exists community_candles_active_idx
  on public.community_candles (hidden, expires_at desc);
create index if not exists community_candles_user_idx
  on public.community_candles (user_id, expires_at desc);

create table if not exists public.community_candle_reports (
  candle_id  uuid not null references public.community_candles(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  reason     text check (reason is null or length(reason) <= 500),
  created_at timestamptz not null default now(),
  primary key (candle_id, user_id)
);

create or replace function public.prepare_community_candle()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  req_role text := coalesce(current_setting('role', true), '');
  elevated boolean := public.is_admin() or req_role in ('postgres', 'service_role', 'supabase_admin');
  active_cnt integer;
  prof_name text;
begin
  if new.message is not null then
    new.message := nullif(btrim(regexp_replace(new.message, E'[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]', '', 'g')), '');
  end if;

  if tg_op = 'INSERT' then
    if not elevated then
      new.user_id := auth.uid();
      new.hidden := false;
      new.hidden_reason := null;
      new.report_count := 0;
      new.expires_at := now() + interval '7 days';
      select count(*) into active_cnt
      from public.community_candles
      where user_id = new.user_id and hidden = false and expires_at > now();
      if active_cnt >= 3 then
        raise exception 'You may have at most 3 active candles lit at a time.';
      end if;
    end if;
    if new.is_anonymous then
      new.display_name := null;
    else
      select p.display_name into prof_name from public.profiles p where p.user_id = new.user_id;
      new.display_name := left(nullif(btrim(coalesce(prof_name, new.display_name, '')), ''), 80);
    end if;
    return new;
  end if;

  -- UPDATE
  if not elevated and coalesce(current_setting('app.internal_candle_report', true), '') <> '1' then
    if new.user_id <> old.user_id
       or new.hidden <> old.hidden
       or new.hidden_reason is distinct from old.hidden_reason
       or new.report_count <> old.report_count
       or new.expires_at <> old.expires_at then
      raise exception 'Only moderators may change candle moderation fields.';
    end if;
    if new.is_anonymous then
      new.display_name := null;
    else
      select p.display_name into prof_name from public.profiles p where p.user_id = new.user_id;
      new.display_name := left(nullif(btrim(coalesce(prof_name, old.display_name, '')), ''), 80);
    end if;
  end if;
  return new;
end $$;

drop trigger if exists community_candles_prepare on public.community_candles;
create trigger community_candles_prepare before insert or update on public.community_candles
  for each row execute function public.prepare_community_candle();

create or replace function public.bump_candle_report_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform set_config('app.internal_candle_report', '1', true);
  update public.community_candles
  set report_count = report_count + 1
  where id = new.candle_id;
  return new;
end $$;

drop trigger if exists community_candle_reports_bump on public.community_candle_reports;
create trigger community_candle_reports_bump after insert on public.community_candle_reports
  for each row execute function public.bump_candle_report_count();

alter table public.community_candles enable row level security;
alter table public.community_candle_reports enable row level security;
revoke all on public.community_candles, public.community_candle_reports from anon;
grant select, insert, update, delete on public.community_candles to authenticated;
grant select, insert on public.community_candle_reports to authenticated;

drop policy if exists candles_read_board on public.community_candles;
create policy candles_read_board on public.community_candles for select to authenticated
  using (
    (public.current_profile_role() = 'community' or public.is_admin())
    and ((hidden = false and expires_at > now()) or user_id = (select auth.uid()) or public.is_admin())
  );

drop policy if exists candles_insert_own on public.community_candles;
create policy candles_insert_own on public.community_candles for insert to authenticated
  with check (user_id = (select auth.uid()) and public.current_profile_role() = 'community' and hidden = false);

drop policy if exists candles_update_own on public.community_candles;
create policy candles_update_own on public.community_candles for update to authenticated
  using (user_id = (select auth.uid()) and public.current_profile_role() = 'community')
  with check (user_id = (select auth.uid()) and public.current_profile_role() = 'community');

drop policy if exists candles_delete_own on public.community_candles;
create policy candles_delete_own on public.community_candles for delete to authenticated
  using ((user_id = (select auth.uid()) and public.current_profile_role() = 'community') or public.is_admin());

drop policy if exists candles_admin_update on public.community_candles;
create policy candles_admin_update on public.community_candles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists candle_reports_insert_own on public.community_candle_reports;
create policy candle_reports_insert_own on public.community_candle_reports for insert to authenticated
  with check (user_id = (select auth.uid()) and public.current_profile_role() = 'community');

drop policy if exists candle_reports_admin_read on public.community_candle_reports;
create policy candle_reports_admin_read on public.community_candle_reports for select to authenticated
  using (public.is_admin());

-- 5. Community Event RSVPs (community events only; never wedding calendar)
create table if not exists public.community_event_rsvps (
  event_id    text not null check (length(event_id) between 3 and 160),
  user_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  status      text not null check (status in ('going','interested')),
  guest_count smallint not null default 0 check (guest_count between 0 and 10),
  note        text check (note is null or length(note) <= 500),
  share_name  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (event_id, user_id)
);

create or replace function public.touch_community_event_rsvp()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists community_event_rsvps_touch on public.community_event_rsvps;
create trigger community_event_rsvps_touch before update on public.community_event_rsvps
  for each row execute function public.touch_community_event_rsvp();

alter table public.community_event_rsvps enable row level security;
revoke all on public.community_event_rsvps from anon;
grant select, insert, update, delete on public.community_event_rsvps to authenticated;

drop policy if exists rsvps_own on public.community_event_rsvps;
create policy rsvps_own on public.community_event_rsvps for all to authenticated
  using (user_id = (select auth.uid()) and public.current_profile_role() = 'community')
  with check (user_id = (select auth.uid()) and public.current_profile_role() = 'community');

drop policy if exists rsvps_admin_read on public.community_event_rsvps;
create policy rsvps_admin_read on public.community_event_rsvps for select to authenticated
  using (public.is_admin());

-- Aggregate counts without exposing who RSVPed
create or replace function public.community_event_rsvp_counts(p_event_ids text[])
returns table (event_id text, going bigint, interested bigint, guests bigint)
language sql security definer set search_path = public as $$
  select r.event_id,
         count(*) filter (where r.status = 'going'),
         count(*) filter (where r.status = 'interested'),
         coalesce(sum(r.guest_count) filter (where r.status = 'going'), 0)
  from public.community_event_rsvps r
  where r.event_id = any(p_event_ids)
    and (public.current_profile_role() = 'community' or public.is_admin())
  group by r.event_id
$$;
revoke all on function public.community_event_rsvp_counts(text[]) from public, anon;
grant execute on function public.community_event_rsvp_counts(text[]) to authenticated;
