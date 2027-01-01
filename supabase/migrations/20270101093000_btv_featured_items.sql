-- Featured items on the Beyond the Veil landing shelf.
alter table public.btv_products add column if not exists featured_rank integer;
comment on column public.btv_products.featured_rank is 'When set, the item is pinned to the featured set on /beyond-the-veil, lower numbers first.';
create index if not exists btv_products_featured_rank_idx on public.btv_products (featured_rank) where featured_rank is not null;
