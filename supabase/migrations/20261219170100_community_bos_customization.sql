-- M06: Book of Shadows Customization, Experience Modes, Member Work Uploads & Sharing Pipeline.
-- Strictly community-side only. Additive and idempotent. Depends on M01, M04, M05.

-- 1. member_preferences (owner-only community RLS; no admin read)
create table if not exists public.member_preferences (
  user_id              uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  experience_mode      text not null default 'practitioner'
                         check (experience_mode in ('new_witch','practitioner','elder')),
  experience_chosen_at timestamptz,
  bos_title            text not null default 'Book of Shadows' check (length(bos_title) between 1 and 60),
  bos_subtitle         text check (bos_subtitle is null or length(bos_subtitle) <= 120),
  bos_theme            text not null default 'candlelit_parchment'
                         check (bos_theme in ('candlelit_parchment','moonlit_indigo','woodland_moss',
                                              'hearth_terracotta','obsidian_silver','high_contrast')),
  apply_theme_globally boolean not null default false,
  bos_font             text not null default 'serif'
                         check (bos_font in ('serif','humanist_sans','dyslexia_friendly')),
  bos_text_size        text not null default 'm' check (bos_text_size in ('s','m','l','xl')),
  bos_cover_upload_id  uuid,
  bos_banner_upload_id uuid,
  reduce_motion        boolean not null default false,
  auto_stamp_moon      boolean not null default true,
  auto_stamp_wheel     boolean not null default false,
  path_tags            text[] not null default '{}'
                         check (cardinality(path_tags) <= 21),
  pinned_guilds        text[] not null default '{}'
                         check (cardinality(pinned_guilds) <= 4),
  seasonal_sabbats     boolean not null default true,
  seasonal_lunar       boolean not null default true,
  seasonal_local       boolean not null default false,
  seasonal_personal    boolean not null default true,
  home_layout          jsonb not null default '[]'::jsonb,
  home_layout_custom   boolean not null default false,
  first_week_progress  jsonb not null default '{}'::jsonb,
  first_week_dismissed boolean not null default false,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create or replace function public.touch_member_preferences()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists member_preferences_touch on public.member_preferences;
create trigger member_preferences_touch before update on public.member_preferences
  for each row execute function public.touch_member_preferences();

alter table public.member_preferences enable row level security;
revoke all on public.member_preferences from anon;
grant select, insert, update, delete on public.member_preferences to authenticated;

drop policy if exists member_preferences_own on public.member_preferences;
create policy member_preferences_own on public.member_preferences for all to authenticated
  using (user_id = (select auth.uid()) and public.current_profile_role() = 'community')
  with check (user_id = (select auth.uid()) and public.current_profile_role() = 'community');
-- Deliberately no admin read policy.

-- 2. bos_sections (custom BoS sections; owner-only community RLS; no admin read)
create table if not exists public.bos_sections (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  starter_key text check (starter_key is null or starter_key in
                ('journal','spells_rituals','herbal_kitchen','dreams_divination','ancestors_place','altar_craft')),
  name        text not null check (length(name) between 1 and 60),
  icon        text not null default 'book' check (icon ~ '^[a-z_]{2,30}$'),
  color_token text not null default 'parchment'
                check (color_token in ('parchment','purple','moss','indigo','terracotta','silver','ember','rose')),
  sort_order  integer not null default 0,
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, starter_key)
);
create index if not exists bos_sections_user_idx on public.bos_sections (user_id, sort_order);

create or replace function public.touch_bos_sections()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists bos_sections_touch on public.bos_sections;
create trigger bos_sections_touch before update on public.bos_sections
  for each row execute function public.touch_bos_sections();

alter table public.bos_sections enable row level security;
revoke all on public.bos_sections from anon;
grant select, insert, update, delete on public.bos_sections to authenticated;

drop policy if exists bos_sections_own on public.bos_sections;
create policy bos_sections_own on public.bos_sections for all to authenticated
  using (user_id = (select auth.uid()) and public.current_profile_role() = 'community')
  with check (user_id = (select auth.uid()) and public.current_profile_role() = 'community');
-- Deliberately no admin read policy.

-- 3. Extend journal_entries for Book of Shadows + view bos_entries
alter table public.journal_entries
  add column if not exists section_id uuid references public.bos_sections(id) on delete set null,
  add column if not exists wheel_day text
    check (wheel_day is null or wheel_day in (
      'Majickal Monday','Tarot Tuesday','Wortcunning Wednesday',
      'Theosophy Thursday','Folklore Friday','Supernatural Saturday','Soul Care Sunday')),
  add column if not exists body_format text not null default 'plain'
    check (body_format in ('plain','markdown')),
  add column if not exists pinned boolean not null default false;

alter table public.journal_entries alter column body_format set default 'markdown';

alter table public.journal_entries drop constraint if exists journal_entries_body_check;
alter table public.journal_entries add constraint journal_entries_body_check
  check (length(body) between 1 and 100000);

create index if not exists journal_entries_section_idx
  on public.journal_entries (user_id, section_id, created_at desc);

create or replace function public.bos_entry_section_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.section_id is not null and not exists (
       select 1 from public.bos_sections s where s.id = new.section_id and s.user_id = new.user_id) then
    raise exception 'Section does not belong to this member';
  end if;
  return new;
end $$;

drop trigger if exists journal_entries_section_guard on public.journal_entries;
create trigger journal_entries_section_guard before insert or update of section_id on public.journal_entries
  for each row execute function public.bos_entry_section_guard();

create or replace view public.bos_entries with (security_invoker = true) as
  select * from public.journal_entries;
revoke all on public.bos_entries from anon;
grant select on public.bos_entries to authenticated;

-- 4. bos_entry_guild_links
create table if not exists public.bos_entry_guild_links (
  journal_id uuid not null references public.journal_entries(id) on delete cascade,
  lesson_id  uuid not null,
  guild_id   text not null check (guild_id ~ '^guild--[a-z0-9-]{1,60}$'),
  created_at timestamptz not null default now(),
  primary key (journal_id, lesson_id)
);

alter table public.bos_entry_guild_links enable row level security;
revoke all on public.bos_entry_guild_links from anon;
grant select, insert, delete on public.bos_entry_guild_links to authenticated;

drop policy if exists bos_guild_links_own on public.bos_entry_guild_links;
create policy bos_guild_links_own on public.bos_entry_guild_links for all to authenticated
  using (exists (select 1 from public.journal_entries j where j.id = journal_id
                   and j.user_id = (select auth.uid()) and public.current_profile_role() = 'community'))
  with check (exists (select 1 from public.journal_entries j where j.id = journal_id
                   and j.user_id = (select auth.uid()) and public.current_profile_role() = 'community'));

-- 5. member_uploads, bos_entry_uploads, upload_shares, upload_share_reports
create table if not exists public.member_uploads (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade default auth.uid(),
  kind           text not null check (kind in ('image','pdf','audio','video_link','bos_cover','bos_banner')),
  title          text check (title is null or length(title) <= 200),
  description    text check (description is null or length(description) <= 2000),
  alt_text       text check (alt_text is null or length(alt_text) <= 300),
  original_name  text check (original_name is null or length(original_name) <= 255),
  storage_path   text,
  preview_path   text,
  external_url   text check (external_url is null or external_url ~ '^https://(www.)?(youtube.com|youtu.be|vimeo.com)/'),
  mime_type      text,
  byte_size      bigint check (byte_size is null or byte_size >= 0),
  duration_sec   integer check (duration_sec is null or duration_sec between 0 and 1800),
  width          integer,
  height         integer,
  tags           text[] not null default '{}',
  status         text not null default 'pending' check (status in ('pending','ready','rejected')),
  reject_reason  text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check ((kind = 'video_link') = (external_url is not null))
);
create index if not exists member_uploads_user_idx on public.member_uploads (user_id, created_at desc);

do $$
begin
  alter table public.member_preferences
    add constraint member_preferences_cover_fk foreign key (bos_cover_upload_id) references public.member_uploads(id) on delete set null;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter table public.member_preferences
    add constraint member_preferences_banner_fk foreign key (bos_banner_upload_id) references public.member_uploads(id) on delete set null;
exception when duplicate_object then null;
end $$;

create table if not exists public.bos_entry_uploads (
  journal_id uuid not null references public.journal_entries(id) on delete cascade,
  upload_id  uuid not null references public.member_uploads(id) on delete cascade,
  sort_order integer not null default 0,
  caption    text check (caption is null or length(caption) <= 300),
  primary key (journal_id, upload_id)
);
create index if not exists bos_entry_uploads_upload_idx on public.bos_entry_uploads (upload_id);

create table if not exists public.upload_shares (
  id                  uuid primary key default gen_random_uuid(),
  upload_id           uuid not null references public.member_uploads(id) on delete cascade,
  user_id             uuid not null references auth.users(id) on delete cascade default auth.uid(),
  tier                text not null check (tier in ('guild_submission','community_showcase','ezine_pitch')),
  guild_id            text check (guild_id is null or guild_id ~ '^guild--[a-z0-9-]{1,60}$'),
  contribution_id     uuid,
  advancement_id      uuid,
  ezine_submission_id uuid references public.ezine_submissions(id) on delete set null,
  credit_name         text check (credit_name is null or length(credit_name) <= 80),
  caption             text check (caption is null or length(caption) <= 500),
  hidden              boolean not null default false,
  hidden_reason       text,
  report_count        integer not null default 0,
  created_at          timestamptz not null default now(),
  revoked_at          timestamptz,
  check (tier = 'ezine_pitch' or guild_id is not null),
  check (tier <> 'guild_submission' or contribution_id is not null or advancement_id is not null)
);
create index if not exists upload_shares_upload_idx on public.upload_shares (upload_id) where revoked_at is null;
create index if not exists upload_shares_showcase_idx on public.upload_shares (guild_id, created_at desc)
  where tier = 'community_showcase' and revoked_at is null and hidden = false;

create table if not exists public.upload_share_reports (
  share_id   uuid not null references public.upload_shares(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  reason     text check (reason is null or length(reason) <= 500),
  created_at timestamptz not null default now(),
  primary key (share_id, user_id)
);

-- 6. Quota, ownership, and moderation triggers
create or replace function public.member_uploads_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare used bigint; today int;
begin
  if auth.uid() is not null then
    new.user_id := auth.uid();
  end if;
  select coalesce(sum(byte_size), 0) into used from public.member_uploads
    where user_id = new.user_id and status <> 'rejected';
  if used + coalesce(new.byte_size, 0) > 1073741824 then
    raise exception 'Storage limit reached (1 GB)';
  end if;
  select count(*) into today from public.member_uploads
    where user_id = new.user_id and created_at > now() - interval '1 day';
  if today >= 60 then
    raise exception 'Daily upload limit reached';
  end if;
  return new;
end $$;

drop trigger if exists member_uploads_before_insert on public.member_uploads;
create trigger member_uploads_before_insert before insert on public.member_uploads
  for each row execute function public.member_uploads_before_insert();

create or replace function public.upload_shares_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    new.user_id := auth.uid();
  end if;
  if not exists (select 1 from public.member_uploads u
                 where u.id = new.upload_id and u.user_id = new.user_id and u.status = 'ready') then
    raise exception 'Upload not found';
  end if;
  new.hidden := false;
  new.report_count := 0;
  new.revoked_at := null;
  return new;
end $$;

drop trigger if exists upload_shares_before_insert on public.upload_shares;
create trigger upload_shares_before_insert before insert on public.upload_shares
  for each row execute function public.upload_shares_before_insert();

create or replace function public.upload_shares_before_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  req_role text := coalesce(nullif(current_setting('role', true), 'none'), session_user);
begin
  if req_role in ('postgres', 'service_role', 'supabase_admin')
     or coalesce(current_setting('bos.report_bump', true), '') = 'on' then
    return new;
  end if;
  if public.is_admin() and old.user_id <> auth.uid() then
    -- Admin moderation only: may toggle hidden / hidden_reason on community_showcase
    if old.tier <> 'community_showcase' then
      raise exception 'Admins may only moderate community showcase shares' using errcode = 'insufficient_privilege';
    end if;
    new.upload_id := old.upload_id;
    new.user_id := old.user_id;
    new.tier := old.tier;
    new.guild_id := old.guild_id;
    new.contribution_id := old.contribution_id;
    new.advancement_id := old.advancement_id;
    new.ezine_submission_id := old.ezine_submission_id;
    new.credit_name := old.credit_name;
    new.caption := old.caption;
    new.report_count := old.report_count;
    new.revoked_at := old.revoked_at;
    return new;
  end if;
  -- Owner cannot alter moderation columns
  if new.hidden is distinct from old.hidden
     or new.hidden_reason is distinct from old.hidden_reason
     or new.report_count is distinct from old.report_count then
    raise exception 'Only moderators may change moderation fields' using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;

drop trigger if exists upload_shares_before_update on public.upload_shares;
create trigger upload_shares_before_update before update on public.upload_shares
  for each row execute function public.upload_shares_before_update();

create or replace function public.upload_share_reports_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform set_config('bos.report_bump', 'on', true);
  update public.upload_shares set report_count = report_count + 1 where id = new.share_id;
  perform set_config('bos.report_bump', 'off', true);
  return new;
end $$;

drop trigger if exists upload_share_reports_after_insert on public.upload_share_reports;
create trigger upload_share_reports_after_insert after insert on public.upload_share_reports
  for each row execute function public.upload_share_reports_after_insert();

-- 7. Reviewer helper (admins OR Guild Leader of that guild OR Elder Guild leader)
create or replace function public.can_review_guild_work(p_keeper_guild_id text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
      or (
        public.current_profile_role() = 'community' and (
          public.is_guild_leader(replace(p_keeper_guild_id, 'guild--', 'guilds-'))
          or exists (
            select 1 from public.guild_memberships g
            where g.user_id = auth.uid()
              and g.guild_id = 'guilds-elder-guild'
              and g.rank in ('journeyman','master')
          )
        )
      )
$$;
revoke all on function public.can_review_guild_work(text) from public, anon;
grant execute on function public.can_review_guild_work(text) to authenticated;

-- 8. RLS for uploads, attachments, shares, reports
alter table public.member_uploads       enable row level security;
alter table public.bos_entry_uploads    enable row level security;
alter table public.upload_shares        enable row level security;
alter table public.upload_share_reports enable row level security;

revoke all on public.member_uploads, public.bos_entry_uploads, public.upload_shares, public.upload_share_reports from anon;
grant select, insert, update, delete on public.member_uploads, public.bos_entry_uploads, public.upload_shares to authenticated;
grant select, insert on public.upload_share_reports to authenticated;

drop policy if exists member_uploads_own on public.member_uploads;
create policy member_uploads_own on public.member_uploads for all to authenticated
  using (user_id = (select auth.uid()) and public.current_profile_role() = 'community')
  with check (user_id = (select auth.uid()) and public.current_profile_role() = 'community');

drop policy if exists member_uploads_shared_read on public.member_uploads;
create policy member_uploads_shared_read on public.member_uploads for select to authenticated
  using (exists (
    select 1 from public.upload_shares s
    where s.upload_id = member_uploads.id and s.revoked_at is null
      and (
        (s.tier = 'guild_submission' and public.can_review_guild_work(s.guild_id))
        or (s.tier = 'community_showcase' and s.hidden = false and public.current_profile_role() = 'community')
        or (s.tier = 'community_showcase' and public.is_admin())
      )));

drop policy if exists bos_entry_uploads_own on public.bos_entry_uploads;
create policy bos_entry_uploads_own on public.bos_entry_uploads for all to authenticated
  using (exists (select 1 from public.journal_entries j where j.id = journal_id
                   and j.user_id = (select auth.uid()) and public.current_profile_role() = 'community')
         and exists (select 1 from public.member_uploads u where u.id = upload_id and u.user_id = (select auth.uid())))
  with check (exists (select 1 from public.journal_entries j where j.id = journal_id
                   and j.user_id = (select auth.uid()) and public.current_profile_role() = 'community')
         and exists (select 1 from public.member_uploads u where u.id = upload_id and u.user_id = (select auth.uid())));

drop policy if exists upload_shares_own on public.upload_shares;
create policy upload_shares_own on public.upload_shares for all to authenticated
  using (user_id = (select auth.uid()) and public.current_profile_role() = 'community')
  with check (user_id = (select auth.uid()) and public.current_profile_role() = 'community');

drop policy if exists upload_shares_guild_reviewer_read on public.upload_shares;
create policy upload_shares_guild_reviewer_read on public.upload_shares for select to authenticated
  using (tier = 'guild_submission' and revoked_at is null and public.can_review_guild_work(guild_id));

drop policy if exists upload_shares_showcase_read on public.upload_shares;
create policy upload_shares_showcase_read on public.upload_shares for select to authenticated
  using (tier = 'community_showcase' and revoked_at is null
         and ((hidden = false and public.current_profile_role() = 'community') or public.is_admin()));

drop policy if exists upload_shares_admin_moderate on public.upload_shares;
create policy upload_shares_admin_moderate on public.upload_shares for update to authenticated
  using (public.is_admin() and tier = 'community_showcase')
  with check (public.is_admin() and tier = 'community_showcase');

drop policy if exists upload_share_reports_insert_own on public.upload_share_reports;
create policy upload_share_reports_insert_own on public.upload_share_reports for insert to authenticated
  with check (user_id = (select auth.uid()) and public.current_profile_role() = 'community'
              and exists (select 1 from public.upload_shares s where s.id = share_id
                            and s.tier = 'community_showcase' and s.revoked_at is null));

drop policy if exists upload_share_reports_admin_read on public.upload_share_reports;
create policy upload_share_reports_admin_read on public.upload_share_reports for select to authenticated
  using (public.is_admin());

-- Showcase view omitting user_id
create or replace view public.community_showcase_items
with (security_invoker = true) as
  select s.id as share_id, s.upload_id, s.guild_id, s.credit_name, s.caption, s.created_at,
         u.kind, u.title, u.description, u.alt_text, u.mime_type, u.width, u.height
  from public.upload_shares s
  join public.member_uploads u on u.id = s.upload_id
  where s.tier = 'community_showcase' and s.revoked_at is null and s.hidden = false and u.status = 'ready';

revoke all on public.community_showcase_items from anon;
grant select on public.community_showcase_items to authenticated;

-- 9. Private Storage bucket member-work (public = false)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('member-work', 'member-work', false, 52428800, array[
  'image/jpeg','image/png','image/webp','image/heic','image/heif',
  'application/pdf',
  'audio/mpeg','audio/mp4','audio/x-m4a','audio/wav','audio/x-wav'
])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists member_work_owner_all on storage.objects;
create policy member_work_owner_all on storage.objects for all to authenticated
  using (bucket_id = 'member-work'
         and (storage.foldername(name))[1] = auth.uid()::text
         and public.current_profile_role() = 'community')
  with check (bucket_id = 'member-work'
         and (storage.foldername(name))[1] = auth.uid()::text
         and (storage.foldername(name))[2] ~ '^[0-9a-f-]{36}$'
         and public.current_profile_role() = 'community');
