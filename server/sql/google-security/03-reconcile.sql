-- PERMANENT. Separate explicit approval required.
-- Release 04594f97ee1a. Run whole file as existing trusted object owner.
-- Includes reviewed core RLS baseline. No customer writes.
BEGIN;
SET LOCAL search_path=pg_catalog;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='20s';
LOCK TABLE bazaar.google_identities,bazaar.google_proofs IN ACCESS EXCLUSIVE MODE;
DO $guard$
BEGIN
 IF current_user<>'postgres' OR current_setting('server_version_num')::int<170000
 OR NOT EXISTS(SELECT FROM pg_proc WHERE oid='bazaar.finish_google_reset(text,text,text)'::regprocedure
   AND proowner=current_user::regrole AND prosecdef AND proconfig=ARRAY['search_path=""']
   AND encode(sha256(convert_to(replace(prosrc,chr(13),''),'UTF8')),'hex')='2abbd9d3852efbb4c45f01b1a1e966844b3143fdd776f546d4fa2a647f0809eb')
 OR (SELECT count(*) FROM pg_class WHERE oid IN ('bazaar.google_identities'::regclass,'bazaar.google_proofs'::regclass)
   AND relowner=current_user::regrole AND relrowsecurity AND NOT relforcerowsecurity)<>2
 OR EXISTS(SELECT FROM pg_roles WHERE rolname IN ('bazaar_google_owner','bazaar_google_reset'))
 OR EXISTS(SELECT FROM pg_policy p WHERE p.polrelid IN ('bazaar.shoppers'::regclass,'bazaar.sessions'::regclass,
   'bazaar.password_resets'::regclass) AND NOT p.polpermissive AND 0=ANY(p.polroles))
 THEN RAISE EXCEPTION 'Ownership, role, policy or function drift. Stop for review.'; END IF;

 IF EXISTS(SELECT FROM pg_policy WHERE polrelid IN ('bazaar.google_identities'::regclass,'bazaar.password_resets'::regclass))
 OR NOT EXISTS(SELECT FROM pg_class WHERE oid='bazaar.password_resets'::regclass AND relrowsecurity AND relowner=current_user::regrole)
 OR (SELECT count(*) FROM pg_policy WHERE polrelid='bazaar.google_proofs'::regclass)<>3
 OR (SELECT count(DISTINCT polcmd) FROM pg_policy WHERE polrelid='bazaar.google_proofs'::regclass
   AND polpermissive AND cardinality(polroles)=1 AND 'bazaar_runtime'::regrole::oid=ANY(polroles)
   AND (polcmd::text,coalesce(pg_get_expr(polqual,polrelid),''),coalesce(pg_get_expr(polwithcheck,polrelid),''))
     IN (('r','true',''),('a','','true'),('d','true','')))<>3
 OR NOT EXISTS(SELECT FROM pg_roles a JOIN pg_auth_members m ON m.member=a.oid
   WHERE a.rolname='bazaar_api_stage' AND a.rolcanlogin AND NOT (a.rolsuper OR a.rolbypassrls OR a.rolcreaterole
   OR a.rolcreatedb OR a.rolreplication OR m.set_option OR m.admin_option)
   AND m.inherit_option AND m.roleid='bazaar_runtime'::regrole)
 OR EXISTS(SELECT FROM pg_auth_members m WHERE m.roleid='bazaar_runtime'::regrole
   AND (m.member NOT IN ('postgres'::regrole,'bazaar_api_stage'::regrole)
   OR (m.member='postgres'::regrole AND (m.set_option OR m.inherit_option))))
 THEN RAISE EXCEPTION 'Expected two missing identity policies, three matching proof policies and isolated runtime. Stop on drift.'; END IF;
END $guard$;
CREATE POLICY google_read ON bazaar.google_identities FOR SELECT TO bazaar_runtime USING (true);
CREATE POLICY google_link ON bazaar.google_identities FOR INSERT TO bazaar_runtime WITH CHECK (true);

-- Only for the confirmed all-seven-disabled, uncustomized preview baseline.
-- Require explicit review of dependencies, grants and restore point. No GRANT to runtime.
LOCK TABLE bazaar.shoppers,bazaar.sessions,bazaar.shopper_profiles,bazaar.cart_lines,bazaar.wishes,
 bazaar.cod_orders,bazaar.appointments IN ACCESS EXCLUSIVE MODE;
DO $core$
DECLARE t record; cmd text;
BEGIN
 FOR t IN SELECT c.* FROM pg_class c WHERE relnamespace='bazaar'::regnamespace
 AND relname IN ('shoppers','sessions','shopper_profiles','cart_lines','wishes','cod_orders','appointments')
 LOOP
   IF t.relkind<>'r' OR t.relowner<>current_user::regrole OR t.relrowsecurity OR t.relforcerowsecurity
   OR EXISTS(SELECT FROM pg_policy WHERE polrelid=t.oid)
   OR EXISTS(SELECT FROM aclexplode(t.relacl) WHERE grantee NOT IN (t.relowner,'bazaar_runtime'::regrole))
   OR EXISTS(SELECT FROM pg_attribute a CROSS JOIN LATERAL aclexplode(a.attacl)
      WHERE a.attrelid=t.oid AND grantee NOT IN (t.relowner,'bazaar_runtime'::regrole))
   OR has_table_privilege('bazaar_runtime',t.oid,'TRUNCATE,TRIGGER')
   OR (t.relname IN ('cod_orders','appointments') AND (has_any_column_privilege('bazaar_runtime',t.oid,'UPDATE,INSERT')
      OR has_table_privilege('bazaar_runtime',t.oid,'DELETE')))
   THEN RAISE EXCEPTION 'Unexpected baseline for %. Stop for a tailored review.',t.relname; END IF;
   FOREACH cmd IN ARRAY CASE t.relname
     WHEN 'sessions' THEN ARRAY['SELECT','INSERT','DELETE']
     WHEN 'wishes' THEN ARRAY['SELECT','INSERT','DELETE']
     WHEN 'cart_lines' THEN ARRAY['SELECT','INSERT','UPDATE','DELETE']
     WHEN 'shoppers' THEN ARRAY['SELECT','INSERT','UPDATE']
     WHEN 'shopper_profiles' THEN ARRAY['SELECT','INSERT','UPDATE']
     ELSE ARRAY['SELECT'] END
   LOOP
     EXECUTE format('CREATE POLICY %I ON bazaar.%I FOR %s TO bazaar_runtime %s',
       'shop_api_'||lower(cmd),t.relname,cmd,
       CASE cmd WHEN 'INSERT' THEN 'WITH CHECK (true)' WHEN 'UPDATE' THEN 'USING (true) WITH CHECK (true)' ELSE 'USING (true)' END);
   END LOOP;
   EXECUTE format('ALTER TABLE bazaar.%I ENABLE ROW LEVEL SECURITY',t.relname);
 END LOOP;
END $core$;

-- Fresh non-login roles only. Temporary SET rights permit ownership transfer.
CREATE ROLE bazaar_google_owner NOLOGIN NOINHERIT;
CREATE ROLE bazaar_google_reset NOLOGIN NOINHERIT;
GRANT bazaar_google_owner,bazaar_google_reset TO CURRENT_USER WITH SET TRUE, INHERIT FALSE;
GRANT USAGE,CREATE ON SCHEMA bazaar TO bazaar_google_owner,bazaar_google_reset;

-- The definer can consume proofs and invalidate sessions, never grant administrator access.
GRANT SELECT(subject,shopper) ON bazaar.google_identities TO bazaar_google_reset;
GRANT SELECT(digest,payload,expires),DELETE ON bazaar.google_proofs TO bazaar_google_reset;
GRANT SELECT(id,email,password_hash),UPDATE(salt,password_hash) ON bazaar.shoppers TO bazaar_google_reset;
GRANT SELECT(shopper),DELETE ON bazaar.sessions,bazaar.password_resets TO bazaar_google_reset;
CREATE POLICY reset_identity_read ON bazaar.google_identities FOR SELECT TO bazaar_google_reset USING (true);
CREATE POLICY reset_proof_read ON bazaar.google_proofs FOR SELECT TO bazaar_google_reset USING (true);
CREATE POLICY reset_proof_delete ON bazaar.google_proofs FOR DELETE TO bazaar_google_reset USING (true);
CREATE POLICY reset_shopper_read ON bazaar.shoppers FOR SELECT TO bazaar_google_reset USING (true);
CREATE POLICY reset_shopper_write ON bazaar.shoppers FOR UPDATE TO bazaar_google_reset USING (true) WITH CHECK (true);
CREATE POLICY reset_session_read ON bazaar.sessions FOR SELECT TO bazaar_google_reset USING (true);
CREATE POLICY reset_session_delete ON bazaar.sessions FOR DELETE TO bazaar_google_reset USING (true);
CREATE POLICY reset_legacy_read ON bazaar.password_resets FOR SELECT TO bazaar_google_reset USING (true);
CREATE POLICY reset_legacy_delete ON bazaar.password_resets FOR DELETE TO bazaar_google_reset USING (true);

ALTER FUNCTION bazaar.finish_google_reset(text,text,text) OWNER TO bazaar_google_reset;
ALTER TABLE bazaar.google_identities OWNER TO bazaar_google_owner;
ALTER TABLE bazaar.google_proofs OWNER TO bazaar_google_owner;
REVOKE CREATE ON SCHEMA bazaar FROM bazaar_google_owner,bazaar_google_reset;
REVOKE bazaar_google_owner,bazaar_google_reset FROM CURRENT_USER;

DO $verify$
BEGIN
 IF EXISTS(SELECT FROM pg_roles r WHERE r.rolname IN ('bazaar_google_owner','bazaar_google_reset')
 AND (r.rolcanlogin OR r.rolsuper OR r.rolbypassrls OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication
 OR has_schema_privilege(r.oid,'bazaar','CREATE')
 OR EXISTS(SELECT FROM pg_auth_members m WHERE m.member=r.oid OR
    (m.roleid=r.oid AND (m.set_option OR m.inherit_option OR m.member<>current_user::regrole)))))
 OR NOT has_function_privilege('bazaar_runtime','bazaar.finish_google_reset(text,text,text)','EXECUTE')
 OR has_column_privilege('bazaar_runtime','bazaar.shoppers','password_hash','UPDATE')
 OR has_column_privilege('bazaar_google_reset','bazaar.shoppers','email','UPDATE')
 OR has_table_privilege('bazaar_google_reset','bazaar.shoppers','DELETE')
 OR EXISTS(SELECT FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role')
   AND has_function_privilege(oid,'bazaar.finish_google_reset(text,text,text)','EXECUTE'))
 THEN RAISE EXCEPTION 'Unexpected role, ACL or privilege after transfer'; END IF;
END $verify$;
-- Run the exact postcheck inside this transaction. Return projected results only on success.
SET LOCAL intervalstyle='postgres';
DO $assessment$
DECLARE items jsonb; blocked text;
BEGIN
  WITH outcomes AS (
WITH refs AS (
 SELECT to_regnamespace('bazaar')::oid ns,
   to_regclass('bazaar.google_identities')::oid gi,
   to_regclass('bazaar.google_proofs')::oid gp,
   to_regclass('bazaar.shoppers')::oid sh,
   to_regprocedure('bazaar.finish_google_reset(text,text,text)')::oid fn,
   to_regrole('bazaar_runtime')::oid rt, to_regrole('bazaar_google_reset')::oid rr, to_regrole('bazaar_google_owner')::oid own
), tabs AS (
 SELECT c.*, pg_get_userbyid(c.relowner) owner_name
 FROM refs r JOIN pg_class c ON c.oid IN (r.gi,r.gp)
), fun AS (
 SELECT p.*,l.lanname,pg_get_userbyid(p.proowner) owner_name,
   encode(sha256(convert_to(replace(p.prosrc,chr(13),''),'UTF8')),'hex') body_sha
 FROM refs r JOIN pg_proc p ON p.oid=r.fn JOIN pg_language l ON l.oid=p.prolang
), cols AS (
 SELECT t.relname::text tbl,a.attnum,a.attname::text col,format_type(a.atttypid,a.atttypmod) typ,
   a.attnotnull nn,coalesce(pg_get_expr(d.adbin,d.adrelid),'') def,
   a.attidentity='' AND a.attgenerated='' AND a.attcollation=ty.typcollation ordinary
 FROM tabs t JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum>0 AND NOT a.attisdropped
 JOIN pg_type ty ON ty.oid=a.atttypid
 LEFT JOIN pg_attrdef d ON d.adrelid=t.oid AND d.adnum=a.attnum
), expected_cols(tbl,pos,col,typ,def) AS (VALUES
 ('google_identities',1,'subject','text',''),('google_identities',2,'shopper','text',''),
 ('google_proofs',1,'digest','text',''),('google_proofs',2,'payload','jsonb',''),
 ('google_proofs',3,'expires','timestamp with time zone',$d$(clock_timestamp() + '00:05:00'::interval)$d$)
), keys AS (
 SELECT c.*,pg_get_constraintdef(c.oid) description,pg_get_expr(c.conbin,c.conrelid) expr
 FROM pg_constraint c JOIN tabs t ON t.oid=c.conrelid WHERE c.contype<>'n'
), idx AS (
 SELECT i.*,pg_get_indexdef(i.indexrelid) description,
   i.indisvalid AND i.indisready AND i.indislive AND i.indimmediate
   AND i.indpred IS NULL AND i.indexprs IS NULL AND i.indnatts=1
   AND am.amname='btree' AND op.opcdefault AND i.indcollation[0]=a.attcollation AS ok
 FROM pg_index i JOIN tabs t ON t.oid=i.indrelid
 JOIN pg_class ic ON ic.oid=i.indexrelid JOIN pg_am am ON am.oid=ic.relam
 LEFT JOIN pg_opclass op ON op.oid=i.indclass[0]
 LEFT JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum=i.indkey[0]
), policies AS (
 SELECT t.relname::text tbl,p.polcmd::text cmd,p.polpermissive AND cardinality(p.polroles)=1 AS scoped, CASE WHEN r.rt=ANY(p.polroles) THEN 'runtime' WHEN r.rr=ANY(p.polroles) THEN 'reset' ELSE 'other' END audience,
   coalesce(pg_get_expr(p.polqual,p.polrelid),'') qualifier,
   coalesce(pg_get_expr(p.polwithcheck,p.polrelid),'') check_expr
 FROM pg_policy p JOIN tabs t ON t.oid=p.polrelid CROSS JOIN refs r
), expected_policy(tbl,cmd,qualifier,check_expr,audience) AS (VALUES
 ('google_identities','r','true','','runtime'),('google_identities','a','','true','runtime'),
 ('google_proofs','r','true','','runtime'),('google_proofs','a','','true','runtime'),('google_proofs','d','true','','runtime'),
 ('google_identities','r','true','','reset'),('google_proofs','r','true','','reset'),('google_proofs','d','true','','reset')
), exposed AS (
 SELECT oid,rolname FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role')
), grants AS (
 SELECT t.relname::text obj,t.relowner owner_id,ac.* FROM tabs t
 CROSS JOIN LATERAL aclexplode(coalesce(t.relacl,acldefault('r',t.relowner))) ac
 UNION ALL
 SELECT t.relname||'.'||a.attname,t.relowner,ac.* FROM tabs t JOIN pg_attribute a ON a.attrelid=t.oid
 CROSS JOIN LATERAL aclexplode(a.attacl) ac
 UNION ALL
 SELECT f.proname::text,f.proowner,ac.* FROM fun f
 CROSS JOIN LATERAL aclexplode(coalesce(f.proacl,acldefault('f',f.proowner))) ac
), actors AS (
 SELECT a.* FROM pg_roles a CROSS JOIN refs r
 WHERE a.oid=r.rt OR a.rolname='bazaar_api_stage' OR (a.rolcanlogin AND a.rolname<>'postgres' AND EXISTS (
    SELECT FROM pg_auth_members m WHERE m.member=a.oid AND m.roleid=r.rt))
), checks(label,ok,detail) AS (
 SELECT '01 Objects and role',ns IS NOT NULL AND gi IS NOT NULL AND gp IS NOT NULL AND fn IS NOT NULL AND rt IS NOT NULL,
   'Both tables, exact reset signature, private schema and bazaar_runtime' FROM refs
 UNION ALL SELECT '02 Table properties',count(*)=2 AND bool_and(relkind='r' AND relpersistence='p'
   AND relrowsecurity AND NOT relforcerowsecurity AND NOT relispartition AND NOT relhassubclass),
   string_agg(format('%s RLS=%s force=%s',relname,relrowsecurity,relforcerowsecurity),'; ') FROM tabs
 UNION ALL SELECT '03 Column contract',count(*)=5 AND count(*) FILTER(WHERE nn AND ordinary AND pos=attnum)=5,
   (SELECT string_agg(format('%s.%s %s %s',tbl,col,typ,def),'; ' ORDER BY tbl,attnum) FROM cols)
 FROM expected_cols FULL JOIN cols USING(tbl,col,typ,def)
 UNION ALL SELECT '04 Keys and checks', (SELECT count(*)=6 AND bool_and(convalidated AND NOT condeferrable) FROM keys)
 AND EXISTS(SELECT FROM keys WHERE conrelid=gi AND contype='p' AND conkey=ARRAY[1]::smallint[])
 AND EXISTS(SELECT FROM keys WHERE conrelid=gi AND contype='u' AND conkey=ARRAY[2]::smallint[])
 AND EXISTS(SELECT FROM keys WHERE conrelid=gi AND contype='f' AND conkey=ARRAY[2]::smallint[]
    AND confrelid=sh AND confkey=ARRAY[1]::smallint[] AND confdeltype='a' AND confupdtype='a')
 AND EXISTS(SELECT FROM keys WHERE conrelid=gp AND contype='p' AND conkey=ARRAY[1]::smallint[])
 AND EXISTS(SELECT FROM keys WHERE conrelid=gp AND contype='c' AND expr='(length(digest) = 43)')
 AND EXISTS(SELECT FROM keys WHERE conrelid=gp AND contype='c' AND expr=$c$(jsonb_typeof(payload) = 'object'::text)$c$),
 (SELECT string_agg(description,'; ') FROM keys) FROM refs
 UNION ALL SELECT '05 Indexes', (SELECT count(*)=4 AND bool_and(ok) FROM idx)
 AND EXISTS(SELECT FROM idx WHERE indrelid=gp AND indkey[0]=3 AND NOT indisunique)
 AND (SELECT count(*)=3 FROM keys k JOIN idx i ON i.indexrelid=k.conindid WHERE k.contype IN ('p','u') AND i.indisunique),
 (SELECT string_agg(description,'; ') FROM idx) FROM refs
 UNION ALL SELECT '06 RLS policy scope',count(*)=8 AND count(*) FILTER(WHERE scoped)=8,
 'Five runtime policies and three scoped definer policies'
 FROM policies FULL JOIN expected_policy USING(tbl,cmd,qualifier,check_expr,audience)
 UNION ALL SELECT '07 Triggers and rules',
 NOT EXISTS(SELECT FROM pg_trigger WHERE tgrelid IN (gi,gp) AND (NOT tgisinternal OR tgenabled NOT IN ('O','A')))
 AND NOT EXISTS(SELECT FROM pg_rewrite WHERE ev_class IN (gi,gp)),
 'No user triggers or rules, internal triggers enabled' FROM refs
 UNION ALL SELECT '08 Reset signature and security', (SELECT count(*)=1 FROM pg_proc WHERE pronamespace=ns AND proname='finish_google_reset')
 AND EXISTS(SELECT FROM fun WHERE prokind='f' AND lanname='plpgsql' AND prorettype='boolean'::regtype
 AND NOT proretset AND prosecdef AND NOT proleakproof AND NOT proisstrict AND provolatile='v'
 AND proparallel='u' AND pronargdefaults=0 AND proargnames=ARRAY['ticket','new_salt','new_hash']
 AND proconfig=ARRAY['search_path=""']),
 'Exact single overload, SECURITY DEFINER, empty search_path, volatile, boolean' FROM refs
 UNION ALL SELECT '09 Function body SHA-256',
 (SELECT body_sha='2abbd9d3852efbb4c45f01b1a1e966844b3143fdd776f546d4fa2a647f0809eb' FROM fun),
 (SELECT body_sha FROM fun) FROM refs
 UNION ALL SELECT '10 Ownership isolation',
 (SELECT count(*)=2 AND bool_and(relowner=own) FROM tabs)
 AND (SELECT proowner=rr FROM fun)
 AND (SELECT count(*)=2 AND bool_and(NOT (a.rolcanlogin OR a.rolsuper OR a.rolbypassrls OR a.rolcreaterole
    OR a.rolcreatedb OR a.rolreplication OR has_schema_privilege(a.oid,ns,'CREATE'))
    AND has_schema_privilege(a.oid,ns,'USAGE')) FROM pg_roles a WHERE a.oid IN (own,rr))
 AND NOT EXISTS(SELECT FROM pg_auth_members m WHERE m.member IN (own,rr)
    OR (m.roleid IN (own,rr) AND (m.inherit_option OR m.set_option OR m.member<>'postgres'::regrole))),
 (SELECT string_agg(relname||'='||owner_name,', ') FROM tabs)||', function='||(SELECT owner_name FROM fun) FROM refs
 UNION ALL SELECT '11 Recovery owner privileges',rr IS NOT NULL AND
 has_column_privilege(rr,sh,'salt','UPDATE') AND has_column_privilege(rr,sh,'password_hash','UPDATE')
 AND NOT has_column_privilege(rr,sh,'email','UPDATE') AND NOT has_column_privilege(rr,sh,'id','UPDATE')
 AND NOT has_table_privilege(rr,sh,'DELETE,INSERT') AND NOT has_any_column_privilege(rr,gi,'UPDATE,INSERT')
 AND NOT has_any_column_privilege(rr,gp,'INSERT,UPDATE') AND has_table_privilege(rr,gp,'DELETE')
 AND (SELECT bool_and(has_column_privilege(rr,sh,col,'SELECT')) FROM unnest(ARRAY['id','email','password_hash']) col)
 AND (SELECT bool_and(has_column_privilege(rr,gp,col,'SELECT')) FROM unnest(ARRAY['digest','payload','expires']) col)
 AND has_column_privilege(rr,gi,'subject','SELECT') AND has_column_privilege(rr,gi,'shopper','SELECT')
 AND (SELECT count(*)=2 AND bool_and(has_table_privilege(rr,c.oid,'DELETE')
 AND has_column_privilege(rr,c.oid,'shopper','SELECT') AND NOT has_any_column_privilege(rr,c.oid,'INSERT,UPDATE'))
 FROM pg_class c WHERE c.relnamespace=ns AND c.relname IN ('sessions','password_resets'))
 AND NOT EXISTS(SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname IN ('auth','vault') AND c.relkind IN ('r','p','v','m','f')
 AND has_schema_privilege(rr,n.oid,'USAGE') AND has_any_column_privilege(rr,c.oid,'SELECT,INSERT,UPDATE'))
 AND (SELECT count(*)=6 AND bool_and(polpermissive AND cardinality(polroles)=1
 AND pg_get_expr(polqual,polrelid)='true' AND
 CASE WHEN polcmd='w' THEN coalesce(pg_get_expr(polwithcheck,polrelid),'')='true' ELSE polwithcheck IS NULL END)
 FROM pg_policy p JOIN pg_class c ON c.oid=p.polrelid
 WHERE c.relnamespace=ns AND rr=ANY(polroles) AND
 ((c.relname='shoppers' AND polcmd IN ('r','w')) OR (c.relname IN ('sessions','password_resets') AND polcmd IN ('r','d'))))
 AND NOT EXISTS(SELECT FROM pg_policy p JOIN pg_class c ON c.oid=p.polrelid WHERE c.relnamespace=ns
 AND c.relname IN ('shoppers','sessions','password_resets') AND NOT polpermissive AND 0=ANY(polroles)),
 'Dedicated recovery grants and RLS. Verify functional behavior on isolated fixtures.' FROM refs
 UNION ALL SELECT '12 Direct grants',NOT EXISTS(SELECT FROM grants WHERE grantee<>owner_id AND
   (is_grantable OR NOT ((grantee=rr AND (
      (obj='google_proofs' AND privilege_type='DELETE') OR
      (privilege_type='SELECT' AND obj IN ('google_identities.subject','google_identities.shopper','google_proofs.digest','google_proofs.payload','google_proofs.expires'))))
     OR (grantee=rt AND (
    (obj='google_identities' AND privilege_type IN ('SELECT','INSERT')) OR
    (obj='google_proofs' AND privilege_type IN ('SELECT','DELETE')) OR
    (obj IN ('google_proofs.digest','google_proofs.payload') AND privilege_type='INSERT') OR
    (obj='finish_google_reset' AND privilege_type='EXECUTE')))))),
 (SELECT string_agg(obj||' '||privilege_type||' to '||CASE WHEN grantee=0 THEN 'PUBLIC' ELSE pg_get_userbyid(grantee) END,', ')
 FROM grants WHERE grantee<>owner_id) FROM refs
 UNION ALL SELECT '13 Public and Supabase roles', (SELECT count(*)=3 FROM exposed)
 AND NOT EXISTS(SELECT FROM pg_namespace n CROSS JOIN LATERAL aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) ac
    WHERE n.oid=ns AND ac.grantee=0)
 AND NOT EXISTS(SELECT FROM exposed e WHERE has_schema_privilege(e.oid,ns,'USAGE,CREATE')
    OR has_function_privilege(e.oid,fn,'EXECUTE') OR pg_has_role(e.oid,rt,'MEMBER')
    OR EXISTS(SELECT FROM tabs t WHERE has_any_column_privilege(e.oid,t.oid,'SELECT,INSERT,UPDATE,REFERENCES')
       OR has_table_privilege(e.oid,t.oid,'DELETE,TRUNCATE,TRIGGER'))),
 'PUBLIC, anon, authenticated and service_role must have no access' FROM refs
 UNION ALL SELECT '14 Runtime group',EXISTS(SELECT FROM actors a WHERE a.oid=rt AND NOT a.rolcanlogin)
 AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member=rt),
 'Expected a dedicated NOLOGIN group without inherited roles' FROM refs
 UNION ALL SELECT '15 Effective access: '||a.rolname,
 NOT (a.rolsuper OR a.rolbypassrls OR a.rolcreaterole OR a.rolcreatedb OR a.rolreplication)
 AND pg_has_role(a.oid,rt,'USAGE') AND has_schema_privilege(a.oid,ns,'USAGE')
 AND NOT has_schema_privilege(a.oid,ns,'CREATE')
 AND NOT EXISTS(SELECT FROM pg_auth_members m WHERE m.member=a.oid AND (m.roleid<>rt OR m.admin_option OR coalesce((to_jsonb(m)->>'set_option')::boolean,true)))
 AND has_table_privilege(a.oid,gi,'SELECT') AND has_table_privilege(a.oid,gi,'INSERT')
 AND NOT has_table_privilege(a.oid,gi,'DELETE')
 AND has_table_privilege(a.oid,gp,'SELECT') AND has_table_privilege(a.oid,gp,'DELETE')
 AND has_column_privilege(a.oid,gp,'digest','INSERT') AND has_column_privilege(a.oid,gp,'payload','INSERT')
 AND NOT has_column_privilege(a.oid,gp,'expires','INSERT')
 AND NOT EXISTS(SELECT FROM tabs t WHERE has_any_column_privilege(a.oid,t.oid,'UPDATE,REFERENCES')
 OR has_table_privilege(a.oid,t.oid,'TRUNCATE,TRIGGER'))
 AND has_function_privilege(a.oid,fn,'EXECUTE')
 AND has_table_privilege(a.oid,sh,'SELECT') AND has_table_privilege(a.oid,sh,'INSERT')
 AND has_column_privilege(a.oid,sh,'id','UPDATE')
 AND NOT has_column_privilege(a.oid,sh,'salt','UPDATE') AND NOT has_column_privilege(a.oid,sh,'password_hash','UPDATE')
 AND NOT has_column_privilege(a.oid,sh,'email','UPDATE') AND NOT has_table_privilege(a.oid,sh,'DELETE')
 AND (SELECT count(*)=2 AND bool_and(has_table_privilege(a.oid,c.oid,'INSERT') AND has_table_privilege(a.oid,c.oid,'SELECT')
    AND (c.relname<>'sessions' OR has_table_privilege(a.oid,c.oid,'DELETE')))
    FROM pg_class c WHERE c.relnamespace=ns AND c.relname IN ('sessions','shopper_profiles'))
 AND NOT EXISTS(SELECT FROM pg_class c WHERE c.relnamespace=ns AND c.relname IN ('cod_orders','appointments','password_resets')
   AND (has_any_column_privilege(a.oid,c.oid,'INSERT,UPDATE') OR has_table_privilege(a.oid,c.oid,'DELETE')))
 AND NOT EXISTS(SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
   WHERE n.nspname IN ('auth','vault') AND c.relkind IN ('r','p','v','m','f')
   AND has_schema_privilege(a.oid,n.oid,'USAGE') AND has_any_column_privilege(a.oid,c.oid,'SELECT,INSERT,UPDATE')),
 CASE WHEN a.rolcanlogin THEN 'Candidate login. Match privately against the Hostinger login.' ELSE 'Group permissions' END
 FROM actors a CROSS JOIN refs
 UNION ALL SELECT '16 Shopper dependency columns',
 (SELECT count(*)=4 FROM pg_attribute WHERE attrelid=sh AND attnotnull AND NOT attisdropped AND atttypid='text'::regtype
 AND (attnum,attname::text) IN ((1,'id'),(2,'email'),(3,'salt'),(4,'password_hash')))
 AND EXISTS(SELECT FROM pg_constraint WHERE conrelid=sh AND contype='p' AND conkey=ARRAY[1]::smallint[])
 AND EXISTS(SELECT FROM pg_constraint WHERE conrelid=sh AND contype='u' AND conkey=ARRAY[2]::smallint[])
 AND (SELECT count(*)=6 FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid
 WHERE c.relnamespace=ns AND NOT a.attisdropped AND
 (c.relname::text,a.attnum,a.attname::text,format_type(a.atttypid,a.atttypmod)) IN (
 ('sessions',1,'digest','text'),('sessions',2,'shopper','text'),('sessions',3,'expires','bigint'),
 ('shopper_profiles',1,'shopper','text'),('shopper_profiles',2,'name','text'),('shopper_profiles',3,'phone','text')))
 AND (SELECT count(*)=7 FROM pg_class WHERE relnamespace=ns AND relkind='r'
 AND relname IN ('shoppers','sessions','shopper_profiles','cart_lines','wishes','cod_orders','appointments')),
 'Release column order, shopper keys and seven core relations' FROM refs
 UNION ALL SELECT '17 Server version', current_setting('server_version_num')::int>=160000,
 'Release runtimeProbe requires pg_auth_members.set_option (PostgreSQL 16+). Server: '||current_setting('server_version')
 UNION ALL SELECT '17b Core RLS: '||a.rolname,
 (SELECT count(*)=7 AND bool_and(c.relrowsecurity AND NOT a.rolsuper AND NOT a.rolbypassrls
 AND (c.relforcerowsecurity OR NOT pg_has_role(a.oid,c.relowner,'USAGE')))
 FROM pg_class c WHERE c.relnamespace=r.ns AND c.relname IN
 ('shoppers','sessions','shopper_profiles','cart_lines','wishes','cod_orders','appointments')),
 'Must also confirm 7/7 row_security_active on the actual TLS connection.' FROM actors a CROSS JOIN refs r
 UNION ALL SELECT '17c Expected shop login',EXISTS(SELECT FROM actors WHERE rolcanlogin AND rolname='bazaar_api_stage')
 AND NOT EXISTS(SELECT FROM pg_auth_members WHERE roleid=rt AND member='postgres'::regrole AND (inherit_option OR set_option)),
 'Require bazaar_api_stage plus no runtime inheritance or SET by postgres.' FROM refs
 UNION ALL SELECT '17d Core policy coverage', (SELECT count(*)=18 AND count(DISTINCT (c.oid,p.polcmd))=18
 AND bool_and(p.polpermissive AND cardinality(p.polroles)=1 AND rt=ANY(p.polroles)
   AND coalesce(pg_get_expr(p.polqual,p.polrelid),'')=CASE WHEN polcmd='a' THEN '' ELSE 'true' END
   AND coalesce(pg_get_expr(p.polwithcheck,p.polrelid),'')=CASE WHEN polcmd IN ('a','w') THEN 'true' ELSE '' END
   AND (p.polcmd='r' OR (c.relname IN ('shoppers','shopper_profiles') AND polcmd IN ('a','w'))
   OR (c.relname IN ('sessions','wishes') AND polcmd IN ('a','d'))
   OR (c.relname='cart_lines' AND polcmd IN ('a','w','d'))))
 FROM pg_policy p JOIN pg_class c ON c.oid=p.polrelid WHERE c.relnamespace=ns
 AND c.relname IN ('shoppers','sessions','cart_lines','wishes','cod_orders','appointments','shopper_profiles')
 AND NOT (rr=ANY(polroles) AND cardinality(polroles)=1)),
 '18 command-specific runtime policies, no order or booking writes.' FROM refs
), report AS (
 SELECT label,CASE WHEN ok IS TRUE THEN 'PASS' ELSE 'BLOCK' END status,coalesce(detail,'Missing or unavailable metadata') detail FROM checks
 UNION ALL SELECT '17e postgres membership','REVIEW',
 'Privileged migrator only. Check membership options in 01-diagnose and prove runtime identity separately. Never use postgres in Hostinger.'
 UNION ALL SELECT '18 Owner trust','REVIEW',
 format('Schema owner=%s. Function owner=%s, login=%s, superuser=%s, bypassrls=%s. Confirm approved migrator and control of credentials.',
 pg_get_userbyid(n.nspowner),a.rolname,a.rolcanlogin,a.rolsuper,a.rolbypassrls)
 FROM refs r JOIN pg_namespace n ON n.oid=r.ns CROSS JOIN fun f JOIN pg_roles a ON a.oid=f.proowner
 UNION ALL SELECT '19 Actual connection','REVIEW',
 format('Direct candidate logins=%s. Verify runtime TLS, effective RLS and readiness using actual restricted login. Verify bazaar is not exposed by the Data API.',
 (SELECT count(*) FROM actors WHERE rolcanlogin))
 UNION ALL SELECT '20 Profile restrictions','REVIEW',
 'Confirm empty contact phone permitted. Check constraints on shoppers and shopper_profiles: '||
 (SELECT count(*)::text FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid
 WHERE c.relnamespace=ns AND c.relname IN ('shoppers','shopper_profiles') AND k.contype='c') FROM refs
 UNION ALL SELECT '21 Runtime RLS: '||a.rolname,'REVIEW',
 format('Core tables with RLS enabled and no ownership bypass: %s/7. Expect 7. Run the runtime check with this login only if it is the configured shop login.',
 (SELECT count(*) FROM pg_class c WHERE c.relnamespace=r.ns AND c.relrowsecurity
 AND (c.relforcerowsecurity OR NOT pg_has_role(a.oid,c.relowner,'USAGE'))
 AND c.relname IN ('shoppers','sessions','shopper_profiles','cart_lines','wishes','cod_orders','appointments')))
 FROM actors a CROSS JOIN refs r WHERE a.rolcanlogin
)
SELECT * FROM (
 SELECT '00 Release 04594f97ee1a' AS label,
 CASE WHEN count(*) FILTER (WHERE status='BLOCK')>0 THEN 'BLOCK' ELSE 'REVIEW' END AS status,
 format('%s passed, %s blocked. Manual review always required. No deployment authorized.',
 count(*) FILTER (WHERE status='PASS'),count(*) FILTER (WHERE status='BLOCK')) AS detail FROM report
 UNION ALL SELECT * FROM report
) results ORDER BY label
  )
  SELECT jsonb_agg(to_jsonb(o) ORDER BY label),
    string_agg(label,', ') FILTER (WHERE status='BLOCK') INTO items,blocked FROM outcomes o;
  IF blocked IS NOT NULL THEN RAISE EXCEPTION 'Security postcheck blocked: %',blocked; END IF;
  PERFORM set_config('mrcas.google_postcheck',items::text,true);
END $assessment$;
SELECT * FROM jsonb_to_recordset(current_setting('mrcas.google_postcheck')::jsonb)
 AS result(label text,status text,detail text) ORDER BY label;
COMMIT;
