-- A name is enough to begin a draft. Preserve the publication requirement.
begin;
alter table public.products
  alter column category_id drop not null,
  add constraint published_category_required check (status <> 'active' or category_id is not null);

-- Include archived and soft-deleted products: never recycle an identifier.
create unique index products_unique_sku on public.products (lower(btrim(sku)))
  where nullif(btrim(sku), '') is not null;
commit;
