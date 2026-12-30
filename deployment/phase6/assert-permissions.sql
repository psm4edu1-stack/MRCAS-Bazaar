-- Inspect effective permissions after removing temporary memberships.
DO $check$
DECLARE
  r text;
  f record;
BEGIN
  FOR f IN SELECT * FROM (VALUES
    ('bazaar.sync_inventory_metadata(text,text,integer,numeric,boolean,numeric,date,date,text,text,timestamptz,text[],text[])'::regprocedure,'bazaar_owner','bazaar_catalog_sync'),
    ('bazaar.set_inventory_physical_stock(text,integer)'::regprocedure,'bazaar_owner','bazaar_admin_stock')
  ) AS expected(fn,owner_name,caller) LOOP
    IF NOT EXISTS (SELECT FROM pg_proc p WHERE p.oid=f.fn AND p.proowner=f.owner_name::regrole AND p.prosecdef)
       OR EXISTS (SELECT FROM pg_proc p, LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
                  WHERE p.oid=f.fn AND (a.grantee NOT IN (p.proowner,f.caller::regrole) OR (a.grantee<>p.proowner AND a.is_grantable)))
    THEN RAISE EXCEPTION 'Unexpected owner or ACL for %',f.fn; END IF;
    FOREACH r IN ARRAY ARRAY['bazaar_owner','bazaar_runtime','bazaar_catalog_sync','bazaar_admin_stock','anon','authenticated','service_role'] LOOP
      IF has_function_privilege(r,f.fn,'EXECUTE') IS DISTINCT FROM (r IN (f.owner_name,f.caller))
         OR (r=f.caller AND NOT has_schema_privilege(r,(SELECT pronamespace FROM pg_proc WHERE oid=f.fn),'USAGE'))
      THEN RAISE EXCEPTION 'Incorrect execution privileges for % on %',r,f.fn; END IF;
    END LOOP;
  END LOOP;
  IF has_schema_privilege('bazaar_owner','bazaar','CREATE')
     OR EXISTS (SELECT FROM pg_roles WHERE rolname='bazaar_session_reader')
     OR EXISTS (SELECT FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='admin_session_active')
     -- PG17 grants CREATEROLE creators ADMIN only via the bootstrap superuser.
     -- Accept only that exact grant, never a surviving SET or INHERIT grant.
     OR EXISTS (SELECT FROM pg_auth_members m JOIN pg_roles b ON b.oid=m.roleid
                WHERE left(b.rolname,7)='bazaar_' AND
                  (m.member<>current_user::regrole OR m.grantor<>10 OR NOT m.admin_option
                   OR m.set_option OR m.inherit_option))
     OR EXISTS (SELECT FROM pg_roles b WHERE left(b.rolname,7)='bazaar_' AND
                (b.rolcanlogin OR b.rolsuper OR b.rolbypassrls OR b.rolcreaterole OR b.rolcreatedb OR b.rolreplication
                 OR (NOT (SELECT rolsuper FROM pg_roles WHERE rolname=current_user)
                     AND (pg_has_role(current_user,b.oid,'SET') OR pg_has_role(current_user,b.oid,'USAGE')))))
  THEN RAISE EXCEPTION 'Unexpected role, RPC or temporary privileges'; END IF;
  FOR r IN SELECT rolname FROM pg_roles WHERE left(rolname,7)='bazaar_' LOOP
    IF has_schema_privilege(r,'auth','CREATE')
       OR EXISTS (SELECT FROM pg_class WHERE relnamespace='auth'::regnamespace AND relkind IN ('r','p')
                  AND (has_any_column_privilege(r,oid,'SELECT,INSERT,UPDATE,REFERENCES')
                       OR has_table_privilege(r,oid,'DELETE,TRUNCATE,TRIGGER')))
    THEN RAISE EXCEPTION 'Unexpected managed access for %',r; END IF;
  END LOOP;
END $check$;
