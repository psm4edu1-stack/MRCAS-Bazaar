-- After cod_orders_channel. No runtime membership or login is provisioned.
CREATE ROLE bazaar_commerce NOLOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT bazaar_runtime TO bazaar_commerce WITH INHERIT TRUE, SET FALSE, ADMIN FALSE;
GRANT SELECT(product,active,price_paise,name,sizes,colours), UPDATE(stock)
  ON bazaar.inventory TO bazaar_commerce;
GRANT SELECT(request_id,request_hash,delivery,channel),
  INSERT(id,shopper,request_id,request_hash,delivery,items,shipping_paise,total_paise,channel,recorded_by),
  UPDATE(status,collected_at) ON bazaar.cod_orders TO bazaar_commerce;
GRANT INSERT(order_id,action,actor) ON bazaar.cod_events TO bazaar_commerce;
GRANT SELECT, INSERT(shopper,details), UPDATE(details), DELETE
  ON bazaar.delivery_addresses TO bazaar_commerce;

DO $guard$
DECLARE r text;
BEGIN
  IF NOT has_column_privilege('bazaar_commerce','bazaar.inventory','stock','UPDATE')
     OR NOT has_column_privilege('bazaar_commerce','bazaar.cod_orders','recorded_by','INSERT')
     OR NOT has_column_privilege('bazaar_commerce','bazaar.cod_orders','status','UPDATE')
     OR NOT has_column_privilege('bazaar_commerce','bazaar.cod_events','action','INSERT')
     OR NOT has_column_privilege('bazaar_commerce','bazaar.delivery_addresses','details','UPDATE')
     OR NOT has_column_privilege('bazaar_commerce','bazaar.cart_lines','qty','UPDATE')
     OR has_column_privilege('bazaar_commerce','bazaar.inventory','price_paise','UPDATE')
     OR has_column_privilege('bazaar_commerce','bazaar.cod_orders','total_paise','UPDATE')
     OR has_column_privilege('bazaar_commerce','bazaar.cod_orders','shopper','UPDATE')
     OR has_column_privilege('bazaar_commerce','bazaar.delivery_draft','approved','UPDATE')
     OR has_table_privilege('bazaar_commerce','bazaar.cod_orders','DELETE,TRUNCATE')
     OR has_table_privilege('bazaar_commerce','bazaar.cod_events','SELECT,UPDATE,DELETE,TRUNCATE')
     OR has_any_column_privilege('bazaar_commerce','bazaar.payment_orders','SELECT,INSERT,UPDATE')
     OR has_function_privilege('bazaar_commerce','bazaar.set_inventory_physical_stock(text,integer)','EXECUTE')
     OR has_function_privilege('bazaar_commerce','bazaar.sync_inventory_metadata(text,text,integer,numeric,boolean,numeric,date,date,text,text,timestamptz,text[],text[])','EXECUTE')
  THEN RAISE EXCEPTION 'Unsafe commerce grants'; END IF;
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role','bazaar_runtime','bazaar_catalog_sync','bazaar_admin_stock'] LOOP
    IF pg_has_role(r,'bazaar_commerce','MEMBER')
       OR has_any_column_privilege(r,'bazaar.cod_orders','INSERT,UPDATE')
       OR has_any_column_privilege(r,'bazaar.inventory','UPDATE')
       OR has_column_privilege(r,'bazaar.cod_orders','delivery','SELECT')
    THEN RAISE EXCEPTION 'Unexpected commerce permission for %',r; END IF;
  END LOOP;
END $guard$;
