begin;
alter table public.categories add column tagline text, add column subcategory_labels jsonb;
alter table public.makers add column specialty text;
alter table public.products
  alter column price drop not null, alter column stock_qty drop not null,
  alter column lead_time_days drop not null, alter column low_stock_threshold drop not null,
  alter column product_type drop not null,
  add column subcategory_id uuid references public.categories(id),
  add column subcategory text, add column maker_id uuid references public.makers(id),
  add column sku text, add column material text, add column dimensions text, add column weight text,
  add column delivery_info text, add column video_url text, add column photographer_name text,
  add column deleted_at timestamptz, add column is_featured boolean not null default false,
  add column compare_at_price numeric(10,2) check (compare_at_price >= price and compare_at_price >= 0),
  add constraint publication_complete check (status <> 'active' or
    (price is not null and product_type is not null and deleted_at is null)),
  add column stock_status text generated always as (case when product_type='custom' then 'made_to_order'
    when stock_qty is null then 'unknown' when stock_qty=0 then 'out_of_stock'
    when stock_qty <= low_stock_threshold then 'low' else 'in_stock' end) stored;
update public.products p set maker_id = (select maker_id from public.product_credits
  where product_id=p.id and role='made_by' order by id limit 1);
alter table public.product_media add column thumbnail_url text, add column storage_path text;
create index catalogue_listing on public.products(status,category_id,created_at desc) where deleted_at is null;
create index catalogue_maker on public.products(maker_id);
create index catalogue_media on public.product_media(product_id,display_order);

-- Only the authenticated Express role gates may write products or their objects.
revoke insert, update, delete on public.products, public.product_media from anon, authenticated;
drop policy if exists "Authorized admins upload product-media" on storage.objects;
drop policy if exists "Authorized admins delete product-media" on storage.objects;
revoke execute on function public.decrement_product_stock(uuid,integer) from public, anon, authenticated;

create function public.save_catalogue_product(item jsonb, expected timestamptz, photos jsonb)
returns timestamptz language plpgsql set search_path = public, pg_temp as $$
declare r public.products; stamp timestamptz; prior_maker uuid;
begin
  r := jsonb_populate_record(null::public.products,item);
  if expected is null then
    insert into public.products(id,category_id,subcategory_id,maker_id,product_type,stock_qty,low_stock_threshold,lead_time_days,short_description,long_description,compare_at_price,care_instructions,delivery_info,is_bestseller,is_featured,is_customisable,video_url,photographer_name,seo_title,meta_description,deleted_at,name,slug,price,sku,material,dimensions,weight,colours,sizes,status,subcategory,offer_enabled,offer_price,offer_start_date,offer_end_date)
    values(r.id,r.category_id,r.subcategory_id,r.maker_id,r.product_type,r.stock_qty,r.low_stock_threshold,r.lead_time_days,r.short_description,r.long_description,r.compare_at_price,r.care_instructions,r.delivery_info,r.is_bestseller,r.is_featured,r.is_customisable,r.video_url,r.photographer_name,r.seo_title,r.meta_description,r.deleted_at,r.name,r.slug,r.price,r.sku,r.material,r.dimensions,r.weight,r.colours,r.sizes,r.status,r.subcategory,r.offer_enabled,r.offer_price,r.offer_start_date,r.offer_end_date) returning updated_at into stamp;
  else
    select maker_id into prior_maker from public.products where id=r.id for update;
    update public.products set
      category_id=r.category_id,
      subcategory_id=r.subcategory_id,
      maker_id=r.maker_id,
      product_type=r.product_type,
      stock_qty=r.stock_qty,
      low_stock_threshold=r.low_stock_threshold,
      lead_time_days=r.lead_time_days,
      short_description=r.short_description,
      long_description=r.long_description,
      compare_at_price=r.compare_at_price,
      care_instructions=r.care_instructions,
      delivery_info=r.delivery_info,
      is_bestseller=r.is_bestseller,
      is_featured=r.is_featured,
      is_customisable=r.is_customisable,
      video_url=r.video_url,
      photographer_name=r.photographer_name,
      seo_title=r.seo_title,
      meta_description=r.meta_description,
      deleted_at=r.deleted_at,
      name=r.name,
      slug=r.slug,
      price=r.price,
      sku=r.sku,
      material=r.material,
      dimensions=r.dimensions,
      weight=r.weight,
      colours=r.colours,
      sizes=r.sizes,
      status=r.status,
      subcategory=r.subcategory,
      offer_enabled=r.offer_enabled,
      offer_price=r.offer_price,
      offer_start_date=r.offer_start_date,
      offer_end_date=r.offer_end_date
    where id=r.id and updated_at=expected and deleted_at is null returning updated_at into stamp;
    if not found then raise exception 'Concurrent edit'; end if;
  end if;
  if prior_maker is distinct from r.maker_id then
    delete from public.product_credits where product_id=r.id and maker_id=prior_maker and role='made_by';
    if r.maker_id is not null then
      insert into public.product_credits(product_id,maker_id,role) values(r.id,r.maker_id,'made_by') on conflict do nothing;
    end if;
  end if;
  if photos is not null then
    delete from public.product_media where product_id=r.id and media_type='image';
    insert into public.product_media(product_id,media_url,alt_text,display_order,thumbnail_url,storage_path)
    select r.id, photo->>'url',photo->>'alt',n-1,photo->>'thumbnail',photo->>'path'
    from jsonb_array_elements(photos) with ordinality as images(photo,n);
  end if;
  return stamp;
end $$;

create function public.reserve_catalogue_stock(items jsonb) returns void
language plpgsql set search_path = public, pg_temp as $$
declare line jsonb;
begin
  for line in select value from jsonb_array_elements(items) order by value->>'productId' loop
    update public.products set stock_qty=stock_qty-(line->>'qty')::integer
      where id=(line->>'productId')::uuid and status='active' and product_type='ready'
      and stock_qty >= (line->>'qty')::integer and (line->>'qty')::integer > 0;
    if not found then raise exception 'Stock unavailable'; end if;
  end loop;
end $$;
revoke execute on function public.save_catalogue_product(jsonb,timestamptz,jsonb), public.reserve_catalogue_stock(jsonb) from public, anon, authenticated;
grant execute on function public.save_catalogue_product(jsonb,timestamptz,jsonb), public.reserve_catalogue_stock(jsonb) to service_role;
commit;
