-- Metadata only. Use as the schema migrator before rehearsal and after rollback.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '10s';
SELECT
  (SELECT count(*)=4 FROM pg_attribute
   WHERE attrelid='bazaar.shoppers'::regclass AND NOT attisdropped AND
     (attnum,attname::text) IN ((1,'id'),(2,'email'),(3,'salt'),(4,'password_hash'))
     AND atttypid='text'::regtype AND attnotnull) AS shopper_columns,
  EXISTS (SELECT FROM pg_constraint WHERE conrelid='bazaar.shoppers'::regclass
    AND contype='p' AND conkey=ARRAY[1]::smallint[]) AS shopper_primary_key,
  EXISTS (SELECT FROM pg_constraint WHERE conrelid='bazaar.shoppers'::regclass
    AND contype='u' AND conkey=ARRAY[2]::smallint[]) AS unique_login,
  has_schema_privilege(current_user,'bazaar','CREATE') AND
    has_table_privilege(current_user,'bazaar.shoppers','REFERENCES') AND
    has_table_privilege(current_user,'bazaar.password_resets','DELETE') AS migrator_access,
  has_schema_privilege('bazaar_runtime','bazaar','USAGE') AND
    has_table_privilege('bazaar_runtime','bazaar.shoppers','SELECT') AND
    has_table_privilege('bazaar_runtime','bazaar.shoppers','INSERT') AND
    has_column_privilege('bazaar_runtime','bazaar.shoppers','id','UPDATE') AND
    has_table_privilege('bazaar_runtime','bazaar.shopper_profiles','INSERT') AND
    has_table_privilege('bazaar_runtime','bazaar.sessions','SELECT') AND
    has_table_privilege('bazaar_runtime','bazaar.sessions','INSERT') AND
    has_table_privilege('bazaar_runtime','bazaar.sessions','DELETE') AS runtime_access,
  NOT has_column_privilege('bazaar_runtime','bazaar.shoppers','password_hash','UPDATE') AND
    NOT has_table_privilege('bazaar_runtime','bazaar.cod_orders','INSERT') AND
    NOT has_table_privilege('bazaar_runtime','bazaar.appointments','INSERT') AND
    NOT has_schema_privilege('anon','bazaar','USAGE') AND
    NOT has_schema_privilege('authenticated','bazaar','USAGE') AS restricted,
  to_regclass('bazaar.google_identities') IS NULL AND
    to_regclass('bazaar.google_proofs') IS NULL AND
    to_regprocedure('bazaar.finish_google_reset(text,text,text)') IS NULL AS fresh_install;
ROLLBACK;
