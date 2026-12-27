-- Proposal only. Install once inside the reviewed import transaction.
create extension if not exists btree_gist;
create schema bazaar;
revoke all on schema bazaar from public;
grant usage on schema bazaar to authenticated, anon;
set local search_path = bazaar, public, extensions, pg_catalog;

create table bazaar.members (
 legacy_id text primary key,
 owner uuid not null unique references auth.users(id) on delete restrict,
 imported_at timestamptz not null default now()
);
create table bazaar.profiles (
 owner uuid primary key references bazaar.members(owner),
 name text not null, phone text not null
);
create table bazaar.lines (
 owner uuid not null references bazaar.members(owner),
 id text not null, product uuid not null references public.products(id),
 options jsonb not null check(jsonb_typeof(options)='object'),
 qty integer not null check(qty between 1 and 50),
 primary key(owner,id), unique(owner,product,options)
);
create table bazaar.wishes (
 owner uuid not null references bazaar.members(owner),
 product uuid not null references public.products(id),primary key(owner,product)
);
create table bazaar.styling (
 id text primary key, data jsonb not null,
 check ((data->>'id'=id and length(trim(data->>'name'))>0 and jsonb_typeof(data->'isActive')='boolean') is true),
 check ((data->>'startingPrice')::numeric>=0),
 check ((data->>'durationMinutes')::integer>0)
);
create unique index service_name on bazaar.styling(lower(trim(data->>'name')));
create table bazaar.unavailable_dates(id text primary key, day date not null unique, reason text not null);
create table bazaar.design_requests(id text primary key,data jsonb not null check(jsonb_typeof(data)='object'));
create table bazaar.appointments (
 id text primary key, owner uuid references bazaar.members(owner),
 service text not null references bazaar.styling(id), data jsonb not null,
 reference text generated always as (data->>'bookingNumber') stored not null unique,
 status text generated always as (data->>'status') stored not null
 check(status in ('Pending','Confirmed','Completed','Cancelled')),
 starts_at timestamp not null, duration_minutes integer check(duration_minutes>0),
 check ((data->>'id'=id and data->>'serviceId'=service and
 data->>'eventDate'=to_char(starts_at,'YYYY-MM-DD') and data->>'timeSlot'=to_char(starts_at,'HH24:MI')
 and extract(second from starts_at)=0 and length(data->>'whatsappNumber')>0) is true),
 check (duration_minutes is not distinct from (data->>'durationMinutes')::integer),
 exclude using gist (service with =, tsrange(
 case when duration_minutes is null then date_trunc('day',starts_at) else starts_at end,
 case when duration_minutes is null then date_trunc('day',starts_at)+interval '1 day'
 else starts_at+duration_minutes*interval '1 minute' end,'[)') with &&) where (status='Confirmed')
);
create index history on bazaar.appointments(owner,starts_at);
create unique index repeat_phone on bazaar.appointments(service,starts_at,(data->>'whatsappNumber')) where status<>'Cancelled';
create unique index repeat_customer on bazaar.appointments(service,starts_at,owner) where status<>'Cancelled';

do $$
declare t text;
begin
 foreach t in array array['members','profiles','lines','wishes','styling','unavailable_dates','appointments','design_requests'] loop
  execute format('alter table bazaar.%I enable row level security',t);
  execute format('revoke all on bazaar.%I from public,anon,authenticated',t);
  if t in ('profiles','lines','wishes','appointments') then
    execute format('grant select on bazaar.%I to authenticated',t);
    execute format('create policy own on bazaar.%I for select to authenticated using(owner=(select auth.uid()))',t);
  end if;
 end loop;
end $$;
grant update(name,phone) on bazaar.profiles to authenticated;
create policy own_update on bazaar.profiles for update to authenticated
 using(owner=auth.uid()) with check(owner=auth.uid());
grant select on bazaar.styling to anon,authenticated;
create policy published on bazaar.styling for select using(data->'isActive'='true'::jsonb);
-- Only approved fields may enter public service JSON. Keep this schema off PostgREST.
create function bazaar.manager() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.admin_users where id=auth.uid() and is_active and role in ('super_admin','cdft_admin'))
$$;
revoke all on function bazaar.manager() from public,anon;
grant execute on function bazaar.manager() to authenticated;
create policy manage on bazaar.appointments for select to authenticated using(bazaar.manager());
create policy manage_services on bazaar.styling for select to authenticated using(bazaar.manager());

-- All writes through a trusted transaction or a narrow RPC. No customer status grants.
create function bazaar.put_line(line_id text, item uuid, opts jsonb, amount integer, move_saved boolean)
returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); available int;
begin
 perform 1 from bazaar.members where owner=who for update;
 if not found then raise exception 'No mapped account'; end if;
 select stock_qty into available from public.products where id=item and status='active'
 and deleted_at is null and product_type='ready' for share;
 if available is null or amount not between 1 and 50 or
 amount+(select coalesce(sum(qty),0) from bazaar.lines where owner=who and product=item and id<>line_id)>available
 then raise exception 'Unavailable quantity'; end if;
 insert into bazaar.lines values(who,line_id,item,opts,amount)
 on conflict(owner,id) do update set qty=excluded.qty
 where lines.product=excluded.product and lines.options=excluded.options;
 if not found then raise exception 'Line mismatch'; end if;
 if move_saved then
  delete from bazaar.wishes where owner=who and product=item;
  if not found then raise exception 'No saved item'; end if;
 end if;
end $$;
revoke all on function bazaar.put_line(text,uuid,jsonb,integer,boolean) from public,anon;
grant execute on function bazaar.put_line(text,uuid,jsonb,integer,boolean) to authenticated;

create function bazaar.change_status(booking text, next_status text) returns void
language plpgsql security definer set search_path='' as $$
declare a bazaar.appointments; s jsonb; d integer;
begin
 if not bazaar.manager() then raise exception 'Access denied'; end if;
 select * into strict a from bazaar.appointments where id=booking for update;
 select data into strict s from bazaar.styling where id=a.service for update;
 d:=a.duration_minutes;
 if next_status='Confirmed' then
   d:=coalesce(d,(s->>'durationMinutes')::int);
   if s->>'isActive'<>'true' or a.starts_at<=timezone('Asia/Kolkata',now()) or
    exists(select from bazaar.unavailable_dates where day=a.starts_at::date)
    then raise exception 'Unavailable'; end if;
 end if;
 update bazaar.appointments set data=a.data||jsonb_build_object('status',next_status,'durationMinutes',d),
 duration_minutes=d where id=booking;
end $$;
revoke all on function bazaar.change_status(text,text) from public,anon;
grant execute on function bazaar.change_status(text,text) to authenticated;

-- Only the controlled importer can create a mapping after manual proof review.
create function bazaar.link(legacy text, account uuid, expected_email text)
returns void language plpgsql set search_path='' as $$
begin
 if not exists(select from auth.users where id=account and email_confirmed_at is not null
    and lower(trim(email))=lower(trim(expected_email))) or
    exists(select from public.admin_users where id=account) then
   raise exception 'Unverified or privileged mapping';
 end if;
 insert into bazaar.members(legacy_id,owner) values(legacy,account)
 on conflict(legacy_id) do nothing;
 if not exists(select from bazaar.members where legacy_id=legacy and owner=account)
 then raise exception 'Mapping conflict'; end if;
end $$;
revoke all on function bazaar.link(text,uuid,text) from public,authenticated,anon;
