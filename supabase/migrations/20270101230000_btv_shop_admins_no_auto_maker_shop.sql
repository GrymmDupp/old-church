-- Shop admins link to their shop admin account without creating or claiming a maker shop.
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

  -- Shop admin access does not create or assign a maker shop.
  -- A shop admin gets a Maker Studio only by claiming or applying for a maker shop.
  return true;
end;
$$;

revoke all on function public.btv_link_partner_account(uuid) from public, anon, authenticated;
grant execute on function public.btv_link_partner_account(uuid) to service_role;
