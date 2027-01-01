-- Stage 4A (M11): The Sanctuary settings & app-wide Atmosphere preferences.
-- Strictly community-side. Owner-only RLS: community members and admins can read/write ONLY their own row.
-- Couples, vendor_guest, and anon are refused. No admin cross-read policy.

create table if not exists public.sanctuary_settings (
  user_id            uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  -- Room & personal touches
  archetype_id       text not null default 'purple_door_house'
                       check (archetype_id ~ '^[a-z0-9_]{1,40}$'),
  sanctuary_name     text not null default 'My Sanctuary'
                       check (length(sanctuary_name) between 1 and 40),
  altar_accent       text not null default 'inherit_bos'
                       check (altar_accent in (
                         'inherit_bos','archetype_default','purple_gold','cream_beeswax',
                         'moss_bark','terracotta_copper','indigo_silver','charcoal_pewter'
                       )),
  lighting_style     text not null default 'archetype_default'
                       check (lighting_style in (
                         'archetype_default','beeswax_tapers','warm_lantern',
                         'hearth_glow','crystal_lamp','calm_minimal'
                       )),
  seasonal_mode      text not null default 'auto'
                       check (seasonal_mode in ('auto','pinned','off')),
  seasonal_pin       text check (seasonal_pin is null or seasonal_pin in (
                         'samhain','yule','imbolc','ostara','beltane','litha','lammas','mabon'
                       )),
  familiar_id        text not null default 'none'
                       check (familiar_id in (
                         'none','black_cat','barn_owl','raven','luna_moth','potted_fern','spider_corner'
                       )),
  candle_lit         boolean not null default false,
  -- Sound, weather, viewpoints & Sit a while
  sound_mix          jsonb not null default '{"mode":"archetype_default","levels":{}}'::jsonb,
  weather_override   text not null default 'auto'
                       check (weather_override in ('auto','seasonal','clear','rain','snow','fog','storm')),
  keepsake_layout    jsonb not null default '{}'::jsonb,
  last_viewpoint     text not null default 'overview'
                       check (last_viewpoint in ('overview','altar','shelf','desk','window')),
  intro_seen         boolean not null default false,
  sit_default_minutes smallint not null default 10
                       check (sit_default_minutes in (0, 5, 10, 15, 20)),
  -- App-wide atmosphere & accessibility
  atmosphere_mode    text not null default 'silent'
                       check (atmosphere_mode in ('silent','asmr_light','full_sanctuary')),
  atmosphere_volume  smallint not null default 40
                       check (atmosphere_volume between 0 and 100),
  reduce_motion      boolean not null default false,
  haptics_enabled    boolean not null default false,
  -- Ready for Stage 4B (M12) Projects & Research Storage
  storage_style      text not null default 'cluttered_desk'
                       check (storage_style in ('cluttered_desk','filing_cabinet','apothecary_cubbies','folio_chest')),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint sanctuary_pin_required check (seasonal_mode <> 'pinned' or seasonal_pin is not null)
);

alter table public.sanctuary_settings enable row level security;

revoke all on public.sanctuary_settings from anon;
grant select, insert, update, delete on public.sanctuary_settings to authenticated;

drop policy if exists sanctuary_settings_own on public.sanctuary_settings;
create policy sanctuary_settings_own on public.sanctuary_settings for all to authenticated
  using (
    user_id = (select auth.uid())
    and public.current_profile_role() in ('community', 'admin')
  )
  with check (
    user_id = (select auth.uid())
    and public.current_profile_role() in ('community', 'admin')
  );

create or replace function public.touch_sanctuary_settings()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists sanctuary_settings_touch on public.sanctuary_settings;
create trigger sanctuary_settings_touch
  before update on public.sanctuary_settings
  for each row execute function public.touch_sanctuary_settings();
