-- Beyond the Veil: maker shop logo, upload limits, and partner auto-link.

alter table public.btv_shops add column if not exists logo_url text;

-- Upload limits for the public product/logo bucket: 10 MB, common photo types only.
update storage.buckets
   set file_size_limit = 10485760,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif']
 where id = 'btv-product-photos';

-- Makers may remove photos they uploaded into their own folder.
drop policy if exists btv_product_photos_auth_delete on storage.objects;
create policy btv_product_photos_auth_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'btv-product-photos'
    and (public.is_btv_shop_admin() or (storage.foldername(name))[1] = (select auth.uid())::text)
  );

-- Partner auto-link.
-- A BtV shop admin row can carry the partner's email before she has an account.
-- When an account with that email exists (sign up, email change, or sign in),
-- link the row to that account and make sure she has an approved maker storefront.
create or replace function public.btv_link_partner_account(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_email text;
  v_admin public.btv_shop_admins%rowtype;
  v_maker public.btv_makers%rowtype;
  v_shop_id uuid;
  v_slug text;
  v_name text;
begin
  if p_user_id is null then
    return false;
  end if;

  select lower(u.email) into v_email from auth.users u where u.id = p_user_id;
  if v_email is null or v_email = '' then
    return false;
  end if;

  -- Link an unlinked, active partner row whose saved email matches this account.
  update public.btv_shop_admins a
     set user_id = p_user_id
   where a.user_id is null
     and a.is_active
     and a.email is not null
     and lower(trim(a.email)) = v_email
     and not exists (
       select 1 from public.btv_shop_admins b where b.user_id = p_user_id
     );

  select * into v_admin
    from public.btv_shop_admins a
   where a.user_id = p_user_id and a.is_active
   order by a.created_at
   limit 1;

  if not found then
    return false;
  end if;

  -- Keep the saved email in step with the linked account.
  if v_admin.email is null then
    update public.btv_shop_admins set email = v_email where id = v_admin.id;
  end if;

  select * into v_maker from public.btv_makers m where m.user_id = p_user_id limit 1;

  if found then
    if v_maker.approval_status <> 'approved' then
      update public.btv_makers
         set approval_status = 'approved', approved_at = coalesce(approved_at, now()), updated_at = now()
       where id = v_maker.id;
    end if;
    if v_maker.shop_id is not null then
      update public.btv_shops set status = 'active', updated_at = now()
       where id = v_maker.shop_id and status <> 'active';
    end if;
    return true;
  end if;

  -- A maker row may exist for this partner without a linked account (seeded by name).
  select * into v_maker
    from public.btv_makers m
   where m.user_id is null
     and lower(m.display_name) = lower(v_admin.display_name)
   limit 1;

  if found then
    update public.btv_makers
       set user_id = p_user_id,
           approval_status = 'approved',
           approved_at = coalesce(approved_at, now()),
           updated_at = now()
     where id = v_maker.id;
    if v_maker.shop_id is not null then
      update public.btv_shops set status = 'active', updated_at = now() where id = v_maker.shop_id;
    end if;
    return true;
  end if;

  v_name := coalesce(nullif(trim(v_admin.display_name), ''), 'Beyond the Veil maker');
  v_slug := trim(both '-' from regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  if v_slug = '' then v_slug := 'maker'; end if;
  if exists (select 1 from public.btv_makers where slug = v_slug)
     or exists (select 1 from public.btv_shops where slug = v_slug) then
    v_slug := v_slug || '-' || substr(md5(p_user_id::text), 1, 4);
  end if;

  insert into public.btv_shops (slug, name, tagline, shop_kind, town, accepts_cash, accepts_barter_trade, status)
  values (v_slug, v_name, 'Handcrafted goods by ' || v_name, 'maker', 'Horton, MI', true, true, 'active')
  returning id into v_shop_id;

  insert into public.btv_makers (
    user_id, shop_id, slug, display_name, studio_name, town, approval_status, approved_at,
    artisan_guild_verified, is_featured
  ) values (
    p_user_id, v_shop_id, v_slug, v_name, v_name, 'Horton, MI', 'approved', now(), false, false
  );

  return true;
end;
$$;

revoke all on function public.btv_link_partner_account(uuid) from public, anon, authenticated;
grant execute on function public.btv_link_partner_account(uuid) to service_role;

create or replace function public.btv_auth_user_link_partner()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  begin
    perform public.btv_link_partner_account(new.id);
  exception when others then
    -- Never block account creation or sign-in because of partner linking.
    null;
  end;
  return new;
end;
$$;

revoke all on function public.btv_auth_user_link_partner() from public, anon, authenticated;

drop trigger if exists btv_link_partner_on_signup on auth.users;
create trigger btv_link_partner_on_signup
  after insert on auth.users
  for each row execute function public.btv_auth_user_link_partner();

drop trigger if exists btv_link_partner_on_email_change on auth.users;
create trigger btv_link_partner_on_email_change
  after update of email on auth.users
  for each row execute function public.btv_auth_user_link_partner();

-- Sign-in: last_sign_in_at changes when someone signs in.
drop trigger if exists btv_link_partner_on_signin on auth.users;
create trigger btv_link_partner_on_signin
  after update of last_sign_in_at on auth.users
  for each row execute function public.btv_auth_user_link_partner();

-- Idempotent catch-up for accounts that already exist.
do $$
declare r record;
begin
  for r in
    select u.id
      from auth.users u
      join public.btv_shop_admins a
        on a.email is not null and lower(trim(a.email)) = lower(u.email)
     where a.is_active
  loop
    perform public.btv_link_partner_account(r.id);
  end loop;
end $$;
