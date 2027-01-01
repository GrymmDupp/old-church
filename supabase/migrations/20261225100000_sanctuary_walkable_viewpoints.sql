-- Walkable illustrated Sanctuary: allow the new Hearth and Listening Corner viewpoints
-- to be remembered in sanctuary_settings.last_viewpoint.
-- Additive only. Existing values ('overview','altar','shelf','desk','window') stay valid,
-- so anyone with a saved 'desk' viewpoint keeps it.
-- NOT APPLIED to live Supabase by this change; apply only after review.

alter table public.sanctuary_settings
  drop constraint if exists sanctuary_settings_last_viewpoint_check;

alter table public.sanctuary_settings
  add constraint sanctuary_settings_last_viewpoint_check
  check (last_viewpoint in ('overview','altar','shelf','desk','window','hearth','listening'));
