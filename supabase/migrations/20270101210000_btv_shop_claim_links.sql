-- One-time claim links for maker shops and the Beyond the Veil shop-admin row.
-- Only a SHA-256 hash of the token is stored. Plaintext is never saved.

create table if not exists public.btv_shop_claims (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  shop_id uuid not null references public.btv_shops(id) on delete cascade,
  maker_id uuid references public.btv_makers(id) on delete cascade,
  shop_admin_id uuid references public.btv_shop_admins(id) on delete cascade,
  intended_role text not null check (intended_role in ('maker_owner', 'shop_admin')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  used_at timestamptz,
  used_by uuid references auth.users(id) on delete set null,
  revoked_at timestamptz,
  constraint btv_shop_claims_target check (
    (intended_role = 'maker_owner' and maker_id is not null and shop_admin_id is null)
    or (intended_role = 'shop_admin' and shop_admin_id is not null and maker_id is null)
  )
);

create index if not exists btv_shop_claims_shop_idx on public.btv_shop_claims (shop_id, created_at desc);

create table if not exists public.btv_shop_claim_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  attempted_at timestamptz not null default now(),
  succeeded boolean not null default false
);

create index if not exists btv_shop_claim_attempts_user_idx
  on public.btv_shop_claim_attempts (user_id, attempted_at desc);

alter table public.btv_shop_claims enable row level security;
alter table public.btv_shop_claim_attempts enable row level security;

revoke all on public.btv_shop_claims from public, anon, authenticated;
revoke all on public.btv_shop_claim_attempts from public, anon, authenticated;
grant all on public.btv_shop_claims to service_role;
grant all on public.btv_shop_claim_attempts to service_role;

create or replace function public.btv_redeem_shop_claim(p_token_hash text, p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_claim public.btv_shop_claims%rowtype;
  v_recent int;
  v_owner uuid;
begin
  if p_user_id is null or p_token_hash is null or length(p_token_hash) <> 64 then
    return 'invalid';
  end if;

  select count(*) into v_recent
    from public.btv_shop_claim_attempts
   where user_id = p_user_id
     and attempted_at > now() - interval '15 minutes'
     and succeeded = false;

  if v_recent >= 8 then
    return 'limited';
  end if;

  select * into v_claim
    from public.btv_shop_claims
   where token_hash = p_token_hash
   for update;

  if not found
     or v_claim.used_at is not null
     or v_claim.revoked_at is not null
     or v_claim.expires_at <= now() then
    insert into public.btv_shop_claim_attempts (user_id, succeeded) values (p_user_id, false);
    return 'invalid';
  end if;

  if v_claim.intended_role = 'maker_owner' then
    select user_id into v_owner from public.btv_makers where id = v_claim.maker_id for update;
    if v_owner is not null and v_owner <> p_user_id then
      insert into public.btv_shop_claim_attempts (user_id, succeeded) values (p_user_id, false);
      return 'invalid';
    end if;
    if exists (select 1 from public.btv_makers where user_id = p_user_id and id <> v_claim.maker_id) then
      insert into public.btv_shop_claim_attempts (user_id, succeeded) values (p_user_id, false);
      return 'already_owns';
    end if;
    update public.btv_makers
       set user_id = p_user_id,
           approval_status = 'approved',
           approved_at = coalesce(approved_at, now()),
           updated_at = now()
     where id = v_claim.maker_id;
    update public.btv_shops
       set status = 'active', updated_at = now()
     where id = v_claim.shop_id and status <> 'active';
  elsif v_claim.intended_role = 'shop_admin' then
    select user_id into v_owner from public.btv_shop_admins where id = v_claim.shop_admin_id for update;
    if v_owner is not null and v_owner <> p_user_id then
      insert into public.btv_shop_claim_attempts (user_id, succeeded) values (p_user_id, false);
      return 'invalid';
    end if;
    if exists (select 1 from public.btv_shop_admins where user_id = p_user_id and id <> v_claim.shop_admin_id) then
      insert into public.btv_shop_claim_attempts (user_id, succeeded) values (p_user_id, false);
      return 'already_owns';
    end if;
    update public.btv_shop_admins
       set user_id = p_user_id,
           is_active = true
     where id = v_claim.shop_admin_id;
  else
    insert into public.btv_shop_claim_attempts (user_id, succeeded) values (p_user_id, false);
    return 'invalid';
  end if;

  update public.btv_shop_claims
     set used_at = now(), used_by = p_user_id
   where id = v_claim.id;

  insert into public.btv_shop_claim_attempts (user_id, succeeded) values (p_user_id, true);
  return 'ok';
end;
$$;

revoke all on function public.btv_redeem_shop_claim(text, uuid) from public, anon, authenticated;
grant execute on function public.btv_redeem_shop_claim(text, uuid) to service_role;

-- Look up a claim by hash without revealing the token. Used to show the warm claim page.
create or replace function public.btv_shop_claim_preview(p_token_hash text)
returns table (
  status text,
  shop_name text,
  intended_role text,
  person_name text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_claim public.btv_shop_claims%rowtype;
begin
  if p_token_hash is null or length(p_token_hash) <> 64 then
    status := 'invalid'; shop_name := null; intended_role := null; person_name := null;
    return next; return;
  end if;

  select * into v_claim from public.btv_shop_claims where token_hash = p_token_hash;
  if not found or v_claim.used_at is not null or v_claim.revoked_at is not null or v_claim.expires_at <= now() then
    status := 'invalid'; shop_name := null; intended_role := null; person_name := null;
    return next; return;
  end if;

  status := 'open';
  intended_role := v_claim.intended_role;
  select s.name into shop_name from public.btv_shops s where s.id = v_claim.shop_id;
  if v_claim.intended_role = 'shop_admin' then
    select a.display_name into person_name from public.btv_shop_admins a where a.id = v_claim.shop_admin_id;
  else
    select m.display_name into person_name from public.btv_makers m where m.id = v_claim.maker_id;
  end if;
  return next;
end;
$$;

revoke all on function public.btv_shop_claim_preview(text) from public, anon, authenticated;
grant execute on function public.btv_shop_claim_preview(text) to service_role;
