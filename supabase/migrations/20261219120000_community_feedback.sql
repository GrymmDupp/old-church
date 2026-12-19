-- Community issue / feedback reports (community side only; no wedding tables are referenced).
-- Members report bugs, typos, missing Codex entries or general feedback from any /community page.
-- Members can file a report and read their own; the owner (public.is_admin()) reads and reviews all.

create table if not exists public.community_feedback (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid references auth.users(id) on delete set null,
  user_email   text,
  user_name    text,
  page_url     text not null,
  category     text not null check (category in ('bug', 'typo', 'missing_entry', 'feedback')),
  message      text not null,
  status       text not null default 'open' check (status in ('open', 'reviewed', 'resolved')),
  admin_notes  text,
  created_at   timestamptz not null default now(),
  resolved_at  timestamptz
);
create index if not exists community_feedback_status_idx on public.community_feedback (status, created_at desc);
create index if not exists community_feedback_user_idx on public.community_feedback (user_id, created_at desc);

-- Before insert: the reporter is always the signed-in user; name and email come from the profile
-- (never trusted from the client); text is cleaned and length-checked; new reports always start 'open'.
create or replace function public.community_feedback_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_recent int;
begin
  if auth.uid() is null then
    raise exception 'Sign in to send feedback' using errcode = 'insufficient_privilege';
  end if;
  new.user_id := auth.uid();
  new.message := trim(regexp_replace(coalesce(new.message, ''), '[\x01-\x08\x0B\x0C\x0E-\x1F]', '', 'g'));
  new.page_url := left(trim(coalesce(new.page_url, '')), 500);
  if length(new.message) < 3 then raise exception 'Please write a few words about the issue'; end if;
  if length(new.message) > 4000 then raise exception 'Feedback is limited to 4000 characters'; end if;
  if length(new.page_url) = 0 then new.page_url := '/community'; end if;

  select coalesce(p.email, (select u.email from auth.users u where u.id = auth.uid())),
         left(coalesce(nullif(trim(p.display_name), ''), nullif(split_part(p.email, '@', 1), '')), 80)
    into new.user_email, new.user_name
    from public.profiles p where p.user_id = auth.uid();
  if new.user_email is null then
    select u.email into new.user_email from auth.users u where u.id = auth.uid();
  end if;

  new.status := 'open';
  new.admin_notes := null;
  new.resolved_at := null;
  new.created_at := now();

  select count(*) into v_recent from public.community_feedback
   where user_id = auth.uid() and created_at > now() - interval '1 hour';
  if v_recent >= 20 then raise exception 'Thank you! You have sent several reports in the last hour. Please try again later.'; end if;
  return new;
end $$;
drop trigger if exists community_feedback_before_insert on public.community_feedback;
create trigger community_feedback_before_insert before insert on public.community_feedback
  for each row execute function public.community_feedback_before_insert();

-- Before update (owner review): the report itself stays as submitted; only status and admin notes change.
-- resolved_at is stamped when marked resolved and cleared when reopened.
create or replace function public.community_feedback_before_update()
returns trigger language plpgsql set search_path = public as $$
begin
  new.id := old.id;
  new.user_id := old.user_id;
  new.user_email := old.user_email;
  new.user_name := old.user_name;
  new.page_url := old.page_url;
  new.category := old.category;
  new.message := old.message;
  new.created_at := old.created_at;
  if new.admin_notes is not null then new.admin_notes := left(new.admin_notes, 4000); end if;
  if new.status = 'resolved' then
    if old.status is distinct from 'resolved' or old.resolved_at is null then new.resolved_at := now(); end if;
  else
    new.resolved_at := null;
  end if;
  return new;
end $$;
drop trigger if exists community_feedback_before_update on public.community_feedback;
create trigger community_feedback_before_update before update on public.community_feedback
  for each row execute function public.community_feedback_before_update();

alter table public.community_feedback enable row level security;
revoke all on public.community_feedback from anon, authenticated;
grant select, insert, update on public.community_feedback to authenticated;
grant select, insert, update, delete on public.community_feedback to service_role;

-- Reporters file their own reports (community members, vendor-only accounts and the owner; never couples).
drop policy if exists community_feedback_insert_own on public.community_feedback;
create policy community_feedback_insert_own on public.community_feedback for insert to authenticated
  with check (user_id = auth.uid() and (public.is_admin() or public.current_profile_role() in ('community', 'vendor_guest')));

-- Reporters read their own reports; the owner reads all.
drop policy if exists community_feedback_select_own on public.community_feedback;
create policy community_feedback_select_own on public.community_feedback for select to authenticated
  using (user_id = auth.uid());
drop policy if exists community_feedback_admin_select on public.community_feedback;
create policy community_feedback_admin_select on public.community_feedback for select to authenticated
  using (public.is_admin());

-- Only the owner updates (status, admin notes).
drop policy if exists community_feedback_admin_update on public.community_feedback;
create policy community_feedback_admin_update on public.community_feedback for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
