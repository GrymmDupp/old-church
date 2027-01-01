-- Event format: in person, virtual, or both, plus the existing optional virtual/stream link.
alter table public.community_events add column if not exists event_format text not null default 'in_person';
alter table public.community_events drop constraint if exists community_events_event_format_check;
alter table public.community_events add constraint community_events_event_format_check check (event_format in ('in_person', 'virtual', 'both'));
update public.community_events set event_format = 'in_person' where event_format is null;
