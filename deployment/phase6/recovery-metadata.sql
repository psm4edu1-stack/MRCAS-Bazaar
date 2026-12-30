-- PG17. Run separately on the source and isolated managed restore with matching visibility.
-- Differences need adjudication. Matching fingerprints are not recovery approval.
BEGIN READ ONLY;
SET LOCAL search_path=pg_catalog;
SET LOCAL statement_timeout='30s';
WITH schemas AS (
  SELECT * FROM pg_namespace WHERE nspname NOT LIKE 'pg_%' AND nspname<>'information_schema'
), evidence(section,entry) AS (
  SELECT 'schemas',jsonb_build_array(nspname,pg_get_userbyid(nspowner),nspacl) FROM schemas
  UNION ALL SELECT 'roles',jsonb_build_array(rolname,rolsuper,rolinherit,rolcreaterole,rolcreatedb,
    rolcanlogin,rolreplication,rolbypassrls) FROM pg_roles
  UNION ALL SELECT 'memberships',jsonb_build_array(pg_get_userbyid(roleid),pg_get_userbyid(member),
    pg_get_userbyid(grantor),admin_option,inherit_option,set_option) FROM pg_auth_members
  UNION ALL SELECT 'relations',jsonb_build_array(nspname,relname,relkind,pg_get_userbyid(relowner),
    relacl,relrowsecurity,relforcerowsecurity,relreplident) FROM pg_class JOIN schemas ON relnamespace=schemas.oid
  UNION ALL SELECT 'column grants',jsonb_build_array(nspname,relname,attname,attacl)
    FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN schemas ON relnamespace=schemas.oid WHERE attacl IS NOT NULL
  UNION ALL SELECT 'functions',jsonb_build_array(p.oid::regprocedure::text,pg_get_userbyid(proowner),proacl,prosecdef,proconfig)
    FROM pg_proc p JOIN schemas ON pronamespace=schemas.oid
  UNION ALL SELECT 'defaults',jsonb_build_array(pg_get_userbyid(defaclrole),nspname,defaclobjtype,defaclacl)
    FROM pg_default_acl LEFT JOIN schemas ON defaclnamespace=schemas.oid
  UNION ALL SELECT 'policies',to_jsonb(p) FROM pg_policies p
  UNION ALL SELECT 'extensions',jsonb_build_array(extname,extversion,pg_get_userbyid(extowner)) FROM pg_extension
  UNION ALL SELECT 'events',jsonb_build_array(evtname,evtevent,evtfoid::regprocedure::text,evtenabled,evttags,pg_get_userbyid(evtowner)) FROM pg_event_trigger
  UNION ALL SELECT 'publications',jsonb_build_array(pubname,pg_get_userbyid(pubowner),puballtables,pubinsert,pubupdate,pubdelete,pubtruncate,pubviaroot) FROM pg_publication
  UNION ALL SELECT 'published tables',to_jsonb(t) FROM pg_publication_tables t
  UNION ALL SELECT 'logical slots',jsonb_build_array(slot_name,plugin,slot_type) FROM pg_replication_slots WHERE database=current_database()
  UNION ALL SELECT 'subscriptions',jsonb_build_array(subname,subenabled,subpublications) FROM pg_subscription
    WHERE subdbid=(SELECT oid FROM pg_database WHERE datname=current_database())
  UNION ALL SELECT 'wal',to_jsonb(current_setting('wal_level'))
  UNION ALL SELECT 'vault installed',to_jsonb(EXISTS(SELECT FROM pg_extension WHERE extname='supabase_vault'))
  UNION ALL SELECT 'buckets',jsonb_build_array(id,public,file_size_limit,allowed_mime_types) FROM storage.buckets
  UNION ALL SELECT 'object paths',jsonb_build_array(bucket_id,name,metadata->>'size',metadata->>'mimetype') FROM storage.objects
)
SELECT section,count(*) AS entries,
 encode(sha256(convert_to(string_agg(entry::text,E'\n' ORDER BY entry::text COLLATE "C"),'UTF8')),'hex') AS fingerprint
FROM evidence GROUP BY section ORDER BY section;
ROLLBACK;
