-- Fix POSIX regex character classes in handle_new_user() (use [0-9] and [^[:space:]@])
-- and ensure gen_random_bytes uses extensions schema when needed.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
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
    if v_birth_raw !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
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
      if v_guardian_email is null or v_guardian_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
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
