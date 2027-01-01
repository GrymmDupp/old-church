-- Community Chat: channels and messages, community members and the owner only.
-- Clean break: couples and vendor_guest accounts have no policy on either table, and anon has no grants.
-- Members read and write in channels, delete their own messages; the owner (admin) can also moderate (delete any message)
-- and manage channels. Author names and length / rate limits are enforced in the database, not trusted from the client.

create table if not exists public.chat_channels (
  id          text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(id) <= 60),
  name        text not null check (length(name) between 1 and 80),
  description text check (description is null or length(description) <= 400),
  sort_order  int not null default 100,
  created_at  timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id          uuid primary key default gen_random_uuid(),
  channel_id  text not null references public.chat_channels(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  author_name text not null default 'Member',
  body        text not null check (length(body) between 1 and 1000),
  created_at  timestamptz not null default now()
);
create index if not exists chat_messages_channel_idx on public.chat_messages (channel_id, created_at desc);
create index if not exists chat_messages_user_idx on public.chat_messages (user_id, created_at desc);

-- Who may use chat: community members and the owner. vendor_guest and couple never.
create or replace function public.is_chat_member()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or public.current_profile_role() = 'community'
$$;

-- Before insert: clean the text, stamp the author name from the profile (a client cannot choose it), and rate limit.
create or replace function public.chat_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_name text;
  v_recent int;
begin
  new.body := trim(regexp_replace(new.body, '[\x01-\x08\x0B\x0C\x0E-\x1F]', '', 'g'));
  if length(new.body) = 0 then raise exception 'Write something first'; end if;
  if length(new.body) > 1000 then raise exception 'Messages are limited to 1000 characters'; end if;

  select coalesce(nullif(trim(display_name), ''), nullif(split_part(email, '@', 1), ''), 'Member')
    into v_name from public.profiles where user_id = new.user_id;
  new.author_name := left(coalesce(v_name, 'Member'), 60);
  new.created_at := now();

  select count(*) into v_recent from public.chat_messages
   where user_id = new.user_id and created_at > now() - interval '30 seconds';
  if v_recent >= 5 then raise exception 'Slow down: 5 messages per 30 seconds'; end if;
  select count(*) into v_recent from public.chat_messages
   where user_id = new.user_id and created_at > now() - interval '1 hour';
  if v_recent >= 60 then raise exception 'Slow down: 60 messages per hour'; end if;
  return new;
end $$;
drop trigger if exists chat_messages_before_insert on public.chat_messages;
create trigger chat_messages_before_insert before insert on public.chat_messages
  for each row execute function public.chat_before_insert();

-- Messages are immutable (no edit). Delete is the only change, covered by the policies below.
alter table public.chat_channels enable row level security;
alter table public.chat_messages enable row level security;
revoke all on public.chat_channels, public.chat_messages from anon;
grant select, insert, update, delete on public.chat_channels to authenticated;
grant select, insert, delete on public.chat_messages to authenticated;

drop policy if exists chat_channels_read on public.chat_channels;
create policy chat_channels_read on public.chat_channels for select to authenticated using (public.is_chat_member());
drop policy if exists chat_channels_admin on public.chat_channels;
create policy chat_channels_admin on public.chat_channels for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists chat_messages_read on public.chat_messages;
create policy chat_messages_read on public.chat_messages for select to authenticated using (public.is_chat_member());
drop policy if exists chat_messages_post on public.chat_messages;
create policy chat_messages_post on public.chat_messages for insert to authenticated
  with check (public.is_chat_member() and user_id = auth.uid());
drop policy if exists chat_messages_delete_own on public.chat_messages;
create policy chat_messages_delete_own on public.chat_messages for delete to authenticated
  using (public.is_chat_member() and user_id = auth.uid());
drop policy if exists chat_messages_moderate on public.chat_messages;
create policy chat_messages_moderate on public.chat_messages for delete to authenticated using (public.is_admin());

insert into public.chat_channels (id, name, description, sort_order) values
  ('soul-care-sundays', 'Soul Care Sundays', 'A place around the weekly Soul Care Sunday gathering: what you are carrying, what you are making, what you would like held.', 10)
on conflict (id) do nothing;

-- Realtime (Supabase only). Row-level security still applies to the change feed.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
exception when duplicate_object then null; end $$;
