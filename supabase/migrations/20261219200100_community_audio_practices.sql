-- M10: Human-Recorded Audio Practices Library (polish spec §5.5)
-- Strictly community-side: community members read published practices & manage only their own progress;
-- admins manage practices & uploads; couples, vendor_guest, and anon refused.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'audio-practices',
  'audio-practices',
  false,
  104857600,
  array['audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/wav', 'audio/x-wav', 'audio/webm', 'audio/ogg']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Also allow WebM and OGG audio uploads in member-work bucket for Book of Shadows Phase 2 audio uploads.
update storage.buckets
set allowed_mime_types = array[
  'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif',
  'application/pdf',
  'audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/wav', 'audio/x-wav', 'audio/webm', 'audio/ogg'
]
where id = 'member-work';

create table if not exists public.audio_practices (
  id                   uuid primary key default gen_random_uuid(),
  slug                 text not null unique check (slug ~ '^[a-z0-9-]{2,120}$'),
  title                text not null check (length(title) between 2 and 160),
  kind                 text not null check (kind in ('meditation', 'chant', 'breath', 'spoken_sabbat', 'story', 'blessing', 'music')),
  narrator_name        text not null check (length(narrator_name) between 1 and 120),
  narrator_role        text check (narrator_role is null or narrator_role in ('gussy_grymm', 'guild_member', 'ezine_contributor', 'guest')),
  recorded_by_human    boolean not null default true,
  voice_primary        boolean not null default true,
  guild_id             text check (guild_id is null or guild_id ~ '^guild--[a-z0-9-]{1,60}$'),
  sabbat               text check (sabbat is null or sabbat in ('samhain', 'yule', 'imbolc', 'ostara', 'beltane', 'litha', 'lammas', 'mabon')),
  description          text check (description is null or length(description) <= 2000),
  transcript           text check (transcript is null or length(transcript) <= 100000),
  cultural_care_notice text check (cultural_care_notice is null or length(cultural_care_notice) <= 1000),
  music_credit         text check (music_credit is null or length(music_credit) <= 300),
  consent_note         text check (consent_note is null or length(consent_note) <= 1000),
  storage_path         text not null check (length(storage_path) <= 300),
  duration_sec         integer check (duration_sec is null or duration_sec between 1 and 14400),
  cover_path           text,
  tags                 text[] not null default '{}',
  published            boolean not null default false,
  published_at         timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint audio_human_voice_required check (not published or recorded_by_human)
);

create index if not exists audio_practices_published_idx on public.audio_practices (published, published_at desc);
create index if not exists audio_practices_guild_idx on public.audio_practices (guild_id) where guild_id is not null;

create or replace function public.touch_audio_practices()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if new.published and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists audio_practices_touch on public.audio_practices;
create trigger audio_practices_touch
  before insert or update on public.audio_practices
  for each row execute function public.touch_audio_practices();

create table if not exists public.audio_practice_progress (
  user_id      uuid not null references auth.users(id) on delete cascade default auth.uid(),
  practice_id  uuid not null references public.audio_practices(id) on delete cascade,
  position_sec integer not null default 0 check (position_sec >= 0),
  completed    boolean not null default false,
  downloaded   boolean not null default false,
  updated_at   timestamptz not null default now(),
  primary key (user_id, practice_id)
);

create index if not exists audio_practice_progress_practice_idx on public.audio_practice_progress (practice_id);

create or replace function public.touch_audio_practice_progress()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists audio_practice_progress_touch on public.audio_practice_progress;
create trigger audio_practice_progress_touch
  before update on public.audio_practice_progress
  for each row execute function public.touch_audio_practice_progress();

alter table public.audio_practices         enable row level security;
alter table public.audio_practice_progress enable row level security;

revoke all on public.audio_practices, public.audio_practice_progress from anon;
grant select on public.audio_practices to authenticated;
grant select, insert, update, delete on public.audio_practice_progress to authenticated;
grant insert, update, delete on public.audio_practices to authenticated;

drop policy if exists audio_practices_read on public.audio_practices;
create policy audio_practices_read on public.audio_practices for select to authenticated
  using (public.is_admin() or (published and public.current_profile_role() = 'community'));

drop policy if exists audio_practices_admin on public.audio_practices;
create policy audio_practices_admin on public.audio_practices for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists audio_progress_own on public.audio_practice_progress;
create policy audio_progress_own on public.audio_practice_progress for all to authenticated
  using (user_id = (select auth.uid()) and public.current_profile_role() = 'community')
  with check (user_id = (select auth.uid()) and public.current_profile_role() = 'community');

-- Storage: signed-in community members & admins read objects; only admins write/delete.
drop policy if exists audio_practices_objects_read on storage.objects;
create policy audio_practices_objects_read on storage.objects for select to authenticated
  using (bucket_id = 'audio-practices' and (public.is_admin() or public.current_profile_role() = 'community'));

drop policy if exists audio_practices_objects_admin on storage.objects;
create policy audio_practices_objects_admin on storage.objects for all to authenticated
  using (bucket_id = 'audio-practices' and public.is_admin())
  with check (bucket_id = 'audio-practices' and public.is_admin());
