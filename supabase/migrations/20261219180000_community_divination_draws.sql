-- M07: Community Divination Draws (Tarot & Elder Futhark Runes + gentle personal stats)
-- Strictly community-side, owner-only private data. No admin read policy; couples, vendor_guest, and anon refused.

create table if not exists public.divination_prefs (
  user_id            uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  default_deck       text not null default 'tarot_rws' check (default_deck in ('tarot_rws','elder_futhark','ogham')),
  reversals_tarot    boolean not null default true,
  reversals_runes    boolean not null default false,
  daily_deck         text not null default 'tarot_rws' check (daily_deck in ('tarot_rws','elder_futhark','ogham')),
  updated_at         timestamptz not null default now()
);

create table if not exists public.divination_draws (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users(id) on delete cascade default auth.uid(),
  deck               text not null check (deck in ('tarot_rws','elder_futhark','ogham')),
  spread             text not null check (spread in ('daily_one','three_card','celtic_cross','wheel_of_year','rune_cast')),
  spread_variant     text check (spread_variant is null or length(spread_variant) <= 40),
  reversals_enabled  boolean not null default true,
  is_daily           boolean not null default false,
  drawn_on           date not null default current_date,
  question           text check (question is null or length(question) <= 500),
  first_impression   text check (first_impression is null or length(first_impression) <= 5000),
  evening_reflection text check (evening_reflection is null or length(evening_reflection) <= 5000),
  journal_entry_id   uuid references public.journal_entries(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists divination_draws_user_idx
  on public.divination_draws (user_id, drawn_on desc);

create unique index if not exists divination_draws_daily_uq
  on public.divination_draws (user_id, deck, drawn_on) where is_daily;

create table if not exists public.divination_draw_cards (
  draw_id        uuid not null references public.divination_draws(id) on delete cascade,
  position_index smallint not null check (position_index between 0 and 12),
  position_label text not null check (length(position_label) between 1 and 60),
  codex_entry_id text not null check (codex_entry_id ~ '^divination--[a-z0-9-]{1,120}$'),
  reversed       boolean not null default false,
  suit           text check (suit is null or suit in ('major','wands','cups','swords','pentacles','rune','ogham')),
  element        text check (element is null or element in ('fire','water','air','earth','spirit')),
  primary key (draw_id, position_index),
  unique (draw_id, codex_entry_id)
);

create index if not exists divination_draw_cards_card_idx
  on public.divination_draw_cards (codex_entry_id);

-- Linked Book of Shadows entry must belong to the same member; touch updated_at.
create or replace function public.divination_draws_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.journal_entry_id is not null and not exists (
       select 1 from public.journal_entries j where j.id = new.journal_entry_id and j.user_id = new.user_id) then
    raise exception 'Book of Shadows entry does not belong to this member';
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists divination_draws_guard on public.divination_draws;
create trigger divination_draws_guard
  before insert or update on public.divination_draws
  for each row execute function public.divination_draws_guard();

alter table public.divination_prefs      enable row level security;
alter table public.divination_draws      enable row level security;
alter table public.divination_draw_cards enable row level security;

revoke all on public.divination_prefs, public.divination_draws, public.divination_draw_cards from anon;
grant select, insert, update, delete on public.divination_prefs, public.divination_draws, public.divination_draw_cards to authenticated;

drop policy if exists divination_prefs_own on public.divination_prefs;
create policy divination_prefs_own on public.divination_prefs for all to authenticated
  using (user_id = auth.uid() and public.current_profile_role() = 'community')
  with check (user_id = auth.uid() and public.current_profile_role() = 'community');

drop policy if exists divination_draws_own on public.divination_draws;
create policy divination_draws_own on public.divination_draws for all to authenticated
  using (user_id = auth.uid() and public.current_profile_role() = 'community')
  with check (user_id = auth.uid() and public.current_profile_role() = 'community');

drop policy if exists divination_draw_cards_own on public.divination_draw_cards;
create policy divination_draw_cards_own on public.divination_draw_cards for all to authenticated
  using (exists (
    select 1 from public.divination_draws d
    where d.id = draw_id
      and d.user_id = auth.uid()
      and public.current_profile_role() = 'community'
  ))
  with check (exists (
    select 1 from public.divination_draws d
    where d.id = draw_id
      and d.user_id = auth.uid()
      and public.current_profile_role() = 'community'
  ));
-- Deliberately no admin read policy on draws, cards, or reflections.
