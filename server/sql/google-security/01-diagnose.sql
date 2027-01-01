-- PostgreSQL 17. Run all. No customer data or authentication tokens.
BEGIN READ ONLY;
SET LOCAL search_path=pg_catalog;
SET LOCAL statement_timeout='12s';
WITH rt AS (SELECT 'bazaar_runtime'::regrole::oid AS id),
actors AS (
 SELECT a.*,m.admin_option,m.inherit_option,m.set_option FROM pg_roles a CROSS JOIN rt
 LEFT JOIN pg_auth_members m ON m.member=a.oid AND m.roleid=rt.id
 WHERE a.oid=rt.id OR m.member IS NOT NULL OR a.rolname IN ('postgres','bazaar_api_stage')
), objects AS (
 SELECT c.* FROM pg_class c WHERE relnamespace='bazaar'::regnamespace
 AND relname IN ('google_identities','google_proofs','shoppers','shopper_profiles','sessions',
 'cart_lines','wishes','appointments','cod_orders','password_resets')
), expected(tbl,cmd,q,w) AS (VALUES
 ('google_identities','r','true',''),('google_identities','a','','true'),
 ('google_proofs','r','true',''),('google_proofs','a','','true'),('google_proofs','d','true','')
), actual AS (
 SELECT c.relname::text tbl,polname,polcmd::text cmd,polpermissive,
 ARRAY(SELECT CASE WHEN x=0 THEN 'PUBLIC' ELSE pg_get_userbyid(x)::text END FROM unnest(polroles) x ORDER BY x) roles,
 cardinality(polroles)=1 AND (SELECT id FROM rt)=ANY(polroles) scoped,
 coalesce(pg_get_expr(polqual,polrelid),'') q,coalesce(pg_get_expr(polwithcheck,polrelid),'') w
 FROM pg_policy JOIN objects c ON c.oid=polrelid
), diffs AS (
 SELECT coalesce(e.tbl,a.tbl) tbl,coalesce(e.cmd,a.cmd) cmd,a.polname,
 CASE WHEN a.tbl IS NULL THEN 'MISSING' WHEN e.tbl IS NULL THEN 'EXTRA COMMAND'
 WHEN NOT a.polpermissive THEN 'RESTRICTIVE' WHEN NOT scoped THEN 'ROLE MISMATCH'
 WHEN a.q<>e.q OR a.w<>e.w THEN 'PREDICATE MISMATCH'
 WHEN count(*) OVER(PARTITION BY a.tbl,a.cmd)>1 THEN 'MULTIPLE' ELSE 'MATCH' END finding,
 jsonb_build_object('actual',to_jsonb(a),'expected',to_jsonb(e),'target','permissive, bazaar_runtime only') details
 FROM expected e FULL JOIN (SELECT * FROM actual WHERE tbl IN ('google_identities','google_proofs')) a USING(tbl,cmd)
), report AS (
 SELECT '01 Google policies before repair' section,tbl||' / '||cmd item,finding,details FROM diffs
 UNION ALL SELECT '02 Membership',rolname,
 CASE WHEN rolname='postgres' THEN 'MIGRATOR ONLY' WHEN rolcanlogin THEN 'VERIFY LOGIN' ELSE 'GROUP' END,
 jsonb_build_object('login',rolcanlogin,'super',rolsuper,'bypass',rolbypassrls,'create_role',rolcreaterole,
 'admin',admin_option,'inherit',inherit_option,'set',set_option,'inherits_runtime',pg_has_role(oid,rt.id,'USAGE'))
 FROM actors CROSS JOIN rt
 UNION ALL SELECT '03 Per-table RLS',c.relname||' / '||a.rolname,
 CASE WHEN NOT c.relrowsecurity THEN 'RLS DISABLED'
 WHEN a.rolsuper OR a.rolbypassrls THEN 'ROLE BYPASS'
 WHEN NOT c.relforcerowsecurity AND pg_has_role(a.oid,c.relowner,'USAGE') THEN 'OWNER EXEMPT'
 ELSE 'RLS APPLIES - CHECK POLICIES' END,
 jsonb_build_object('enabled',c.relrowsecurity,'forced',c.relforcerowsecurity,'owner',pg_get_userbyid(c.relowner),
 'owner_rights',pg_has_role(a.oid,c.relowner,'USAGE'),'policies',(SELECT count(*) FROM actual p WHERE p.tbl=c.relname))
 FROM actors a CROSS JOIN objects c
 UNION ALL SELECT '04 Other policies',tbl,polname,to_jsonb(a) FROM actual a WHERE tbl NOT IN ('google_identities','google_proofs')
 UNION ALL SELECT '05 Profile and shopper checks',c.relname,k.conname,jsonb_build_object('constraint',pg_get_constraintdef(k.oid))
 FROM objects c JOIN pg_constraint k ON k.conrelid=c.oid WHERE k.contype='c' AND c.relname IN ('shoppers','shopper_profiles')
 UNION ALL SELECT '06 Function owner',p.proname,a.rolname,jsonb_build_object('bypass',a.rolbypassrls,
 'security_definer',p.prosecdef,'login',a.rolcanlogin,'search_path_locked',p.proconfig=ARRAY['search_path=""'])
 FROM pg_proc p JOIN pg_roles a ON a.oid=p.proowner WHERE p.oid='bazaar.finish_google_reset(text,text,text)'::regprocedure
 UNION ALL SELECT '07 Table ACL review',c.relname,CASE WHEN g.grantee=0 THEN 'PUBLIC' ELSE pg_get_userbyid(g.grantee) END,
 jsonb_build_object('privilege',g.privilege_type,'column',g.col)
 FROM objects c CROSS JOIN LATERAL (
 SELECT grantee,privilege_type,NULL::name col FROM aclexplode(c.relacl)
 UNION ALL SELECT grantee,privilege_type,attname FROM pg_attribute a CROSS JOIN LATERAL aclexplode(a.attacl)
 WHERE a.attrelid=c.oid) g WHERE g.grantee<>c.relowner AND g.grantee<>(SELECT id FROM rt)
)
SELECT * FROM report ORDER BY section,item,finding;
ROLLBACK;
