-- Guild Posts feed: daily guild posts (also shared to each guild's Facebook group) shown inside
-- the Purple Door community app, pointing members back to each guild.
-- Strictly community-side. Community members read published posts; admins read and manage all posts;
-- couples, vendor_guest, and anon are refused. The daily posting routine inserts with the service role,
-- which bypasses RLS.

create table if not exists public.community_guild_posts (
  id                 uuid primary key default gen_random_uuid(),
  guild_slug         text not null check (guild_slug in (
                       'guilds-alchemist-guild',
                       'guilds-ancestor-guild',
                       'guilds-animal-guild',
                       'guilds-artisan-guild',
                       'guilds-astrology-guild',
                       'guilds-divination-guild',
                       'guilds-eco-guild',
                       'guilds-elder-guild',
                       'guilds-forager-guild',
                       'guilds-healer-guild',
                       'guilds-herbalist-guild',
                       'guilds-lore-guild',
                       'guilds-musician-guild',
                       'guilds-oracle-guild',
                       'guilds-warrior-guild',
                       'guilds-witchling-guild'
                     )),
  title              text not null check (length(btrim(title)) between 1 and 200),
  body               text not null check (length(btrim(body)) between 1 and 20000),
  excerpt            text check (excerpt is null or length(excerpt) <= 500),
  image_url          text check (image_url is null or (length(image_url) <= 2000 and (image_url ~ '^https://' or image_url ~ '^/[^/]'))),
  facebook_group_url text check (facebook_group_url is null or (length(facebook_group_url) <= 2000 and facebook_group_url ~ '^https://([a-z0-9-]+\.)*facebook\.com/')),
  facebook_post_url  text check (facebook_post_url is null or (length(facebook_post_url) <= 2000 and facebook_post_url ~ '^https://([a-z0-9-]+\.)*facebook\.com/')),
  author_name        text not null default 'Gussy & Grymm' check (length(btrim(author_name)) between 1 and 120),
  post_date          date not null default ((now() at time zone 'America/Detroit')::date),
  source_key         text unique check (source_key is null or length(source_key) between 1 and 200),
  published          boolean not null default true,
  posted_at          timestamptz not null default now(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

comment on table public.community_guild_posts is
  'Daily guild posts shown in the community app Guild Posts feed. guild_slug is the guild page id used by /community/guilds/<guild_slug>.';
comment on column public.community_guild_posts.guild_slug is
  'Guild page id, e.g. guilds-herbalist-guild. Must be one of the 16 guild ids.';
comment on column public.community_guild_posts.source_key is
  'Optional idempotency key for the daily posting routine, e.g. 2026-12-26:guilds-herbalist-guild. Upsert with on conflict (source_key).';
comment on column public.community_guild_posts.facebook_group_url is
  'Optional. When null the app falls back to the guild''s Facebook group link from the guild data.';

-- Feed queries: latest published posts overall, and latest published posts for one guild.
create index if not exists community_guild_posts_feed_idx
  on public.community_guild_posts (posted_at desc, created_at desc)
  where published = true;
create index if not exists community_guild_posts_guild_feed_idx
  on public.community_guild_posts (guild_slug, posted_at desc, created_at desc)
  where published = true;

create or replace function public.touch_community_guild_posts()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists community_guild_posts_touch on public.community_guild_posts;
create trigger community_guild_posts_touch
  before update on public.community_guild_posts
  for each row execute function public.touch_community_guild_posts();

alter table public.community_guild_posts enable row level security;

revoke all on public.community_guild_posts from anon;
revoke all on public.community_guild_posts from authenticated;
grant select, insert, update, delete on public.community_guild_posts to authenticated;

drop policy if exists community_guild_posts_read on public.community_guild_posts;
create policy community_guild_posts_read on public.community_guild_posts for select to authenticated
  using (
    (select public.is_admin())
    or (published and (select public.current_profile_role()) = 'community')
  );

drop policy if exists community_guild_posts_admin_insert on public.community_guild_posts;
create policy community_guild_posts_admin_insert on public.community_guild_posts for insert to authenticated
  with check ((select public.is_admin()));

drop policy if exists community_guild_posts_admin_update on public.community_guild_posts;
create policy community_guild_posts_admin_update on public.community_guild_posts for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists community_guild_posts_admin_delete on public.community_guild_posts;
create policy community_guild_posts_admin_delete on public.community_guild_posts for delete to authenticated
  using ((select public.is_admin()));
