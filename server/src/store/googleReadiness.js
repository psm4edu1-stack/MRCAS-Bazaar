// No writes or customer rows. Run on the actual restricted login when Google is enabled.
export const googleReadiness = `
  SELECT
    has_table_privilege(current_user,'bazaar.google_identities','SELECT')
    AND has_table_privilege(current_user,'bazaar.google_identities','INSERT')
    AND NOT has_table_privilege(current_user,'bazaar.google_identities','UPDATE,DELETE')
    AND has_table_privilege(current_user,'bazaar.google_proofs','SELECT')
    AND has_column_privilege(current_user,'bazaar.google_proofs','digest','INSERT')
    AND has_column_privilege(current_user,'bazaar.google_proofs','payload','INSERT')
    AND has_table_privilege(current_user,'bazaar.google_proofs','DELETE')
    AND NOT has_column_privilege(current_user,'bazaar.google_proofs','expires','INSERT')
    AND row_security_active('bazaar.google_identities')
    AND row_security_active('bazaar.google_proofs')
    AND has_function_privilege(current_user,'bazaar.finish_google_reset(text,text,text)','EXECUTE')
    AND NOT EXISTS (
      SELECT FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role')
        AND (has_function_privilege(oid,'bazaar.finish_google_reset(text,text,text)','EXECUTE')
          OR has_any_column_privilege(oid,'bazaar.google_identities','SELECT,INSERT,UPDATE')
          OR has_any_column_privilege(oid,'bazaar.google_proofs','SELECT,INSERT,UPDATE')))
    AND has_table_privilege(current_user,'bazaar.shoppers','INSERT')
    AND has_column_privilege(current_user,'bazaar.shoppers','id','UPDATE')
    AND NOT has_column_privilege(current_user,'bazaar.shoppers','password_hash','UPDATE')
    AND has_table_privilege(current_user,'bazaar.shopper_profiles','INSERT')
    AND has_table_privilege(current_user,'bazaar.sessions','INSERT')
    AND has_table_privilege(current_user,'bazaar.sessions','DELETE')
    AS ready`;
