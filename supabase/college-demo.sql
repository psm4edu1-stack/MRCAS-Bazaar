-- MRCAS Bazaar | one-time college sample | dedicated staging only
-- Check the dashboard project reference against server/.env.staging.local.
-- First run ONLY this SELECT in the verified staging SQL Editor and copy its result.
select concat(extract(epoch from pg_postmaster_start_time()), ':',
              'public.products'::regclass::oid) as staging_pin;

-- Replace PASTE_STAGING_PIN after reviewing the target and every row.
-- Run the whole file as one batch. The default last line rolls back the rehearsal.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '30s';

do $guard$
declare
  approved_pin constant text := '1798270105.594247:17706';
begin
  if approved_pin <> concat(extract(epoch from pg_postmaster_start_time()), ':',
                            'public.products'::regclass::oid) then
    raise exception 'Unapproved database or restarted instance. Recheck staging project.';
  end if;
  lock table public.categories, public.products, public.product_media in share row exclusive mode;
  if exists (select from public.categories) or exists (select from public.products)
     or exists (select from public.product_media) then
    raise exception 'Catalogue is not empty. No merge or repeat import allowed.';
  end if;
  if (select count(*) from pg_policies where schemaname='public'
      and (tablename, policyname) in (('products','preview_products'),('product_media','preview_images'))
      and permissive='RESTRICTIVE' and cmd='SELECT' and 'anon'=any(roles)) <> 2
     or not exists (select from pg_policies where schemaname='storage' and tablename='objects'
                    and policyname='preview_no_storage_writes' and permissive='RESTRICTIVE') then
    raise exception 'Expected dedicated preview policies are missing.';
  end if;
  if exists (
    select from pg_class c cross join (values ('anon'), ('authenticated')) as r(role_name)
    where c.relnamespace='public'::regnamespace and c.relkind in ('r','p')
      and (not c.relrowsecurity or has_any_column_privilege(role_name::name,c.oid,'INSERT,UPDATE')
           or has_table_privilege(role_name::name,c.oid,'DELETE,TRUNCATE'))
  ) then
    raise exception 'RLS disabled or browser role has write privileges. Stop and review.';
  end if;
  if exists (select from pg_trigger where tgrelid in
      ('public.categories'::regclass,'public.products'::regclass,'public.product_media'::regclass)
      and not tgisinternal and (tgtype & 4) <> 0) then
    raise exception 'Unexpected insert trigger. Review before importing.';
  end if;
end $guard$;

insert into public.categories (name,slug,is_active,sort_order) values
  ('[Demo] Home Decor','demo-home-decor',true,1),
  ('[Demo] Accessories','demo-accessories',true,2),
  ('[Demo] Others','demo-others',true,3);

-- Explicitly selected product fields only. No JSON store, maker or account import.
with samples(slug,title,category_slug,subcategory,price,kind,qty,days,description,image) as (
  values
    ('kundan-silk-thread-bangles', 'Kundan & Silk Thread Bangles Set', 'accessories', 'Bangles', 349, 'ready', 14, 3, 'Hand-wrapped silk thread bangles embellished with sparkling kundan stones and gold bead work.', '/images/kundan-bangles.svg'),
    ('pastel-chenille-flower-bouquet', 'Pastel Chenille Flower Bouquet', 'home-decor', 'Chenille Flowers', 299, 'ready', 9, 2, 'Everlasting fuzzy chenille pipe-cleaner blooms wrapped in boutique kraft paper with a satin ribbon.', '/images/chenille-flowers.svg'),
    ('braided-jute-table-runner', 'Braided Jute Table Runner & Wall Set', 'home-decor', 'Jute Products', 499, 'ready', 6, 4, 'Eco-friendly hand-braided natural jute table runner paired with matching macramé tassel accents.', '/images/jute-runner.svg'),
    ('navy-gold-mandala-canvas', 'Royal Navy & Gold Mandala Canvas', 'home-decor', 'Paintings', 650, 'custom', 3, 5, 'Hand-dotted intricate mandala artwork on stretched cotton canvas with metallic gold highlights.', '/images/mandala-art.svg'),
    ('crochet-utility-pouch-keychain', 'Crochet Utility Pouch & Keychain', 'home-decor', 'Crochet Bags & Pouches', 380, 'ready', 11, 3, 'Thick cotton-yarn handmade crochet zippered pouch paired with a matching daisy bag charm.', '/images/crochet-pouch.svg'),
    ('hand-painted-floral-saree', 'Hand-Painted Floral Cotton-Silk Saree', 'others', 'Sarees', 1850, 'custom', 2, 7, 'Lightweight ivory cotton-silk saree featuring hand-painted botanical motifs and delicate thread highlights.', '/images/handpainted-saree.svg'),
    ('satin-bow-scrunchie-clip-pack', 'Satin Bow, Scrunchie & Hair Clip Pack', 'accessories', 'Hair Clips & Scrunchies', 199, 'ready', 22, 1, 'Anti-breakage satin scrunchie, structured ribbon bow clip, and pearl-trimmed hair pin combo.', '/images/accessories-clips.svg'),
    ('custom-embroidered-kerchief-keychain', 'Custom Embroidered Kerchief & Keychain Set', 'others', 'Custom Embroidery', 249, 'custom', 15, 3, 'Pure cotton handkerchief with hand-embroidered initials/floral vine plus a handmade clay-chenille keychain.', '/images/embroidery-gift.svg')
), added as (
  insert into public.products
    (slug,name,category_id,subcategory,price,product_type,stock_qty,lead_time_days,short_description,status)
  select 'demo-' || s.slug, '[Demo] ' || s.title, c.id, s.subcategory, s.price, s.kind,
         s.qty, s.days, 'College sample only. ' || s.description, 'active'
  from samples s join public.categories c on c.slug='demo-' || s.category_slug and c.is_active
  returning id,slug,name
)
insert into public.product_media (product_id,media_type,media_url,alt_text,display_order)
select a.id,'image',s.image,a.name || ' placeholder',0
from added a join samples s on a.slug='demo-' || s.slug;

-- Validate the actual stored category mapping, images and publication fields.
do $verify$
begin
  if (select count(*) from public.categories) <> 3
    or (select count(*) from public.products) <> 8
    or (select count(*) from public.product_media) <> 8
    or (select count(*) from public.products p
        join public.categories c on c.id=p.category_id
        join public.product_media m on m.product_id=p.id
        join (values
    ('demo-kundan-silk-thread-bangles', 'demo-accessories', '/images/kundan-bangles.svg'),
    ('demo-pastel-chenille-flower-bouquet', 'demo-home-decor', '/images/chenille-flowers.svg'),
    ('demo-braided-jute-table-runner', 'demo-home-decor', '/images/jute-runner.svg'),
    ('demo-navy-gold-mandala-canvas', 'demo-home-decor', '/images/mandala-art.svg'),
    ('demo-crochet-utility-pouch-keychain', 'demo-home-decor', '/images/crochet-pouch.svg'),
    ('demo-hand-painted-floral-saree', 'demo-others', '/images/handpainted-saree.svg'),
    ('demo-satin-bow-scrunchie-clip-pack', 'demo-accessories', '/images/accessories-clips.svg'),
    ('demo-custom-embroidered-kerchief-keychain', 'demo-others', '/images/embroidery-gift.svg')
        ) expected(slug,category,image) on p.slug=expected.slug and c.slug=expected.category
          and m.media_url=expected.image
        where c.is_active and p.status='active' and p.deleted_at is null
          and p.price>0 and p.product_type in ('ready','custom')
          and p.maker_id is null and p.photographer_name is null and p.name like '[Demo] %'
          and m.media_type='image' and m.uploaded_by is null and m.alt_text <> '') <> 8 then
    raise exception 'Catalogue verification failed.';
  end if;
end $verify$;

-- Check the same read role and columns as the preview before allowing commit.
set local role anon;
do $visibility$
begin
  if not row_security_active('public.products') or not row_security_active('public.categories')
     or not row_security_active('public.product_media')
     or (select count(distinct p.id) from public.products p
         join public.categories c on c.id=p.category_id and c.is_active
         join public.product_media m on m.product_id=p.id and m.media_type='image'
         where p.status='active' and p.deleted_at is null) <> 8 then
    raise exception 'Expected eight visible samples under anonymous RLS.';
  end if;
end $visibility$;

select c.name as category,p.name,p.price,p.short_description,p.offer_enabled,p.offer_price,
       p.offer_start_date,p.offer_end_date,m.media_url,m.alt_text,m.display_order
from public.products p join public.categories c on p.category_id=c.id
join public.product_media m on m.product_id=p.id
order by c.name,p.name;
reset role;
-- Only after successful rehearsal and explicit review, replace the next line with COMMIT;
rollback;
