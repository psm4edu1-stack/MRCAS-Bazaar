set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
insert into public.customer_shopping(customer_id,wishlist) values(auth.uid(), array['mine']);
update public.customer_shopping set cart='[]' where customer_id=auth.uid();
do $$ begin if not exists(select from public.customer_shopping where wishlist=array['mine']) then raise exception 'Own wishlist was lost'; end if; end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
do $$ begin if exists(select from public.customer_shopping) then raise exception 'Cross-account read'; end if; update public.customer_shopping set wishlist='{}'; if found then raise exception 'Cross-account update'; end if; end $$;
do $$ begin begin insert into public.customer_shopping(customer_id) values('00000000-0000-0000-0000-000000000001'); raise exception 'Cross-account insert'; exception when insufficient_privilege then null; end; end $$;
do $$ begin if has_table_privilege(current_user,'public.customer_shopping','DELETE') then raise exception 'Unexpected DELETE grant'; end if; end $$;
