-- Minor safety rules & Teen Seekers (ages 14-17) separate youth group.
-- 1) Birth date & guardian confirmation on profiles (immutable to self-edit)
-- 2) Teen-adult DM blocking at DB/RLS level (confirmed guardian exception; stewards/admins only in Teen Seekers space)
-- 3) Private Teen Seekers group space (teens, confirmed guardians, stewards, admins; steward/admin delete + reporting)
-- 4) Teen Seekers guild membership restricted to confirmed teens ages 14-17

-- 1. Profile columns for age & guardian confirmation
alter table public.profiles
  add column if not exists birth_date date,
  add column if not exists is_minor boolean not null default false,
  add column if not exists guardian_email text,
  add column if not exists guardian_user_id uuid references auth.users(id) on delete set null,
  add column if not exists guardian_status text not null default 'not_required',
  add column if not exists guardian_confirmed_at timestamptz,
  add column if not exists guardian_confirmed_by uuid references auth.users(id) on delete set null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_guardian_status_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_guardian_status_check
      check (guardian_status in ('not_required', 'pending', 'confirmed'));
  end if;
end $$;

create index if not exists idx_profiles_guardian_user_id
  on public.profiles (guardian_user_id)
  where guardian_user_id is not null;

create index if not exists idx_profiles_guardian_email_lower
  on public.profiles (lower(guardian_email))
  where guardian_email is not null;

create index if not exists idx_profiles_minor_pending
  on public.profiles (guardian_status)
  where is_minor = true;

-- 2. Guardian confirmation tokens table (never exposed directly to regular members)
create table if not exists public.minor_guardian_confirmations (
  id uuid primary key default gen_random_uuid(),
  minor_user_id uuid not null unique references auth.users(id) on delete cascade,
  guardian_email text not null,
  token text not null unique default encode(gen_random_bytes(24), 'hex'),
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  confirmed_by_user_id uuid references auth.users(id) on delete set null
);

alter table public.minor_guardian_confirmations enable row level security;

drop policy if exists minor_guardian_confirmations_staff_read on public.minor_guardian_confirmations;
create policy minor_guardian_confirmations_staff_read
  on public.minor_guardian_confirmations
  for select
  to authenticated
  using (public.is_admin() or public.is_steward());

-- 3. Defense-in-depth trigger preventing non-staff/non-service edits to minor/age fields
create or replace function public.protect_minor_profile_fields()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user = 'authenticated' and not public.is_admin() then
    if new.birth_date is distinct from old.birth_date
      or new.is_minor is distinct from old.is_minor
      or new.guardian_email is distinct from old.guardian_email
      or new.guardian_user_id is distinct from old.guardian_user_id
      or new.guardian_status is distinct from old.guardian_status
      or new.guardian_confirmed_at is distinct from old.guardian_confirmed_at
      or new.guardian_confirmed_by is distinct from old.guardian_confirmed_by
    then
      raise exception 'Age and guardian settings cannot be changed by the account holder.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_minor_profile_fields on public.profiles;
create trigger trg_protect_minor_profile_fields
  before update on public.profiles
  for each row
  execute function public.protect_minor_profile_fields();

-- 4. Helper functions for minor safety & access control
create or replace function public.is_user_minor(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select (p.is_minor = true)
        or (p.birth_date is not null and age(current_date, p.birth_date) < interval '18 years')
    from public.profiles p
    where p.user_id = p_user_id
  ), false);
$$;

create or replace function public.is_user_active_member(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.user_id = p_user_id
      and p.role in ('community'::public.profile_role, 'admin'::public.profile_role, 'steward'::public.profile_role)
      and not (
        ((p.is_minor = true) or (p.birth_date is not null and age(current_date, p.birth_date) < interval '18 years'))
        and p.guardian_status <> 'confirmed'
      )
  );
$$;

create or replace function public.is_confirmed_teen(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.user_id = p_user_id
      and p.is_minor = true
      and p.guardian_status = 'confirmed'
      and (
        p.birth_date is null
        or (
          age(current_date, p.birth_date) >= interval '14 years'
          and age(current_date, p.birth_date) < interval '18 years'
        )
      )
  );
$$;

create or replace function public.is_confirmed_guardian_of(p_guardian_id uuid, p_minor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.user_id = p_minor_id
      and p.is_minor = true
      and p.guardian_status = 'confirmed'
      and p.guardian_user_id = p_guardian_id
  );
$$;

create or replace function public.can_dm_pair(p_u1 uuid, p_u2 uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_m1 boolean;
  v_m2 boolean;
begin
  if p_u1 is null or p_u2 is null or p_u1 = p_u2 then
    return false;
  end if;
  if not public.is_user_active_member(p_u1) or not public.is_user_active_member(p_u2) then
    return false;
  end if;
  v_m1 := public.is_user_minor(p_u1);
  v_m2 := public.is_user_minor(p_u2);
  -- Adult-to-adult or teen-to-teen
  if v_m1 = v_m2 then
    return true;
  end if;
  -- Minor-to-adult: allowed ONLY if the adult is this minor's confirmed guardian
  if v_m1 and not v_m2 then
    return public.is_confirmed_guardian_of(p_u2, p_u1);
  end if;
  return public.is_confirmed_guardian_of(p_u1, p_u2);
end;
$$;

create or replace function public.can_access_teen_seekers(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_user_id is not null and (
    exists (select 1 from public.admins a where a.user_id = p_user_id)
    or exists (select 1 from public.profiles p where p.user_id = p_user_id and p.role = 'steward'::public.profile_role)
    or public.is_confirmed_teen(p_user_id)
    or exists (
      select 1
      from public.profiles p
      where p.guardian_user_id = p_user_id
        and p.is_minor = true
        and p.guardian_status = 'confirmed'
    )
  );
$$;

-- Unconfirmed minors have NO community or chat access at the RLS level
create or replace function public.is_community_participant()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_user_active_member((select auth.uid()));
$$;

create or replace function public.is_chat_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or public.is_user_active_member((select auth.uid()));
$$;

-- 5. Update handle_new_user trigger to validate birth_date, block under-14, record guardian_email,
--    and auto-link adult guardians who sign up with a confirmed guardian email.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_raw_craft text;
  v_craft text := null;
  v_birth_raw text;
  v_birth_date date := null;
  v_age_years int := null;
  v_is_minor boolean := false;
  v_guardian_email text := null;
  v_guardian_status text := 'not_required';
begin
  v_raw_craft := nullif(trim(coalesce(new.raw_user_meta_data ->> 'craft_name', '')), '');
  if v_raw_craft is not null and v_raw_craft ~ '^[a-zA-Z0-9._-]{3,30}$' then
    if not exists (
      select 1 from public.profiles p where lower(p.craft_name) = lower(v_raw_craft)
    ) then
      v_craft := v_raw_craft;
    end if;
  end if;

  v_birth_raw := nullif(trim(coalesce(new.raw_user_meta_data ->> 'birth_date', '')), '');
  if v_birth_raw is not null then
    if v_birth_raw !~ '^d{4}-d{2}-d{2}$' then
      raise exception 'Please enter a valid birth date.';
    end if;
    v_birth_date := v_birth_raw::date;
    if v_birth_date > current_date or v_birth_date < date '1900-01-01' then
      raise exception 'Please enter a valid birth date.';
    end if;
    v_age_years := extract(year from age(current_date, v_birth_date))::int;
    if v_age_years < 14 then
      raise exception 'Members under 14 cannot create an account on their own. Please have a parent or guardian create an adult account.';
    elsif v_age_years < 18 then
      v_guardian_email := nullif(lower(trim(coalesce(new.raw_user_meta_data ->> 'guardian_email', ''))), '');
      if v_guardian_email is null or v_guardian_email !~ '^[^s@]+@[^s@]+.[^s@]+$' then
        raise exception 'A parent or guardian email is required for ages 14 to 17.';
      end if;
      if new.email is not null and lower(trim(new.email)) = v_guardian_email then
        raise exception 'Please use your parent or guardian''s own email address, not your own.';
      end if;
      v_is_minor := true;
      v_guardian_status := 'pending';
    end if;
  end if;

  insert into public.profiles (
    user_id, role, email, display_name, craft_name,
    birth_date, is_minor, guardian_email, guardian_status
  )
  values (
    new.id,
    'community',
    new.email,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), ''),
    v_craft,
    v_birth_date,
    v_is_minor,
    v_guardian_email,
    v_guardian_status
  )
  on conflict (user_id) do nothing;

  if v_is_minor and v_guardian_email is not null then
    insert into public.minor_guardian_confirmations (minor_user_id, guardian_email)
    values (new.id, v_guardian_email)
    on conflict (minor_user_id) do nothing;
  end if;

  -- If an adult signs up whose email matches an already-confirmed minor's guardian_email, link them automatically.
  if not v_is_minor and new.email is not null then
    update public.profiles
       set guardian_user_id = new.id,
           updated_at = now()
     where is_minor = true
       and guardian_status = 'confirmed'
       and guardian_user_id is null
       and lower(guardian_email) = lower(trim(new.email));
  end if;

  return new;
end;
$$;

-- 6. Enforce teen-adult DM block in get_or_create_dm_thread, thread insert trigger, and dm_messages_insert RLS
create or replace function public.get_or_create_dm_thread(p_other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_a uuid;
  v_b uuid;
  v_id uuid;
begin
  if v_me is null or not public.is_community_participant() then
    raise exception 'Not authorized';
  end if;
  if p_other_user_id is null or p_other_user_id = v_me then
    raise exception 'Choose another member to message.';
  end if;
  if not public.can_dm_pair(v_me, p_other_user_id) then
    raise exception 'Direct messages between teens and adults are not allowed. A confirmed parent or guardian may message their teen.';
  end if;
  if public.is_dm_blocked(v_me, p_other_user_id) then
    raise exception 'Direct messages are blocked between these accounts.';
  end if;

  v_a := least(v_me, p_other_user_id);
  v_b := greatest(v_me, p_other_user_id);

  select t.id into v_id
  from public.community_dm_threads t
  where t.user_a = v_a and t.user_b = v_b;

  if v_id is not null then
    return v_id;
  end if;

  if not public.member_allows_dms(p_other_user_id) then
    raise exception 'This member has direct messages turned off.';
  end if;

  if not public.member_allows_dms(v_me) then
    raise exception 'Turn on direct messages in your Profile settings before starting a new message.';
  end if;

  insert into public.community_dm_threads (user_a, user_b)
  values (v_a, v_b)
  on conflict (user_a, user_b) do update set updated_at = now()
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.enforce_dm_thread_minor_safety()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.can_dm_pair(new.user_a, new.user_b) then
    raise exception 'Direct messages between teens and adults are not allowed.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_dm_thread_minor_safety on public.community_dm_threads;
create trigger trg_enforce_dm_thread_minor_safety
  before insert on public.community_dm_threads
  for each row
  execute function public.enforce_dm_thread_minor_safety();

drop policy if exists dm_messages_insert on public.community_dm_messages;
create policy dm_messages_insert
  on public.community_dm_messages
  for insert
  to authenticated
  with check (
    sender_id = (select auth.uid())
    and (select public.is_community_participant())
    and not (select public.is_current_user_muted())
    and exists (
      select 1
      from public.community_dm_threads t
      where t.id = community_dm_messages.thread_id
        and (t.user_a = (select auth.uid()) or t.user_b = (select auth.uid()))
        and public.can_dm_pair(t.user_a, t.user_b)
        and not public.is_dm_blocked(t.user_a, t.user_b)
        and public.member_allows_dms(
          case
            when t.user_a = (select auth.uid()) then t.user_b
            else t.user_a
          end
        )
    )
  );

-- 7. Private Teen Seekers group space
create table if not exists public.teen_seekers_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null check (char_length(trim(author_name)) between 1 and 80),
  author_role_badge text not null default 'teen' check (author_role_badge in ('teen', 'guardian', 'steward', 'admin')),
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists idx_teen_seekers_posts_created_at
  on public.teen_seekers_posts (created_at desc);

create index if not exists idx_teen_seekers_posts_user_id
  on public.teen_seekers_posts (user_id);

alter table public.teen_seekers_posts enable row level security;

drop policy if exists teen_seekers_posts_select on public.teen_seekers_posts;
create policy teen_seekers_posts_select
  on public.teen_seekers_posts
  for select
  to authenticated
  using (public.can_access_teen_seekers((select auth.uid())));

drop policy if exists teen_seekers_posts_insert on public.teen_seekers_posts;
create policy teen_seekers_posts_insert
  on public.teen_seekers_posts
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and public.can_access_teen_seekers((select auth.uid()))
    and not (select public.is_current_user_muted())
  );

drop policy if exists teen_seekers_posts_delete on public.teen_seekers_posts;
create policy teen_seekers_posts_delete
  on public.teen_seekers_posts
  for delete
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_admin()
    or public.is_steward()
  );

-- Allow reporting Teen Seekers posts in community_moderation_flags
alter table public.community_moderation_flags
  drop constraint if exists community_moderation_flags_target_type_check;

alter table public.community_moderation_flags
  add constraint community_moderation_flags_target_type_check
  check (target_type = any (array['hearth_post'::text, 'comment'::text, 'dm_message'::text, 'member'::text, 'teen_seekers_post'::text]));

drop policy if exists moderation_flags_steward_teen_select on public.community_moderation_flags;
create policy moderation_flags_steward_teen_select
  on public.community_moderation_flags
  for select
  to authenticated
  using (public.is_steward() and target_type = 'teen_seekers_post');

drop policy if exists moderation_flags_steward_teen_update on public.community_moderation_flags;
create policy moderation_flags_steward_teen_update
  on public.community_moderation_flags
  for update
  to authenticated
  using (public.is_steward() and target_type = 'teen_seekers_post')
  with check (public.is_steward() and target_type = 'teen_seekers_post');

-- 8. Restrict joining 'guilds-teen-seekers' in guild_memberships to confirmed teens (14-17) only
drop policy if exists guild_own_join on public.guild_memberships;
create policy guild_own_join
  on public.guild_memberships
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and public.is_community_participant()
    and (
      guild_id <> 'guilds-teen-seekers'
      or public.is_confirmed_teen((select auth.uid()))
    )
  );

-- 9. Staff RPC for stewards/admins to confirm a teen's guardian from the Office
create or replace function public.staff_confirm_minor_guardian(p_minor_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guardian_email text;
  v_guardian_uid uuid := null;
begin
  if auth.uid() is null or not (public.is_admin() or public.is_steward()) then
    raise exception 'Office staff access required';
  end if;

  select p.guardian_email into v_guardian_email
  from public.profiles p
  where p.user_id = p_minor_user_id and p.is_minor = true;

  if not found then
    return false;
  end if;

  if v_guardian_email is not null then
    select p.user_id into v_guardian_uid
    from public.profiles p
    where lower(p.email) = lower(v_guardian_email)
      and p.is_minor = false
    limit 1;
  end if;

  update public.profiles
     set guardian_status = 'confirmed',
         guardian_confirmed_at = now(),
         guardian_confirmed_by = auth.uid(),
         guardian_user_id = coalesce(guardian_user_id, v_guardian_uid),
         updated_at = now()
   where user_id = p_minor_user_id
     and is_minor = true;

  update public.minor_guardian_confirmations
     set confirmed_at = coalesce(confirmed_at, now()),
         confirmed_by_user_id = coalesce(confirmed_by_user_id, v_guardian_uid, auth.uid())
   where minor_user_id = p_minor_user_id;

  return true;
end;
$$;

revoke all on function public.staff_confirm_minor_guardian(uuid) from public;
grant execute on function public.staff_confirm_minor_guardian(uuid) to authenticated;

-- Tighten EXECUTE grants on internal helpers where appropriate
revoke all on function public.protect_minor_profile_fields() from public;
revoke all on function public.enforce_dm_thread_minor_safety() from public;

-- 10. Update Witchling Guild lesson copy now that Teen Seekers is open
update public.guild_lessons
   set body_md = replace(
     body_md,
     'Teens ages 14–17 will get their own group.',
     'Teens ages 14–17 have their own moderated youth group: Teen Seekers.'
   )
 where id = 'ce255e16-84cf-4bd3-bdc0-156af6768117'
   and track_id = '770092cc-aa2f-4893-a72a-378e7285c2cc';
