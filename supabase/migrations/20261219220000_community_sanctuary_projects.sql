-- Stage 4B (M12): Sanctuary Projects & Research Storage, Interactive Working Table & Craft a Working.
-- Strictly community-side. Owner-only RLS on projects, working tables, and project items (community & admin own rows only;
-- NO admin cross-read; couples, vendor_guest, and anon refused). Explicit opt-in sharing via sanctuary_project_shares.

-- 12.1 Ensure storage_style on sanctuary_settings supports all 4 styles
alter table public.sanctuary_settings
  add column if not exists storage_style text not null default 'cluttered_desk';
alter table public.sanctuary_settings drop constraint if exists sanctuary_settings_storage_style_check;
alter table public.sanctuary_settings add constraint sanctuary_settings_storage_style_check
  check (storage_style in ('cluttered_desk','filing_cabinet','apothecary_cubbies','folio_chest'));

-- 12.2 Projects & Research Folders (max 1 folder nesting level enforced by trigger)
create table if not exists public.sanctuary_projects (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade default auth.uid(),
  parent_id      uuid references public.sanctuary_projects(id) on delete set null,
  kind           text not null default 'project'
                   check (kind in ('folder','project','research','wip')),
  title          text not null default 'Untitled Project'
                   check (length(title) between 1 and 120),
  status         text not null default 'idea'
                   check (status in ('idea','in_progress','ready','completed')),
  guild_id       text check (guild_id is null or guild_id ~ '^guild--[a-z0-9-]{1,60}$'),
  notes          text not null default '' check (length(notes) <= 100000),
  checklist      jsonb not null default '[]'::jsonb,
  bos_entry_id   uuid references public.journal_entries(id) on delete set null,
  archived       boolean not null default false,
  sort_order     integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists sanctuary_projects_user_idx
  on public.sanctuary_projects (user_id, archived, updated_at desc);
create index if not exists sanctuary_projects_parent_idx
  on public.sanctuary_projects (parent_id) where parent_id is not null;

-- 12.3 Interactive Working Tables & Craft a Working
create table if not exists public.sanctuary_working_tables (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 uuid not null references auth.users(id) on delete cascade default auth.uid(),
  project_id              uuid references public.sanctuary_projects(id) on delete set null,
  title                   text not null default 'Untitled Working Table'
                            check (length(title) between 1 and 120),
  intention_key           text check (intention_key is null or intention_key ~ '^[a-z0-9-]{1,60}$'),
  custom_intention        text check (custom_intention is null or length(custom_intention) between 1 and 200),
  working_format          text not null default 'freeform'
                            check (working_format in (
                              'candle_working','spell_jar_charm','herbal_tea_bath',
                              'altar_ritual','sigil_affirmation','divination_spread','freeform'
                            )),
  status                  text not null default 'draft'
                            check (status in ('draft','saved','completed','archived')),
  layout                  jsonb not null default '{"v":1,"zones_hidden":[],"items":[]}'::jsonb,
  notes                   text not null default '' check (length(notes) <= 100000),
  steps                   jsonb not null default '[]'::jsonb,
  spoken_words            text check (spoken_words is null or length(spoken_words) <= 20000),
  spoken_words_upload_id  uuid,
  timing_note             text check (timing_note is null or length(timing_note) <= 500),
  planned_for             timestamptz,
  calendar_event_id       uuid,
  is_template             boolean not null default false,
  template_source_id      uuid references public.sanctuary_working_tables(id) on delete set null,
  performed_at            timestamptz,
  reflection_notes        text check (reflection_notes is null or length(reflection_notes) <= 20000),
  archived_entry_id       uuid references public.journal_entries(id) on delete set null,
  archived_at             timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  constraint sanctuary_working_tables_template_not_completed
    check (not (is_template and status = 'completed'))
);
create index if not exists sanctuary_working_tables_user_idx
  on public.sanctuary_working_tables (user_id, status, updated_at desc);
create index if not exists sanctuary_working_tables_templates_idx
  on public.sanctuary_working_tables (user_id) where is_template;
create index if not exists sanctuary_working_tables_project_idx
  on public.sanctuary_working_tables (project_id) where project_id is not null;

-- 12.4 Items attached to a Sanctuary Project
create table if not exists public.sanctuary_project_items (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users(id) on delete cascade default auth.uid(),
  project_id        uuid not null references public.sanctuary_projects(id) on delete cascade,
  item_kind         text not null
                      check (item_kind in ('working_table','codex','dossier','upload','bos_entry','note','link')),
  working_table_id  uuid references public.sanctuary_working_tables(id) on delete cascade,
  keeper_id         text check (keeper_id is null or keeper_id ~ '^[a-z0-9-]+--[a-z0-9-]{1,140}$'),
  dossier_id        text,
  upload_id         uuid,
  bos_entry_id      uuid references public.journal_entries(id) on delete cascade,
  label             text check (label is null or length(label) <= 200),
  url               text check (url is null or (length(url) <= 2000 and url ~ '^https://')),
  body              text check (body is null or length(body) <= 20000),
  sort_order        integer not null default 0,
  created_at        timestamptz not null default now(),
  constraint sanctuary_project_items_payload_check check (
    (item_kind = 'working_table' and working_table_id is not null) or
    (item_kind = 'codex'         and keeper_id is not null) or
    (item_kind = 'dossier'       and dossier_id is not null) or
    (item_kind = 'upload'        and upload_id is not null) or
    (item_kind = 'bos_entry'     and bos_entry_id is not null) or
    (item_kind = 'note'          and body is not null) or
    (item_kind = 'link'          and url is not null)
  )
);
create index if not exists sanctuary_project_items_project_idx
  on public.sanctuary_project_items (project_id, sort_order);
create index if not exists sanctuary_project_items_user_idx
  on public.sanctuary_project_items (user_id);
create unique index if not exists sanctuary_project_items_codex_uniq
  on public.sanctuary_project_items (project_id, keeper_id) where item_kind = 'codex';

-- 12.5 Explicit opt-in project shares (private by default, revocable anytime)
create table if not exists public.sanctuary_project_shares (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users(id) on delete cascade default auth.uid(),
  project_id          uuid references public.sanctuary_projects(id) on delete set null,
  tier                text not null
                        check (tier in ('guild_submission','community_showcase','ezine_pitch')),
  guild_id            text check (guild_id is null or guild_id ~ '^guild--[a-z0-9-]{1,60}$'),
  snapshot            jsonb not null,
  contribution_id     uuid,
  ezine_submission_id uuid,
  created_at          timestamptz not null default now(),
  revoked_at          timestamptz,
  constraint sanctuary_project_shares_guild_req
    check (tier <> 'guild_submission' or guild_id is not null)
);
create index if not exists sanctuary_project_shares_user_idx
  on public.sanctuary_project_shares (user_id, created_at desc);
create index if not exists sanctuary_project_shares_project_idx
  on public.sanctuary_project_shares (project_id) where project_id is not null;
create index if not exists sanctuary_project_shares_active_idx
  on public.sanctuary_project_shares (tier, guild_id) where revoked_at is null;

-- 12.6 Guarded optional foreign keys for existing / future tables
do $$ begin
  if pg_catalog.to_regclass('public.member_uploads') is not null then
    alter table public.sanctuary_project_items drop constraint if exists sanctuary_project_items_upload_fk;
    alter table public.sanctuary_project_items add constraint sanctuary_project_items_upload_fk
      foreign key (upload_id) references public.member_uploads(id) on delete cascade;
    alter table public.sanctuary_working_tables drop constraint if exists sanctuary_working_tables_voice_fk;
    alter table public.sanctuary_working_tables add constraint sanctuary_working_tables_voice_fk
      foreign key (spoken_words_upload_id) references public.member_uploads(id) on delete set null;
  end if;
  if pg_catalog.to_regclass('public.guild_contributions') is not null then
    alter table public.sanctuary_project_shares drop constraint if exists sanctuary_project_shares_contrib_fk;
    alter table public.sanctuary_project_shares add constraint sanctuary_project_shares_contrib_fk
      foreign key (contribution_id) references public.guild_contributions(id) on delete set null;
  end if;
  if pg_catalog.to_regclass('public.ezine_submissions') is not null then
    alter table public.sanctuary_project_shares drop constraint if exists sanctuary_project_shares_ezine_fk;
    alter table public.sanctuary_project_shares add constraint sanctuary_project_shares_ezine_fk
      foreign key (ezine_submission_id) references public.ezine_submissions(id) on delete set null;
  end if;
  if pg_catalog.to_regclass('public.community_dossiers') is not null then
    alter table public.sanctuary_project_items drop constraint if exists sanctuary_project_items_dossier_fk;
    alter table public.sanctuary_project_items add constraint sanctuary_project_items_dossier_fk
      foreign key (dossier_id) references public.community_dossiers(id) on delete cascade;
  end if;
  if pg_catalog.to_regclass('public.community_personal_events') is not null then
    alter table public.sanctuary_working_tables drop constraint if exists sanctuary_working_tables_calendar_fk;
    alter table public.sanctuary_working_tables add constraint sanctuary_working_tables_calendar_fk
      foreign key (calendar_event_id) references public.community_personal_events(id) on delete set null;
  end if;
end $$;

-- 12.7 Ownership & timestamp guard triggers (pinned search_path = '')
create or replace function public.sanctuary_projects_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.parent_id is not null then
    if new.parent_id = new.id then
      raise exception 'Project cannot be its own parent';
    end if;
    if not exists (
      select 1 from public.sanctuary_projects p
      where p.id = new.parent_id
        and p.user_id = new.user_id
        and p.kind = 'folder'
        and p.parent_id is null
    ) then
      raise exception 'Parent folder must be your own top-level folder';
    end if;
  end if;
  if new.bos_entry_id is not null and not exists (
    select 1 from public.journal_entries j
    where j.id = new.bos_entry_id and j.user_id = new.user_id
  ) then
    raise exception 'Book of Shadows entry must belong to you';
  end if;
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create or replace function public.sanctuary_working_tables_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_ok boolean;
begin
  if new.project_id is not null and not exists (
    select 1 from public.sanctuary_projects p
    where p.id = new.project_id and p.user_id = new.user_id
  ) then
    raise exception 'Project must belong to you';
  end if;
  if new.template_source_id is not null and not exists (
    select 1 from public.sanctuary_working_tables t
    where t.id = new.template_source_id and t.user_id = new.user_id
  ) then
    raise exception 'Template must belong to you';
  end if;
  if new.archived_entry_id is not null and not exists (
    select 1 from public.journal_entries j
    where j.id = new.archived_entry_id and j.user_id = new.user_id
  ) then
    raise exception 'Book of Shadows entry must belong to you';
  end if;
  if new.spoken_words_upload_id is not null and pg_catalog.to_regclass('public.member_uploads') is not null then
    execute 'select exists(select 1 from public.member_uploads u where u.id = $1 and u.user_id = $2)'
      into v_ok using new.spoken_words_upload_id, new.user_id;
    if not coalesce(v_ok, false) then
      raise exception 'Voice memo must belong to you';
    end if;
  end if;
  if new.calendar_event_id is not null and pg_catalog.to_regclass('public.community_personal_events') is not null then
    execute 'select exists(select 1 from public.community_personal_events e where e.id = $1 and e.user_id = $2)'
      into v_ok using new.calendar_event_id, new.user_id;
    if not coalesce(v_ok, false) then
      raise exception 'Calendar event must belong to you';
    end if;
  end if;
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create or replace function public.sanctuary_project_items_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_ok boolean;
begin
  if not exists (
    select 1 from public.sanctuary_projects p
    where p.id = new.project_id and p.user_id = new.user_id
  ) then
    raise exception 'Project must belong to you';
  end if;
  if new.working_table_id is not null and not exists (
    select 1 from public.sanctuary_working_tables t
    where t.id = new.working_table_id and t.user_id = new.user_id
  ) then
    raise exception 'Working table must belong to you';
  end if;
  if new.bos_entry_id is not null and not exists (
    select 1 from public.journal_entries j
    where j.id = new.bos_entry_id and j.user_id = new.user_id
  ) then
    raise exception 'Book of Shadows entry must belong to you';
  end if;
  if new.upload_id is not null and pg_catalog.to_regclass('public.member_uploads') is not null then
    execute 'select exists(select 1 from public.member_uploads u where u.id = $1 and u.user_id = $2)'
      into v_ok using new.upload_id, new.user_id;
    if not coalesce(v_ok, false) then
      raise exception 'Upload must belong to you';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists sanctuary_projects_guard on public.sanctuary_projects;
create trigger sanctuary_projects_guard
  before insert or update on public.sanctuary_projects
  for each row execute function public.sanctuary_projects_guard();

drop trigger if exists sanctuary_working_tables_guard on public.sanctuary_working_tables;
create trigger sanctuary_working_tables_guard
  before insert or update on public.sanctuary_working_tables
  for each row execute function public.sanctuary_working_tables_guard();

drop trigger if exists sanctuary_project_items_guard on public.sanctuary_project_items;
create trigger sanctuary_project_items_guard
  before insert or update on public.sanctuary_project_items
  for each row execute function public.sanctuary_project_items_guard();

-- 12.8 RLS — strict owner-only on projects, tables & items (no admin cross-read); explicit opt-in shares
alter table public.sanctuary_projects        enable row level security;
alter table public.sanctuary_working_tables  enable row level security;
alter table public.sanctuary_project_items   enable row level security;
alter table public.sanctuary_project_shares  enable row level security;

revoke all on public.sanctuary_projects,
              public.sanctuary_working_tables,
              public.sanctuary_project_items,
              public.sanctuary_project_shares from anon;

grant select, insert, update, delete on public.sanctuary_projects,
              public.sanctuary_working_tables,
              public.sanctuary_project_items,
              public.sanctuary_project_shares to authenticated;

drop policy if exists sanctuary_projects_own on public.sanctuary_projects;
create policy sanctuary_projects_own on public.sanctuary_projects for all to authenticated
  using (
    user_id = (select auth.uid())
    and public.current_profile_role() in ('community', 'admin')
  )
  with check (
    user_id = (select auth.uid())
    and public.current_profile_role() in ('community', 'admin')
  );

drop policy if exists sanctuary_working_tables_own on public.sanctuary_working_tables;
create policy sanctuary_working_tables_own on public.sanctuary_working_tables for all to authenticated
  using (
    user_id = (select auth.uid())
    and public.current_profile_role() in ('community', 'admin')
  )
  with check (
    user_id = (select auth.uid())
    and public.current_profile_role() in ('community', 'admin')
  );

drop policy if exists sanctuary_project_items_own on public.sanctuary_project_items;
create policy sanctuary_project_items_own on public.sanctuary_project_items for all to authenticated
  using (
    user_id = (select auth.uid())
    and public.current_profile_role() in ('community', 'admin')
  )
  with check (
    user_id = (select auth.uid())
    and public.current_profile_role() in ('community', 'admin')
  );

drop policy if exists sanctuary_project_shares_own on public.sanctuary_project_shares;
create policy sanctuary_project_shares_own on public.sanctuary_project_shares for all to authenticated
  using (
    user_id = (select auth.uid())
    and public.current_profile_role() in ('community', 'admin')
  )
  with check (
    user_id = (select auth.uid())
    and public.current_profile_role() in ('community', 'admin')
  );

drop policy if exists sanctuary_project_shares_showcase on public.sanctuary_project_shares;
create policy sanctuary_project_shares_showcase on public.sanctuary_project_shares for select to authenticated
  using (
    tier = 'community_showcase'
    and revoked_at is null
    and public.current_profile_role() in ('community', 'admin')
  );

do $$ begin
  if pg_catalog.to_regprocedure('public.can_review_guild_work(text)') is not null then
    drop policy if exists sanctuary_project_shares_guild_review on public.sanctuary_project_shares;
    create policy sanctuary_project_shares_guild_review on public.sanctuary_project_shares for select to authenticated
      using (
        tier = 'guild_submission'
        and revoked_at is null
        and public.can_review_guild_work(guild_id)
      );
  end if;
  if pg_catalog.to_regprocedure('public.can_edit_ezine()') is not null then
    drop policy if exists sanctuary_project_shares_ezine_editor on public.sanctuary_project_shares;
    create policy sanctuary_project_shares_ezine_editor on public.sanctuary_project_shares for select to authenticated
      using (
        tier = 'ezine_pitch'
        and revoked_at is null
        and public.can_edit_ezine()
      );
  elsif pg_catalog.to_regprocedure('public.is_ezine_editor()') is not null then
    drop policy if exists sanctuary_project_shares_ezine_editor on public.sanctuary_project_shares;
    create policy sanctuary_project_shares_ezine_editor on public.sanctuary_project_shares for select to authenticated
      using (
        tier = 'ezine_pitch'
        and revoked_at is null
        and public.is_ezine_editor()
      );
  end if;
end $$;
