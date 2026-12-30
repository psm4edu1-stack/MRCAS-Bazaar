// Render SQL to stdout for review. No network/database calls or credential handling.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
function script(name) {
  let sql=readFileSync(new URL(name==='preview-grants'?'./preview-grants.sql':'../../server/sql/'+name+'.sql',import.meta.url),'utf8');
  if (name==='cod_orders'){
    assert.equal(sql.match(/^begin;[ \t]*\r?$/gim)?.length,1);
    assert.equal(sql.match(/^commit;[ \t]*\r?$/gim)?.length,1);
    sql=sql.replace(/^(begin|commit);[ \t]*\r?$/gim,'');
  }
  assert(!/^(begin|commit|rollback);/im.test(sql));
  return '\n-- '+name+'\n'+sql;
}
export function candidate() {
  return [
    "BEGIN; SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='60s';",
    "SET LOCAL search_path=pg_catalog,extensions,public;",
    "DO $$ BEGIN IF current_setting('server_version_num')::integer / 10000 <> 17 OR to_regnamespace('bazaar') IS NOT NULL OR EXISTS(SELECT 1 FROM pg_roles WHERE left(rolname,7)='bazaar_') OR EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='admin_session_active') THEN RAISE EXCEPTION 'Unexpected target'; END IF; END $$;",
    "DO $$ BEGIN IF (SELECT count(*) FROM pg_tables WHERE schemaname='public')<>17 OR (SELECT count(*) FROM public.products)<>17 OR (SELECT count(*) FROM public.categories)<>3 OR (SELECT count(*) FROM public.product_media)<>22 OR (SELECT count(*) FROM public.admin_users)<>1 OR (SELECT count(*) FROM public.admin_users JOIN auth.users USING(id))<>1 OR (SELECT count(*) FROM storage.objects)<>28 OR (SELECT count(*) FROM storage.buckets)<>3 OR NOT EXISTS(SELECT FROM storage.buckets WHERE id='custom-references' AND public=false) THEN RAISE EXCEPTION 'Baseline mismatch'; END IF; END $$;",
    ...['owner','runtime','catalog_sync','admin_stock'].map(role=>
      'CREATE ROLE bazaar_'+role+' NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;'),
    'GRANT bazaar_owner TO CURRENT_USER WITH SET TRUE, INHERIT FALSE;',
    "CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;",
    ...['base','payments','reset','photos','preview-grants','constraints'].map(script),
    'REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA bazaar FROM PUBLIC,anon,authenticated,service_role;',
    ...['inventory_sync','cod_orders','delivery_draft'].map(script),
    'REVOKE SELECT ON bazaar.payment_orders FROM bazaar_owner;',
    'GRANT SELECT(items,status) ON bazaar.payment_orders TO bazaar_owner;',
    'REVOKE bazaar_owner FROM CURRENT_USER;',
    "DO $$ BEGIN IF has_schema_privilege('anon','bazaar','USAGE') OR has_schema_privilege('authenticated','bazaar','USAGE') OR has_table_privilege('bazaar_runtime','bazaar.cod_orders','INSERT') OR has_any_column_privilege('bazaar_runtime','bazaar.inventory','UPDATE') THEN RAISE EXCEPTION 'Unsafe grants'; END IF; END $$;",
    readFileSync(new URL('./assert-permissions.sql',import.meta.url),'utf8'),
    '-- Approval gate. Default is rollback. No inventory data or login roles are created.',
    'ROLLBACK;'
  ].join('\n');
}
if(import.meta.main) console.log(candidate());
