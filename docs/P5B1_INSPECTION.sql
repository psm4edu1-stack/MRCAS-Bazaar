-- P5B.1 | Run the whole script in the existing staging project's SQL Editor.
-- Metadata only. Keep output private. Expressions may contain embedded literals.
-- No customer, auth, order, object or secret rows are selected.
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '20s';
WITH
expected(ns, names) AS (
 VALUES
 ('public','admin_users audit_logs banners blocked_dates categories coupons custom_requests customers makers order_counters order_items orders product_credits product_media products reviews service_bookings'),
 ('bazaar','shoppers sessions shopper_profiles inventory cart_lines wishes styling unavailable_dates appointments design_requests password_resets payment_orders payment_events reference_photos'),
 ('storage','buckets objects'), ('auth','users')
),
schemas AS (
 SELECT e.ns,n.oid,n.nspowner,n.nspacl FROM expected e
 LEFT JOIN pg_namespace n ON n.nspname=e.ns
),
rels AS (
 SELECT s.ns,c.* FROM schemas s JOIN pg_class c ON c.relnamespace=s.oid
 WHERE c.relkind IN ('r','p','v','m','f','S')
 AND (s.ns IN ('public','bazaar') OR (s.ns='storage' AND c.relname IN ('objects','buckets'))
 OR (s.ns='auth' AND c.relname='users'))
),
roles AS (
 SELECT r.* FROM pg_roles r
 WHERE rolname IN ('anon','authenticated','service_role','bazaar_runtime','authenticator',current_user)
 OR pg_has_role(r.oid, (SELECT oid FROM pg_roles WHERE rolname='bazaar_runtime'), 'MEMBER')
),
attrs AS (
 SELECT r.ns,r.relname,r.oid AS relid,a.* FROM rels r JOIN pg_attribute a ON a.attrelid=r.oid
 WHERE a.attnum>0 AND NOT a.attisdropped AND r.relkind<>'S'
),
funcs AS (
 SELECT s.ns,p.* FROM schemas s JOIN pg_proc p ON p.pronamespace=s.oid WHERE s.ns IN ('public','bazaar')
),
acl AS (
 SELECT 'schema' AS kind,ns AS obj,nspacl AS grants FROM schemas
 UNION ALL SELECT 'relation',oid::regclass::text,relacl FROM rels
 UNION ALL SELECT 'column',relid::regclass::text||'.'||quote_ident(attname),attacl FROM attrs WHERE attacl IS NOT NULL
 UNION ALL SELECT 'routine',oid::regprocedure::text,proacl FROM funcs
 UNION ALL SELECT 'default '||d.defaclobjtype::text,pg_get_userbyid(d.defaclrole)||'.'||coalesce(n.nspname,'*'),d.defaclacl
 FROM pg_default_acl d LEFT JOIN pg_namespace n ON d.defaclnamespace=n.oid
 WHERE n.nspname IN ('public','bazaar','auth','storage') OR d.defaclnamespace=0
),
report AS (
 SELECT '01 expected' AS section,to_jsonb(x) AS detail FROM (
 SELECT e.ns,t AS expected_name,r.relkind,coalesce(r.relkind IN ('r','p'),false) AS table_present
 FROM expected e CROSS JOIN LATERAL unnest(string_to_array(e.names,' ')) AS u(t)
 LEFT JOIN rels r ON r.ns=e.ns AND r.relname=t) x
 UNION ALL SELECT '02 relations',to_jsonb(x) FROM (
 SELECT ns,relname,relkind,pg_get_userbyid(relowner) AS owner,relrowsecurity,relforcerowsecurity
 FROM rels) x
 UNION ALL SELECT '03 columns',to_jsonb(x) FROM (
 SELECT a.ns,a.relname,a.attnum,a.attname,format_type(a.atttypid,a.atttypmod) AS sql_type,
 a.attnotnull,a.attidentity,a.attgenerated,pg_get_expr(d.adbin,d.adrelid) AS default_or_generation
 FROM attrs a LEFT JOIN pg_attrdef d ON d.adrelid=a.relid AND d.adnum=a.attnum) x
 UNION ALL SELECT '04 constraints',to_jsonb(x) FROM (
 SELECT r.ns,r.relname,c.conname,c.contype,c.convalidated,c.condeferrable,c.condeferred,
 pg_get_constraintdef(c.oid) AS definition FROM rels r JOIN pg_constraint c ON c.conrelid=r.oid) x
 UNION ALL SELECT '05 indexes',to_jsonb(x) FROM (
 SELECT r.ns,r.relname,i.indisvalid,i.indisready,i.indisunique,pg_get_indexdef(i.indexrelid) AS definition
 FROM rels r JOIN pg_index i ON i.indrelid=r.oid) x
 UNION ALL SELECT '06 policies',to_jsonb(p) FROM pg_policies p JOIN rels r ON r.ns=p.schemaname AND r.relname=p.tablename
 UNION ALL SELECT '07 roles',to_jsonb(x) FROM (
 SELECT rolname,rolcanlogin,rolsuper,rolinherit,rolcreaterole,rolcreatedb,rolreplication,rolbypassrls,rolconnlimit,
 ARRAY(SELECT pg_get_userbyid(m.roleid) FROM pg_auth_members m WHERE m.member=r.oid) AS memberships
 FROM roles r) x
 UNION ALL SELECT '08 explicit ACL',to_jsonb(x) FROM (
 SELECT a.kind,a.obj,CASE WHEN g.grantee=0 THEN 'PUBLIC' ELSE pg_get_userbyid(g.grantee) END AS grantee,
 pg_get_userbyid(g.grantor) AS grantor,g.privilege_type,g.is_grantable FROM acl a CROSS JOIN LATERAL aclexplode(a.grants) g) x
 UNION ALL SELECT '09 schema access',to_jsonb(x) FROM (
 SELECT s.ns,s.oid IS NOT NULL AS present,pg_get_userbyid(s.nspowner) AS owner,r.rolname,
 has_schema_privilege(r.oid,s.oid,'USAGE') AS usage,has_schema_privilege(r.oid,s.oid,'CREATE') AS can_create
 FROM schemas s CROSS JOIN roles r) x
 UNION ALL SELECT '10 effective permissions',to_jsonb(x) FROM (
 SELECT c.ns,c.relname,r.rolname,ARRAY(SELECT p FROM unnest(CASE WHEN c.relkind='S' THEN ARRAY['USAGE','SELECT','UPDATE']
 ELSE ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] END) AS rights(p)
 WHERE CASE WHEN c.relkind='S' THEN has_sequence_privilege(r.oid,c.oid,p) ELSE has_table_privilege(r.oid,c.oid,p) END) AS privileges
 FROM rels c CROSS JOIN roles r) x
 UNION ALL SELECT '11 column exceptions',to_jsonb(x) FROM (
 SELECT a.ns,a.relname,a.attname,r.rolname,p FROM attrs a CROSS JOIN roles r
 CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE','REFERENCES']) AS rights(p)
 WHERE a.attacl IS NOT NULL AND has_column_privilege(r.oid,a.relid,a.attnum,p)
 AND NOT has_table_privilege(r.oid,a.relid,p)) x
 UNION ALL SELECT '12 routines',to_jsonb(x) FROM (
 SELECT f.ns,f.oid::regprocedure::text AS routine,f.prosecdef,pg_get_userbyid(f.proowner) AS owner,
 ARRAY(SELECT r.rolname FROM roles r WHERE has_function_privilege(r.oid,f.oid,'EXECUTE')) AS executable_by FROM funcs f) x
 UNION ALL SELECT '13 triggers',to_jsonb(x) FROM (
 SELECT r.ns,r.relname,t.tgname,t.tgenabled,t.tgfoid::regprocedure::text AS routine FROM rels r JOIN pg_trigger t
 ON t.tgrelid=r.oid WHERE NOT t.tgisinternal) x
)
SELECT section,count(*) AS entries,jsonb_agg(detail ORDER BY detail::text) AS metadata
FROM report GROUP BY section ORDER BY section;
COMMIT;

-- Optional separate statement after confirming these storage.buckets columns.
-- SELECT id,public,file_size_limit,allowed_mime_types FROM storage.buckets
-- WHERE id IN ('custom-references','design-references','product-media','site-assets');
-- Optional aggregate only, no object names or URLs.
-- SELECT bucket_id,count(*) AS objects FROM storage.objects
-- WHERE bucket_id IN ('custom-references','design-references') GROUP BY bucket_id;
