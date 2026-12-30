BEGIN READ ONLY;
SET LOCAL statement_timeout='15s';
DO $$ BEGIN IF current_setting('server_version_num')::integer / 10000 <> 17 OR to_regnamespace('bazaar') IS NOT NULL OR EXISTS(SELECT 1 FROM pg_roles WHERE left(rolname,7)='bazaar_') OR EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='admin_session_active') THEN RAISE EXCEPTION 'Unexpected target'; END IF; END $$;
DO $$ BEGIN IF (SELECT count(*) FROM pg_tables WHERE schemaname='public')<>17 OR (SELECT count(*) FROM public.products)<>17 OR (SELECT count(*) FROM public.categories)<>3 OR (SELECT count(*) FROM public.product_media)<>22 OR (SELECT count(*) FROM public.admin_users)<>1 OR (SELECT count(*) FROM public.admin_users JOIN auth.users USING(id))<>1 OR (SELECT count(*) FROM storage.objects)<>28 OR (SELECT count(*) FROM storage.buckets)<>3 OR NOT EXISTS(SELECT FROM storage.buckets WHERE id='custom-references' AND public=false) THEN RAISE EXCEPTION 'Baseline mismatch'; END IF; END $$;
SELECT has_database_privilege(current_user,current_database(),'CREATE') AS database_create,
 has_schema_privilege(current_user,'public','CREATE') AS public_create,
 (SELECT rolcreaterole FROM pg_roles WHERE rolname=current_user) AS can_create_roles;
ROLLBACK;
