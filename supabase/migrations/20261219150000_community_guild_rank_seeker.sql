-- M03 community_guild_rank_seeker (Master Build Roadmap §6.1). Must be its own migration:
-- Postgres cannot use a new enum value in the same transaction that adds it.
-- Run FIRST, as its own migration (Postgres cannot use a new enum value in the same transaction that adds it).
alter type public.guild_rank add value if not exists 'seeker' before 'apprentice';
