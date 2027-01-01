-- Beyond the Veil: an admin can save the owner's email before the maker has an account.
alter table public.btv_makers
  add column owner_email text,
  add column owner_email_set_by uuid references auth.users(id) on delete set null,
  add column owner_email_set_at timestamptz;

alter table public.btv_makers
  add constraint btv_makers_owner_email_normalized
  check (owner_email is null or (owner_email = lower(btrim(owner_email)) and owner_email <> ''));

create unique index btv_makers_owner_email_unique
  on public.btv_makers (lower(owner_email))
  where owner_email is not null;

create index btv_makers_owner_email_set_by_idx
  on public.btv_makers (owner_email_set_by)
  where owner_email_set_by is not null;

-- Approved maker rows are publicly readable. Preserve access to the existing
-- columns only; the new owner fields are available solely through admin RPCs.
do $$
declare
  v_cols text;
  v_role text;
  v_priv text;
begin
  select string_agg(quote_ident(attname), ', ' order by attnum)
    into v_cols
    from pg_attribute
   where attrelid = 'public.btv_makers'::regclass
     and attnum > 0 and not attisdropped
     and attname not in ('owner_email', 'owner_email_set_by', 'owner_email_set_at');

  foreach v_role in array array['anon','authenticated'] loop
    foreach v_priv in array array['SELECT','INSERT','UPDATE'] loop
      if has_table_privilege(v_role, 'public.btv_makers', v_priv) then
        execute format('revoke %s on public.btv_makers from %I', v_priv, v_role);
        execute format('grant %s (%s) on public.btv_makers to %I', v_priv, v_cols, v_role);
      end if;
      execute format('revoke %s (owner_email, owner_email_set_by, owner_email_set_at) on public.btv_makers from %I', v_priv, v_role);
    end loop;
  end loop;
  revoke select (owner_email, owner_email_set_by, owner_email_set_at),
         insert (owner_email, owner_email_set_by, owner_email_set_at),
         update (owner_email, owner_email_set_by, owner_email_set_at)
    on public.btv_makers from public;
end $$;

create or replace function public.btv_normalize_maker_owner_email()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or
     new.owner_email is distinct from old.owner_email or
     new.owner_email_set_by is distinct from old.owner_email_set_by or
     new.owner_email_set_at is distinct from old.owner_email_set_at then
    new.owner_email := nullif(lower(btrim(new.owner_email)), '');
  end if;
  return new;
end;
$$;
revoke all on function public.btv_normalize_maker_owner_email() from public, anon, authenticated;

create trigger btv_makers_normalize_owner_email
  before insert or update of owner_email, owner_email_set_by, owner_email_set_at
  on public.btv_makers
  for each row execute function public.btv_normalize_maker_owner_email();

-- Link only a confirmed account with the exact saved email, and never replace an owner.
-- Returns the maker id when this account owns the maker saved for its email.
create or replace function public.btv_link_maker_owner_email(p_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_maker public.btv_makers%rowtype;
  v_id uuid;
begin
  if p_user_id is null then return null; end if;

  select lower(btrim(u.email)) into v_email
    from auth.users u
   where u.id = p_user_id
     and u.email_confirmed_at is not null;

  if v_email is null or v_email = '' then return null; end if;

  -- Avoid locking on ordinary sign-ins that do not match a saved owner email.
  if not exists (
    select 1 from public.btv_makers m
     where m.owner_email is not null and lower(m.owner_email) = v_email
       and (m.user_id is null or m.user_id = p_user_id)
  ) then
    return null;
  end if;

  select * into v_maker
    from public.btv_makers m
   where m.owner_email is not null and lower(m.owner_email) = v_email
   for update;

  if not found or lower(v_maker.owner_email) is distinct from v_email then return null; end if;
  if v_maker.user_id = p_user_id then return v_maker.id; end if;
  if v_maker.user_id is not null then return null; end if;

  begin
    update public.btv_makers m
       set user_id = p_user_id,
           updated_at = now()
     where m.id = v_maker.id
       and m.user_id is null
       and lower(m.owner_email) = v_email
       and not exists (select 1 from public.btv_makers other where other.user_id = p_user_id)
    returning m.id into v_id;
  exception when unique_violation then
    return null;
  end;
  return v_id;
end;
$$;
revoke all on function public.btv_link_maker_owner_email(uuid) from public, anon, authenticated;
grant execute on function public.btv_link_maker_owner_email(uuid) to service_role;

create or replace function public.btv_auth_user_link_maker_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email_confirmed_at is not null then
    begin
      perform public.btv_link_maker_owner_email(new.id);
    exception when others then
      -- Linking must never prevent account creation or sign-in.
      null;
    end;
  end if;
  return new;
end;
$$;
revoke all on function public.btv_auth_user_link_maker_owner() from public, anon, authenticated;

create trigger btv_link_maker_owner_on_signup
  after insert on auth.users
  for each row execute function public.btv_auth_user_link_maker_owner();

create trigger btv_link_maker_owner_on_signin
  after update of email, email_confirmed_at, last_sign_in_at on auth.users
  for each row
  when (
    new.email_confirmed_at is not null and (
      old.email is distinct from new.email or
      old.email_confirmed_at is distinct from new.email_confirmed_at or
      old.last_sign_in_at is distinct from new.last_sign_in_at
    )
  )
  execute function public.btv_auth_user_link_maker_owner();

create or replace function public.btv_set_maker_owner_email(p_maker_id uuid, p_owner_email text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_email text := nullif(lower(btrim(coalesce(p_owner_email, ''))), '');
  v_maker public.btv_makers%rowtype;
  v_user uuid;
begin
  if v_actor is null or not coalesce(public.is_btv_shop_admin(), false) then
    raise exception 'Only a shop administrator can save an owner email.' using errcode = '42501';
  end if;

  if v_email is not null and (
    length(v_email) > 254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
  ) then
    return 'invalid';
  end if;

  select * into v_maker from public.btv_makers m where m.id = p_maker_id for update;
  if not found then return 'missing'; end if;
  if v_maker.user_id is not null then return 'claimed'; end if;

  begin
    update public.btv_makers
       set owner_email = v_email,
           owner_email_set_by = v_actor,
           owner_email_set_at = now()
     where id = p_maker_id and user_id is null;
  exception when unique_violation then
    return 'duplicate';
  end;

  if v_email is null then return 'cleared'; end if;

  -- If this person already has a confirmed account, link it now.
  select u.id into v_user
    from auth.users u
   where lower(btrim(u.email)) = v_email
     and u.email_confirmed_at is not null
   limit 1;

  if v_user is not null then
    if public.btv_link_maker_owner_email(v_user) = p_maker_id then
      return 'linked';
    end if;
    return 'other_shop';
  end if;
  return 'saved';
end;
$$;
revoke all on function public.btv_set_maker_owner_email(uuid,text) from public, anon, authenticated;
grant execute on function public.btv_set_maker_owner_email(uuid,text) to authenticated;

create or replace function public.btv_admin_maker_owner_emails()
returns table (
  maker_id uuid,
  studio_name text,
  display_name text,
  owner_email text,
  linked boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not coalesce(public.is_btv_shop_admin(), false) then
    raise exception 'Only a shop administrator can see owner emails.' using errcode = '42501';
  end if;
  return query
    select m.id, m.studio_name, m.display_name, m.owner_email, m.user_id is not null
      from public.btv_makers m
     where m.user_id is null or m.owner_email is not null
     order by (m.user_id is not null), lower(m.studio_name);
end;
$$;
revoke all on function public.btv_admin_maker_owner_emails() from public, anon, authenticated;
grant execute on function public.btv_admin_maker_owner_emails() to authenticated;

notify pgrst, 'reload schema';
