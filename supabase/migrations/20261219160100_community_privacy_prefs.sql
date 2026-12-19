-- M02: Community Broom-Closet Privacy & PWA preferences (owner-only community RLS; no admin read).
-- Strictly community-side only. Additive and idempotent.

create table if not exists public.member_privacy_settings (
  user_id                     uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  home_screen_style           text not null default 'purple_door'
                                check (home_screen_style in ('purple_door','field_notes','botanical_journal','quiet_notes')),
  neutral_in_app              boolean not null default false,
  quick_hide_enabled          boolean not null default false,
  auto_hide_on_background     boolean not null default false,
  lock_enabled                boolean not null default false,
  lock_kind                   text check (lock_kind is null or lock_kind in ('pin','passphrase')),
  lock_salt                   text check (lock_salt is null or lock_salt ~ '^[A-Za-z0-9+/=]{16,64}$'),
  lock_hash                   text check (lock_hash is null or lock_hash ~ '^[A-Za-z0-9+/=]{32,128}$'),
  lock_iterations             integer check (lock_iterations is null or lock_iterations between 100000 and 5000000),
  lock_scope                  text not null default 'book_of_shadows_and_sanctuary'
                                check (lock_scope in ('book_of_shadows_and_sanctuary','whole_community_app')),
  lock_after_minutes          smallint not null default 5 check (lock_after_minutes in (0,1,5,15,30)),
  discreet_notifications      boolean not null default true,
  launch_target               text not null default 'home'
                                check (launch_target in ('home','today','book_of_shadows','sanctuary')),
  install_prompt_dismissed_at timestamptz,
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now(),
  constraint privacy_lock_material check (
    not lock_enabled or (
      lock_kind is not null
      and lock_salt is not null
      and lock_hash is not null
      and lock_iterations is not null
    )
  )
);

create or replace function public.touch_member_privacy_settings()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists member_privacy_settings_touch on public.member_privacy_settings;
create trigger member_privacy_settings_touch before update on public.member_privacy_settings
  for each row execute function public.touch_member_privacy_settings();

alter table public.member_privacy_settings enable row level security;
revoke all on public.member_privacy_settings from anon;
grant select, insert, update, delete on public.member_privacy_settings to authenticated;

drop policy if exists member_privacy_settings_own on public.member_privacy_settings;
create policy member_privacy_settings_own on public.member_privacy_settings for all to authenticated
  using (user_id = (select auth.uid()) and public.current_profile_role() = 'community')
  with check (user_id = (select auth.uid()) and public.current_profile_role() = 'community');
-- Deliberately no admin read policy.
