create table public.customer_shopping (
  customer_id uuid primary key references auth.users(id) on delete cascade,
  wishlist text[] not null default '{}',
  cart jsonb not null default '[]',
  constraint customer_cart_array check (jsonb_typeof(cart) = 'array' and jsonb_array_length(cart) <= 200),
  constraint customer_wishlist_limit check (cardinality(wishlist) <= 500)
);
alter table public.customer_shopping enable row level security;
revoke all on public.customer_shopping from public, anon, authenticated;
grant select, insert, update on public.customer_shopping to authenticated;
create policy own_shopping on public.customer_shopping for all to authenticated
  using ((select auth.uid()) = customer_id)
  with check ((select auth.uid()) = customer_id);
