-- OCAB-37: Private per-user photos for Personal Foraging Log entries.
-- LOCAL ONLY until Grymm signs off. Idempotent.
-- Privacy model: every photo lives under the owner's own folder
--   foraging-photos/<auth.uid()>/<entry_id>/<uuid>.<ext>
-- and storage RLS lets ONLY that signed-in community participant (or the owner using the
-- community app) select / insert / update / delete objects in their own folder.
-- Couples, vendor guests, other members, and anon can never read these objects.
-- Photos are served only through short-lived signed URLs minted with the owner's session.

-- 1. Private bucket (public = false), 10 MB per photo, common phone/camera image types.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'foraging-photos',
  'foraging-photos',
  false,
  10485760,
  array['image/jpeg','image/png','image/webp','image/heic','image/heif']::text[]
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2. Owner-folder-only storage policies (separate per command).
drop policy if exists foraging_photos_owner_select on storage.objects;
create policy foraging_photos_owner_select on storage.objects for select to authenticated
  using (
    bucket_id = 'foraging-photos'
    and (select public.is_community_participant())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists foraging_photos_owner_insert on storage.objects;
create policy foraging_photos_owner_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'foraging-photos'
    and (select public.is_community_participant())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists foraging_photos_owner_update on storage.objects;
create policy foraging_photos_owner_update on storage.objects for update to authenticated
  using (
    bucket_id = 'foraging-photos'
    and (select public.is_community_participant())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'foraging-photos'
    and (select public.is_community_participant())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists foraging_photos_owner_delete on storage.objects;
create policy foraging_photos_owner_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'foraging-photos'
    and (select public.is_community_participant())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- 3. Up to 6 photo paths per foraging entry. The existing owner-only RLS on
--    foraging_log_entries (user_id = auth.uid() and is_community_participant()) already
--    keeps this column private to the entry owner.
alter table public.foraging_log_entries
  add column if not exists photo_paths text[] not null default '{}';

alter table public.foraging_log_entries drop constraint if exists foraging_log_photo_paths_max;
alter table public.foraging_log_entries add constraint foraging_log_photo_paths_max
  check (cardinality(photo_paths) <= 6);

-- Every stored path must sit inside the entry owner's own folder and name this entry:
--   <user_id>/<entry_id>/<uuid>.<ext>
create or replace function public.foraging_log_photo_paths_guard()
returns trigger language plpgsql security invoker set search_path = public as $$
declare
  p text;
  expected_prefix text;
begin
  if new.photo_paths is null then
    new.photo_paths := '{}';
  end if;
  expected_prefix := new.user_id::text || '/' || new.id::text || '/';
  foreach p in array new.photo_paths loop
    if p is null
       or left(p, length(expected_prefix)) <> expected_prefix
       or p !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|heic|heif)$' then
      raise exception 'Foraging photo path must be inside your own foraging photo folder';
    end if;
  end loop;
  return new;
end $$;

drop trigger if exists foraging_log_photo_paths_guard on public.foraging_log_entries;
create trigger foraging_log_photo_paths_guard
  before insert or update of photo_paths, user_id on public.foraging_log_entries
  for each row execute function public.foraging_log_photo_paths_guard();
