-- Review only. Never run automatically. For an isolated clone first.
-- psql variables stage_json and counts_json are private JSON strings supplied by a trusted operator.
-- Default rehearsal rolls back. No changes to public tables or Supabase Auth.
\set ON_ERROR_STOP on
begin;
create schema bazaar_transfer;
revoke all on schema bazaar_transfer from public, anon, authenticated;
create table bazaar_transfer.records (
 kind text not null check (kind in ('shoppers','shopper_profiles','wishes','cart_lines','styling','appointments','design_requests','unavailable_dates')),
 source_key text not null,
 owner_id uuid references auth.users(id),
 payload jsonb not null check (jsonb_typeof(payload)='object'),
 primary key(kind,source_key),
 check (kind not in ('shoppers','shopper_profiles','wishes','cart_lines') or owner_id is not null)
);
create unique index one_mapping on bazaar_transfer.records(owner_id) where kind='shoppers';
alter table bazaar_transfer.records enable row level security;
revoke all on bazaar_transfer.records from public, anon, authenticated;
-- No client policy on raw staging data. Default deny for all customer roles.
insert into bazaar_transfer.records
select * from jsonb_to_recordset(:'stage_json'::jsonb)
 as t(kind text,source_key text,owner_id uuid,payload jsonb);
create temporary table expected as select key, value::bigint as n from jsonb_each_text(:'counts_json'::jsonb);
do $$
begin
 if exists (select 1 from expected full join
   (select kind as key,count(*) n2 from bazaar_transfer.records group by kind) actual using(key)
   where n is distinct from coalesce(n2,0)) then raise exception 'Count mismatch'; end if;
 if exists (select 1 from bazaar_transfer.records a join auth.users u on u.id=a.owner_id
   where a.kind='shoppers' and (u.email_confirmed_at is null or lower(u.email) is distinct from lower(a.payload->>'email')))
   then raise exception 'Unverified Auth mapping'; end if;
 if exists (select 1 from bazaar_transfer.records r where r.kind<>'shoppers' and r.owner_id is not null
   and not exists(select 1 from bazaar_transfer.records a where a.kind='shoppers' and a.owner_id=r.owner_id and a.source_key=r.payload->>'shopper'))
   then raise exception 'Owner mismatch'; end if;
 if exists (select 1 from bazaar_transfer.records r where r.kind in ('cart_lines','wishes')
   and not exists(select 1 from public.products p where p.id::text=r.payload->>'product'))
   then raise exception 'Product mapping required'; end if;
 if exists (select 1 from bazaar_transfer.records r where r.kind='appointments'
   and not exists(select 1 from bazaar_transfer.records s where s.kind='styling' and s.source_key=r.payload->>'service'))
   then raise exception 'Service mapping required'; end if;
end $$;
-- Only this projection is a candidate for future owner access. No shopper credentials.
create table bazaar_transfer.customer_items (
 owner_id uuid not null references auth.users(id), kind text not null,
 source_key text not null, payload jsonb not null, primary key(owner_id,kind,source_key)
);
alter table bazaar_transfer.customer_items enable row level security;
revoke all on bazaar_transfer.customer_items from public, anon, authenticated;
create policy read_own on bazaar_transfer.customer_items for select to authenticated
 using ((select auth.uid())=owner_id);
insert into bazaar_transfer.customer_items
 select owner_id,kind,source_key,payload-'shopper' from bazaar_transfer.records
 where owner_id is not null and kind in ('shopper_profiles','cart_lines','wishes','appointments');
select kind,count(*) from bazaar_transfer.records group by kind;
rollback;
