// The candidate is a restricted staging API. Reject administrative connections
// before listening. Use only catalog metadata and zero-row application queries.
export const runtimeProbe = `
  SELECT current_user=session_user AND r.rolcanlogin
    AND NOT (r.rolsuper OR r.rolbypassrls OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication)
    AND pg_has_role(r.oid,'bazaar_runtime','USAGE')
    AND NOT EXISTS (
      SELECT FROM pg_auth_members m WHERE m.member=r.oid
      AND (m.roleid<>'bazaar_runtime'::regrole OR m.set_option OR m.admin_option)
    )
    AND NOT has_schema_privilege(r.oid,'bazaar','CREATE')
    AND NOT has_any_column_privilege(r.oid,'bazaar.inventory','UPDATE,INSERT')
    AND NOT has_table_privilege(r.oid,'bazaar.inventory','DELETE,TRUNCATE')
    AND NOT has_any_column_privilege(r.oid,'bazaar.cod_orders','UPDATE,INSERT')
    AND NOT has_column_privilege(r.oid,'bazaar.cod_orders','delivery','SELECT')
    AND NOT has_column_privilege(r.oid,'bazaar.delivery_draft','approved','UPDATE')
    AND NOT has_table_privilege(r.oid,'bazaar.cod_orders','DELETE,TRUNCATE')
    AND NOT EXISTS (
      SELECT FROM pg_proc WHERE pronamespace='bazaar'::regnamespace
      AND proname IN ('sync_inventory_metadata','set_inventory_physical_stock')
      AND has_function_privilege(r.oid,oid,'EXECUTE')
    ) AS restricted
  FROM pg_roles r WHERE r.rolname=current_user`;
