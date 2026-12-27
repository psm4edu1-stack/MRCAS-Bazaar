-- Read-only inspection. Run in the staging SQL Editor. No row data or keys printed.
begin read only;
select c.relname, c.relrowsecurity as rls,
  has_any_column_privilege('anon', c.oid, 'SELECT') as anon_reads,
  has_any_column_privilege('authenticated', c.oid, 'SELECT') as signed_in_reads,
  exists (
    select from (values ('anon'), ('authenticated')) as roles(r)
    where has_any_column_privilege(r::name,c.oid,'INSERT,UPDATE')
       or has_table_privilege(r::name,c.oid,'DELETE,TRUNCATE')
  ) as app_writes
from pg_class c where c.relnamespace='public'::regnamespace and c.relkind in ('r','p','v','m')
order by 1;
select tablename, policyname, roles, cmd, qual, with_check from pg_policies
where schemaname='public' or (schemaname='storage' and tablename='objects');
select p.oid::regprocedure as routine,
  has_function_privilege('anon',p.oid,'execute') as anon_exec,
  has_function_privilege('authenticated',p.oid,'execute') as signed_in_exec
from pg_proc p where p.pronamespace='public'::regnamespace
and (p.prosecdef or proname in ('reserve_catalogue_stock','save_catalogue_product'));
select id,public,file_size_limit,allowed_mime_types from storage.buckets;
rollback;
