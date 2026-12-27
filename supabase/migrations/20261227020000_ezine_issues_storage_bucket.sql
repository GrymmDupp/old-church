-- Private Supabase Storage bucket for intact back-issue Purple Door eZine PDFs.
-- Readable via short-lived signed URLs after verifying community participant or admin auth.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ezine-issues',
  'ezine-issues',
  false,
  157286400,
  array['application/pdf']::text[]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists ezine_issues_objects_select on storage.objects;
create policy ezine_issues_objects_select
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'ezine-issues'
    and ((select public.is_community_participant()) or (select public.is_admin()))
  );

drop policy if exists ezine_issues_objects_admin_insert on storage.objects;
create policy ezine_issues_objects_admin_insert
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'ezine-issues'
    and (select public.is_admin())
  );

drop policy if exists ezine_issues_objects_admin_update on storage.objects;
create policy ezine_issues_objects_admin_update
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'ezine-issues'
    and (select public.is_admin())
  )
  with check (
    bucket_id = 'ezine-issues'
    and (select public.is_admin())
  );

drop policy if exists ezine_issues_objects_admin_delete on storage.objects;
create policy ezine_issues_objects_admin_delete
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'ezine-issues'
    and (select public.is_admin())
  );
