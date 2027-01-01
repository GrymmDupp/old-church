-- Purple Door eZine contributor dashboard (community side only).
-- Additive only: new ezine_* tables, helper functions, RLS policies, one PRIVATE storage bucket.
-- No wedding table (bookings, couples, payments, vendors, booking_documents ...) is referenced or changed.
--
-- Roles
--   contributor  any community member (profiles.role = 'community'); sees only their own pieces
--   editor       community member listed in public.ezine_roles with role 'editor' (designated by the owner)
--   owner/admin  public.is_admin(); can do everything editors can, plus manage issues, editors, guidelines
--   couples, vendor-only accounts and anonymous users: no access
--
-- Stages follow the Drive folders (plus draft, published and held-for-future):
--   draft | submitted (01_Submissions & Pitches) | in_review (02_In Review & Editing)
--   | final_approved (03_Final Approved Content) | published (Published)
--   | held_future (Held for Future Issue) | archived (04_Archive)

-- ---------------------------------------------------------------- roles (editors + contributor pen names)
create table if not exists public.ezine_roles (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  role         text not null default 'contributor' check (role in ('contributor', 'editor')),
  guild_scope  text[],
  display_name text,
  pen_name     text,
  bio          text,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------- issues
create table if not exists public.ezine_issues (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique,
  title          text not null,
  months_label   text,
  year           int,
  theme_notes    text,
  soft_deadline  date,
  hard_deadline  date,
  status         text not null default 'planning'
                 check (status in ('planning', 'open_for_submissions', 'editing', 'ready_for_layout', 'published', 'archived')),
  sort_order     int not null default 0,
  published_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- 2026 series "The Alchemy of the Wheel" (+ the special Samhain edition), from the Drive eZine folder.
insert into public.ezine_issues (slug, title, months_label, year, status, sort_order) values
  ('2026-01-spark-slumber',    'The Alchemy of Spark & Slumber',   'Jan–Feb 2026', 2026, 'published', 10),
  ('2026-03-bud-balance',      'The Alchemy of Bud & Balance',     'Mar–Apr 2026', 2026, 'published', 20),
  ('2026-05-flame-flourish',   'The Alchemy of Flame & Flourish',  'May–Jun 2026', 2026, 'published', 30),
  ('2026-07-harvest-hearth',   'The Alchemy of Harvest & Hearth',  'Jul–Aug 2026', 2026, 'published', 40),
  ('2026-09-shadow-soul',      'The Alchemy of Shadow & Soul',     'Sep–Oct 2026', 2026, 'published', 50),
  ('2026-samhain-crossroads',  'Samhain Edition: The Alchemy of the Crossroads', 'Special', 2026, 'published', 55),
  ('2026-11-stillness-stars',  'The Alchemy of Stillness & Stars', 'Nov–Dec 2026', 2026, 'editing', 60),
  ('2027-01-next-issue',       'Next issue (2027 theme to be set)', 'Jan–Feb 2027', 2027, 'open_for_submissions', 70)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------- submissions
create table if not exists public.ezine_submissions (
  id                    uuid primary key default gen_random_uuid(),
  contributor_id        uuid not null references auth.users (id) on delete cascade,
  contributor_email     text,
  author_name           text,
  pen_name              text,
  guild                 text not null check (guild in (
                          'Alchemist', 'Ancestor', 'Animal', 'Artisan', 'Astrology', 'Divination', 'Eco', 'Elder',
                          'Forager', 'Healers', 'Herbalist', 'Lore', 'Music', 'Oracle', 'Warrior', 'Witchling',
                          'Special Features')),
  issue_id              uuid references public.ezine_issues (id) on delete set null,
  type                  text not null default 'article' check (type in ('pitch', 'article', 'artwork', 'photo', 'puzzle', 'other')),
  article_type          text check (article_type is null or article_type in ('quick_tip', 'department', 'feature', 'long_form')),
  title                 text not null,
  body_text             text,
  word_count            int not null default 0,
  target_word_count     int,
  pitch_summary         text,
  stage                 text not null default 'draft'
                        check (stage in ('draft', 'submitted', 'in_review', 'final_approved', 'held_future', 'published', 'archived')),
  assigned_editor_id    uuid references auth.users (id) on delete set null,
  assigned_editor_name  text,
  edit1_by              text, edit1_at timestamptz,
  edit2_by              text, edit2_at timestamptz,
  final_edit_by         text, final_edit_at timestamptz,
  revision_requested    boolean not null default false,
  ready_for_publish     boolean,
  held_reason           text,
  archive_reason        text,
  originality_confirmed boolean not null default false,
  drive_name            text,
  current_version       int not null default 1,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  submitted_at          timestamptz
);
create index if not exists ezine_submissions_contributor_idx on public.ezine_submissions (contributor_id, updated_at desc);
create index if not exists ezine_submissions_issue_stage_idx on public.ezine_submissions (issue_id, stage);

create table if not exists public.ezine_submission_files (
  id                uuid primary key default gen_random_uuid(),
  submission_id     uuid not null references public.ezine_submissions (id) on delete cascade,
  version           int not null default 1,
  kind              text not null default 'manuscript'
                    check (kind in ('manuscript', 'image', 'caption', 'layout_pdf', 'editor_revision', 'other')),
  storage_path      text not null unique,
  original_filename text,
  stored_filename   text not null,
  mime_type         text,
  size_bytes        bigint,
  caption           text,
  credit            text,
  uploaded_by       uuid references auth.users (id) on delete set null,
  uploaded_at       timestamptz not null default now()
);
create index if not exists ezine_submission_files_sub_idx on public.ezine_submission_files (submission_id, version);

create table if not exists public.ezine_editorial_notes (
  id            uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.ezine_submissions (id) on delete cascade,
  author_id     uuid references auth.users (id) on delete set null,
  author_name   text,
  body          text not null default '',
  visibility    text not null default 'internal' check (visibility in ('internal', 'contributor')),
  kind          text not null default 'note' check (kind in ('note', 'revision_request', 'stage_change', 'signoff')),
  from_stage    text,
  to_stage      text,
  resolved      boolean not null default false,
  created_at    timestamptz not null default now()
);
create index if not exists ezine_editorial_notes_sub_idx on public.ezine_editorial_notes (submission_id, created_at);

create table if not exists public.ezine_guidelines (
  key        text primary key,
  title      text not null,
  body_md    text not null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- helpers
create or replace function public.is_ezine_contributor()
returns boolean language sql stable security definer set search_path = public as $$
  select public.current_profile_role() = 'community';
$$;

-- Designated editors: active 'editor' rows in ezine_roles, and only while the account is a community member.
create or replace function public.is_ezine_editor()
returns boolean language sql stable security definer set search_path = public as $$
  select public.current_profile_role() = 'community' and exists (
    select 1 from public.ezine_roles r where r.user_id = auth.uid() and r.role = 'editor' and r.active
  );
$$;

create or replace function public.can_edit_ezine()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or public.is_ezine_editor();
$$;

-- Editors limited to certain guilds (guild_scope null/empty = all guilds). The owner sees everything.
create or replace function public.ezine_editor_sees_guild(p_guild text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.ezine_roles r
    where r.user_id = auth.uid() and r.role = 'editor' and r.active
      and public.current_profile_role() = 'community'
      and (r.guild_scope is null or cardinality(r.guild_scope) = 0 or p_guild = any (r.guild_scope))
  );
$$;

-- Drive naming convention: YYYY-MM-DD_RealName[PenName]_TitleOfPiece (letters/digits only per part).
create or replace function public.ezine_name_part(p text)
returns text language sql immutable as $$
  select coalesce(nullif(regexp_replace(initcap(coalesce(p, '')), '[^A-Za-z0-9]', '', 'g'), ''), '');
$$;

create or replace function public.ezine_drive_name(p_date timestamptz, p_name text, p_pen text, p_title text)
returns text language sql immutable as $$
  select to_char(p_date at time zone 'America/Detroit', 'YYYY-MM-DD')
      || '_' || coalesce(nullif(public.ezine_name_part(p_name), ''), 'Contributor')
      || case when public.ezine_name_part(p_pen) <> '' and public.ezine_name_part(p_pen) <> public.ezine_name_part(p_name)
              then public.ezine_name_part(p_pen) else '' end
      || '_' || left(coalesce(nullif(public.ezine_name_part(p_title), ''), 'Untitled'), 60);
$$;

create or replace function public.ezine_word_count(p text)
returns int language sql immutable as $$
  select case when coalesce(trim(p), '') = '' then 0
              else cardinality(regexp_split_to_array(trim(p), '\s+')) end;
$$;

-- ---------------------------------------------------------------- submission triggers
create or replace function public.ezine_submissions_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_editor boolean := public.can_edit_ezine();
  v_recent int;
begin
  if auth.uid() is null then
    raise exception 'Sign in to submit to the eZine' using errcode = 'insufficient_privilege';
  end if;
  if not v_editor then
    new.contributor_id := auth.uid();
    if new.stage not in ('draft', 'submitted') then new.stage := 'draft'; end if;
    -- workflow columns are editor-only
    new.assigned_editor_id := null; new.assigned_editor_name := null;
    new.edit1_by := null; new.edit1_at := null; new.edit2_by := null; new.edit2_at := null;
    new.final_edit_by := null; new.final_edit_at := null;
    new.revision_requested := false; new.ready_for_publish := null;
    new.held_reason := null; new.archive_reason := null;
    new.current_version := 1;
  end if;
  new.title := left(trim(coalesce(new.title, '')), 200);
  if new.title = '' then raise exception 'Please give your piece a title'; end if;
  new.author_name := left(nullif(trim(coalesce(new.author_name, '')), ''), 120);
  new.pen_name := left(nullif(trim(coalesce(new.pen_name, '')), ''), 120);
  if new.author_name is null then
    select left(coalesce(nullif(trim(r.display_name), ''), nullif(trim(p.display_name), ''), nullif(split_part(p.email, '@', 1), '')), 120)
      into new.author_name
      from public.profiles p left join public.ezine_roles r on r.user_id = p.user_id
     where p.user_id = new.contributor_id;
  end if;
  if new.pen_name is null then
    select left(nullif(trim(r.pen_name), ''), 120) into new.pen_name from public.ezine_roles r where r.user_id = new.contributor_id;
  end if;
  select coalesce(p.email, (select u.email from auth.users u where u.id = new.contributor_id))
    into new.contributor_email from public.profiles p where p.user_id = new.contributor_id;
  new.body_text := left(new.body_text, 200000);
  new.word_count := public.ezine_word_count(new.body_text);
  new.created_at := now();
  new.updated_at := now();
  if new.stage = 'submitted' then
    if not new.originality_confirmed then
      raise exception 'Please confirm the piece is your own original work' using errcode = 'check_violation';
    end if;
    new.submitted_at := now();
  else
    new.submitted_at := null;
  end if;
  new.drive_name := public.ezine_drive_name(coalesce(new.submitted_at, now()), new.author_name, new.pen_name, new.title);

  if not v_editor then
    select count(*) into v_recent from public.ezine_submissions
     where contributor_id = auth.uid() and created_at > now() - interval '1 hour';
    if v_recent >= 30 then raise exception 'You have created many pieces in the last hour. Please try again later.'; end if;
  end if;
  return new;
end $$;
drop trigger if exists ezine_submissions_before_insert on public.ezine_submissions;
create trigger ezine_submissions_before_insert before insert on public.ezine_submissions
  for each row execute function public.ezine_submissions_before_insert();

create or replace function public.ezine_submissions_before_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_editor boolean := public.can_edit_ezine();
begin
  new.id := old.id;
  new.contributor_id := old.contributor_id;
  new.contributor_email := old.contributor_email;
  new.created_at := old.created_at;
  new.updated_at := now();

  -- Contributor "upload revision" (public.ezine_mark_revision) may bump the version and clear the flag.
  if not v_editor and coalesce(current_setting('ezine.revision', true), '') = 'on'
     and new.stage = old.stage and old.stage in ('submitted', 'in_review') then
    new.current_version := old.current_version + 1;
    new.revision_requested := false;
    return new;
  end if;

  if not v_editor then
    -- Contributors edit content only while the piece is a draft, submitted, or in review.
    if old.stage not in ('draft', 'submitted', 'in_review') then
      raise exception 'This piece can no longer be edited by its contributor' using errcode = 'insufficient_privilege';
    end if;
    -- Contributors may only move a draft to submitted. Editors move every other stage.
    if new.stage is distinct from old.stage and not (old.stage = 'draft' and new.stage = 'submitted') then
      raise exception 'Only editors can move a piece between stages' using errcode = 'insufficient_privilege';
    end if;
    new.assigned_editor_id := old.assigned_editor_id;
    new.assigned_editor_name := old.assigned_editor_name;
    new.edit1_by := old.edit1_by; new.edit1_at := old.edit1_at;
    new.edit2_by := old.edit2_by; new.edit2_at := old.edit2_at;
    new.final_edit_by := old.final_edit_by; new.final_edit_at := old.final_edit_at;
    new.revision_requested := old.revision_requested;
    new.ready_for_publish := old.ready_for_publish;
    new.held_reason := old.held_reason;
    new.archive_reason := old.archive_reason;
    new.current_version := old.current_version;
  end if;

  new.title := left(trim(coalesce(new.title, '')), 200);
  if new.title = '' then raise exception 'Please give your piece a title'; end if;
  new.author_name := left(nullif(trim(coalesce(new.author_name, '')), ''), 120);
  new.pen_name := left(nullif(trim(coalesce(new.pen_name, '')), ''), 120);
  new.body_text := left(new.body_text, 200000);
  new.word_count := public.ezine_word_count(new.body_text);

  if new.stage <> 'draft' and not new.originality_confirmed then
    raise exception 'Please confirm the piece is your own original work' using errcode = 'check_violation';
  end if;
  if old.stage = 'draft' and new.stage <> 'draft' then
    new.submitted_at := coalesce(old.submitted_at, now());
  else
    new.submitted_at := old.submitted_at;
  end if;
  -- keep the Drive name stable once submitted; drafts follow title/name edits
  if old.stage = 'draft' then
    new.drive_name := public.ezine_drive_name(coalesce(new.submitted_at, now()), new.author_name, new.pen_name, new.title);
  else
    new.drive_name := coalesce(old.drive_name, public.ezine_drive_name(coalesce(old.submitted_at, now()), new.author_name, new.pen_name, new.title));
  end if;
  return new;
end $$;
drop trigger if exists ezine_submissions_before_update on public.ezine_submissions;
create trigger ezine_submissions_before_update before update on public.ezine_submissions
  for each row execute function public.ezine_submissions_before_update();

-- Stage moves are logged (replaces the manual Drive folder moves).
create or replace function public.ezine_submissions_log_stage()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  if new.stage is distinct from old.stage then
    select left(coalesce(nullif(trim(p.display_name), ''), nullif(split_part(p.email, '@', 1), '')), 80) into v_name
      from public.profiles p where p.user_id = auth.uid();
    insert into public.ezine_editorial_notes (submission_id, author_id, author_name, body, visibility, kind, from_stage, to_stage)
    values (new.id, auth.uid(), v_name, 'Stage: ' || old.stage || ' -> ' || new.stage, 'internal', 'stage_change', old.stage, new.stage);
  end if;
  return new;
end $$;
drop trigger if exists ezine_submissions_log_stage on public.ezine_submissions;
create trigger ezine_submissions_log_stage after update on public.ezine_submissions
  for each row execute function public.ezine_submissions_log_stage();

-- Files: path must be <contributor_id>/<submission_id>/<file>; stored name follows the Drive convention.
create or replace function public.ezine_files_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  s public.ezine_submissions%rowtype;
  v_ext text;
  v_n int;
begin
  select * into s from public.ezine_submissions where id = new.submission_id;
  if not found then raise exception 'Submission not found'; end if;
  if split_part(new.storage_path, '/', 1) <> s.contributor_id::text
     or split_part(new.storage_path, '/', 2) <> s.id::text
     or split_part(new.storage_path, '/', 3) = '' then
    raise exception 'File path must be <contributor>/<submission>/<file>' using errcode = 'check_violation';
  end if;
  new.uploaded_by := coalesce(auth.uid(), new.uploaded_by);
  new.uploaded_at := now();
  if not public.can_edit_ezine() then
    if s.contributor_id <> auth.uid() then raise exception 'Not your submission' using errcode = 'insufficient_privilege'; end if;
    if s.stage not in ('draft', 'submitted', 'in_review') then
      raise exception 'This piece can no longer take new files' using errcode = 'insufficient_privilege';
    end if;
    if new.kind in ('layout_pdf', 'editor_revision') then new.kind := 'other'; end if;
  end if;
  v_ext := lower(coalesce(substring(new.original_filename from '\.([A-Za-z0-9]{1,5})$'), substring(new.storage_path from '\.([A-Za-z0-9]{1,5})$'), ''));
  select count(*) into v_n from public.ezine_submission_files f where f.submission_id = s.id and f.kind = new.kind;
  new.stored_filename := coalesce(s.drive_name, 'piece')
    || case when new.kind = 'manuscript' then '' else '_' || new.kind end
    || case when v_n > 0 then '_' || (v_n + 1)::text else '' end
    || case when v_ext <> '' then '.' || v_ext else '' end;
  new.version := greatest(new.version, s.current_version);
  return new;
end $$;
drop trigger if exists ezine_files_before_insert on public.ezine_submission_files;
create trigger ezine_files_before_insert before insert on public.ezine_submission_files
  for each row execute function public.ezine_files_before_insert();

create or replace function public.ezine_notes_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and new.kind <> 'stage_change' then
    new.author_id := auth.uid();
    select left(coalesce(nullif(trim(p.display_name), ''), nullif(split_part(p.email, '@', 1), '')), 80) into new.author_name
      from public.profiles p where p.user_id = auth.uid();
  end if;
  new.body := left(trim(coalesce(new.body, '')), 8000);
  if new.body = '' then raise exception 'Please write a note'; end if;
  new.created_at := now();
  return new;
end $$;
drop trigger if exists ezine_notes_before_insert on public.ezine_editorial_notes;
create trigger ezine_notes_before_insert before insert on public.ezine_editorial_notes
  for each row execute function public.ezine_notes_before_insert();

-- A revision request flags the piece (banner for the contributor).
create or replace function public.ezine_notes_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'revision_request' then
    update public.ezine_submissions set revision_requested = true where id = new.submission_id;
  end if;
  return new;
end $$;
drop trigger if exists ezine_notes_after_insert on public.ezine_editorial_notes;
create trigger ezine_notes_after_insert after insert on public.ezine_editorial_notes
  for each row execute function public.ezine_notes_after_insert();

-- Contributor "upload revision": bumps the version and clears the revision-requested flag.
create or replace function public.ezine_mark_revision(p_submission uuid)
returns int language plpgsql security definer set search_path = public as $$
declare v int;
begin
  perform set_config('ezine.revision', 'on', true);
  update public.ezine_submissions
     set current_version = current_version + 1, revision_requested = false
   where id = p_submission and contributor_id = auth.uid() and stage in ('submitted', 'in_review')
   returning current_version into v;
  perform set_config('ezine.revision', 'off', true);
  if v is null then raise exception 'This piece cannot take a revision right now' using errcode = 'insufficient_privilege'; end if;
  return v;
end $$;

-- ---------------------------------------------------------------- RLS
alter table public.ezine_roles            enable row level security;
alter table public.ezine_issues           enable row level security;
alter table public.ezine_submissions      enable row level security;
alter table public.ezine_submission_files enable row level security;
alter table public.ezine_editorial_notes  enable row level security;
alter table public.ezine_guidelines       enable row level security;

revoke all on public.ezine_roles, public.ezine_issues, public.ezine_submissions,
              public.ezine_submission_files, public.ezine_editorial_notes, public.ezine_guidelines from anon, authenticated;
grant select, insert, update, delete on public.ezine_roles, public.ezine_issues, public.ezine_submissions,
      public.ezine_submission_files, public.ezine_editorial_notes, public.ezine_guidelines to authenticated;
grant select, insert, update, delete on public.ezine_roles, public.ezine_issues, public.ezine_submissions,
      public.ezine_submission_files, public.ezine_editorial_notes, public.ezine_guidelines to service_role;
grant execute on function public.is_ezine_contributor() to authenticated;
grant execute on function public.is_ezine_editor() to authenticated;
grant execute on function public.can_edit_ezine() to authenticated;
grant execute on function public.ezine_editor_sees_guild(text) to authenticated;
grant execute on function public.ezine_mark_revision(uuid) to authenticated;

-- roles: members read/maintain their own profile row (never their own role/active); owner manages all
drop policy if exists ezine_roles_self_read on public.ezine_roles;
create policy ezine_roles_self_read on public.ezine_roles for select to authenticated
  using (user_id = auth.uid() and public.is_ezine_contributor());
drop policy if exists ezine_roles_editor_read on public.ezine_roles;
create policy ezine_roles_editor_read on public.ezine_roles for select to authenticated
  using (public.can_edit_ezine());
drop policy if exists ezine_roles_self_insert on public.ezine_roles;
create policy ezine_roles_self_insert on public.ezine_roles for insert to authenticated
  with check (user_id = auth.uid() and role = 'contributor' and public.is_ezine_contributor());
drop policy if exists ezine_roles_admin_all on public.ezine_roles;
create policy ezine_roles_admin_all on public.ezine_roles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- self-service profile rows can never grant editor
create or replace function public.ezine_roles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() and auth.uid() is not null then
    if tg_op = 'INSERT' then new.role := 'contributor'; new.active := true; new.guild_scope := null;
    else
      new.role := old.role; new.active := old.active; new.guild_scope := old.guild_scope; new.user_id := old.user_id;
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists ezine_roles_guard on public.ezine_roles;
create trigger ezine_roles_guard before insert or update on public.ezine_roles
  for each row execute function public.ezine_roles_guard();
drop policy if exists ezine_roles_self_update on public.ezine_roles;
create policy ezine_roles_self_update on public.ezine_roles for update to authenticated
  using (user_id = auth.uid() and public.is_ezine_contributor())
  with check (user_id = auth.uid() and public.is_ezine_contributor());

-- issues + guidelines: readable by community contributors and editors; owner manages
drop policy if exists ezine_issues_read on public.ezine_issues;
create policy ezine_issues_read on public.ezine_issues for select to authenticated
  using (public.is_ezine_contributor() or public.can_edit_ezine());
drop policy if exists ezine_issues_admin_write on public.ezine_issues;
create policy ezine_issues_admin_write on public.ezine_issues for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists ezine_guidelines_read on public.ezine_guidelines;
create policy ezine_guidelines_read on public.ezine_guidelines for select to authenticated
  using (public.is_ezine_contributor() or public.can_edit_ezine());
drop policy if exists ezine_guidelines_admin_write on public.ezine_guidelines;
create policy ezine_guidelines_admin_write on public.ezine_guidelines for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- submissions
drop policy if exists ezine_submissions_own_select on public.ezine_submissions;
create policy ezine_submissions_own_select on public.ezine_submissions for select to authenticated
  using (contributor_id = auth.uid() and public.is_ezine_contributor());
drop policy if exists ezine_submissions_own_insert on public.ezine_submissions;
create policy ezine_submissions_own_insert on public.ezine_submissions for insert to authenticated
  with check (contributor_id = auth.uid() and public.is_ezine_contributor() and stage in ('draft', 'submitted'));
drop policy if exists ezine_submissions_own_update on public.ezine_submissions;
create policy ezine_submissions_own_update on public.ezine_submissions for update to authenticated
  using (contributor_id = auth.uid() and public.is_ezine_contributor() and stage in ('draft', 'submitted', 'in_review'))
  with check (contributor_id = auth.uid() and public.is_ezine_contributor());
drop policy if exists ezine_submissions_own_delete_draft on public.ezine_submissions;
create policy ezine_submissions_own_delete_draft on public.ezine_submissions for delete to authenticated
  using (contributor_id = auth.uid() and public.is_ezine_contributor() and stage = 'draft');
drop policy if exists ezine_submissions_editor_select on public.ezine_submissions;
create policy ezine_submissions_editor_select on public.ezine_submissions for select to authenticated
  using (public.ezine_editor_sees_guild(guild) and stage <> 'draft');
drop policy if exists ezine_submissions_editor_update on public.ezine_submissions;
create policy ezine_submissions_editor_update on public.ezine_submissions for update to authenticated
  using (public.ezine_editor_sees_guild(guild) and stage <> 'draft')
  with check (public.ezine_editor_sees_guild(guild));
drop policy if exists ezine_submissions_admin_all on public.ezine_submissions;
create policy ezine_submissions_admin_all on public.ezine_submissions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- files
drop policy if exists ezine_files_own_select on public.ezine_submission_files;
create policy ezine_files_own_select on public.ezine_submission_files for select to authenticated
  using (public.is_ezine_contributor() and exists (
    select 1 from public.ezine_submissions s where s.id = submission_id and s.contributor_id = auth.uid()));
drop policy if exists ezine_files_own_insert on public.ezine_submission_files;
create policy ezine_files_own_insert on public.ezine_submission_files for insert to authenticated
  with check (public.is_ezine_contributor() and exists (
    select 1 from public.ezine_submissions s where s.id = submission_id and s.contributor_id = auth.uid()
      and s.stage in ('draft', 'submitted', 'in_review')));
drop policy if exists ezine_files_own_delete_draft on public.ezine_submission_files;
create policy ezine_files_own_delete_draft on public.ezine_submission_files for delete to authenticated
  using (public.is_ezine_contributor() and exists (
    select 1 from public.ezine_submissions s where s.id = submission_id and s.contributor_id = auth.uid() and s.stage = 'draft'));
drop policy if exists ezine_files_editor_select on public.ezine_submission_files;
create policy ezine_files_editor_select on public.ezine_submission_files for select to authenticated
  using (exists (select 1 from public.ezine_submissions s where s.id = submission_id
                   and public.ezine_editor_sees_guild(s.guild) and (s.stage <> 'draft' or public.is_admin())));
drop policy if exists ezine_files_editor_insert on public.ezine_submission_files;
create policy ezine_files_editor_insert on public.ezine_submission_files for insert to authenticated
  with check (exists (select 1 from public.ezine_submissions s where s.id = submission_id
                   and public.ezine_editor_sees_guild(s.guild) and s.stage <> 'draft'));

-- notes
drop policy if exists ezine_notes_contributor_select on public.ezine_editorial_notes;
create policy ezine_notes_contributor_select on public.ezine_editorial_notes for select to authenticated
  using (visibility = 'contributor' and public.is_ezine_contributor() and exists (
    select 1 from public.ezine_submissions s where s.id = submission_id and s.contributor_id = auth.uid()));
drop policy if exists ezine_notes_editor_select on public.ezine_editorial_notes;
create policy ezine_notes_editor_select on public.ezine_editorial_notes for select to authenticated
  using (exists (select 1 from public.ezine_submissions s where s.id = submission_id
                   and public.ezine_editor_sees_guild(s.guild) and (s.stage <> 'draft' or public.is_admin())));
drop policy if exists ezine_notes_editor_insert on public.ezine_editorial_notes;
create policy ezine_notes_editor_insert on public.ezine_editorial_notes for insert to authenticated
  with check (kind <> 'stage_change' and exists (select 1 from public.ezine_submissions s where s.id = submission_id
                   and public.ezine_editor_sees_guild(s.guild) and s.stage <> 'draft'));

-- ---------------------------------------------------------------- private storage bucket
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ezine-submissions', 'ezine-submissions', false, 26214400, array[
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/rtf', 'text/rtf',
  'text/plain',
  'application/zip', 'application/x-zip-compressed',
  'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'
])
on conflict (id) do nothing;

-- Contributors upload into <own uid>/<own submission id>/... while the piece accepts files.
drop policy if exists ezine_storage_contributor_insert on storage.objects;
create policy ezine_storage_contributor_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'ezine-submissions'
    and public.is_ezine_contributor()
    and (storage.foldername(name))[1] = auth.uid()::text
    and (storage.foldername(name))[2] ~ '^[0-9a-f-]{36}$'
    and exists (select 1 from public.ezine_submissions s
                 where s.id::text = (storage.foldername(name))[2] and s.contributor_id = auth.uid()
                   and s.stage in ('draft', 'submitted', 'in_review'))
  );
drop policy if exists ezine_storage_contributor_select on storage.objects;
create policy ezine_storage_contributor_select on storage.objects for select to authenticated
  using (
    bucket_id = 'ezine-submissions'
    and public.is_ezine_contributor()
    and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists ezine_storage_contributor_delete_draft on storage.objects;
create policy ezine_storage_contributor_delete_draft on storage.objects for delete to authenticated
  using (
    bucket_id = 'ezine-submissions'
    and public.is_ezine_contributor()
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (select 1 from public.ezine_submissions s
                 where s.id::text = (storage.foldername(name))[2] and s.contributor_id = auth.uid() and s.stage = 'draft')
  );
-- Editors / owner read every file of pieces they can see (for signed download URLs and .zip export).
drop policy if exists ezine_storage_editor_select on storage.objects;
create policy ezine_storage_editor_select on storage.objects for select to authenticated
  using (
    bucket_id = 'ezine-submissions'
    and (storage.foldername(name))[2] ~ '^[0-9a-f-]{36}$'
    and exists (select 1 from public.ezine_submissions s
                 where s.id::text = (storage.foldername(name))[2]
                   and public.ezine_editor_sees_guild(s.guild) and (s.stage <> 'draft' or public.is_admin()))
  );
drop policy if exists ezine_storage_editor_insert on storage.objects;
create policy ezine_storage_editor_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'ezine-submissions'
    and (storage.foldername(name))[2] ~ '^[0-9a-f-]{36}$'
    and exists (select 1 from public.ezine_submissions s
                 where s.id::text = (storage.foldername(name))[2] and s.contributor_id::text = (storage.foldername(name))[1]
                   and public.ezine_editor_sees_guild(s.guild) and s.stage <> 'draft')
  );
