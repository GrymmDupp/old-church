-- Simple shop settings and a remembered Maker Studio welcome.
alter table public.btv_shop_settings
  add column if not exists hours_text text,
  add column if not exists banner_line text,
  add column if not exists seasonal_shelf_enabled boolean not null default true;

alter table public.btv_makers
  add column if not exists welcome_dismissed boolean not null default false;
