-- Independent service operations. No login, no order privileges.
CREATE ROLE bazaar_booking NOLOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT USAGE ON SCHEMA bazaar TO bazaar_booking;
GRANT EXECUTE ON FUNCTION bazaar.is_valid_iso_date(text), bazaar.appointment_slot(jsonb) TO bazaar_booking;
GRANT SELECT, INSERT(id,data), UPDATE(data), DELETE ON bazaar.styling TO bazaar_booking;
GRANT SELECT, INSERT(id,date,reason), DELETE ON bazaar.unavailable_dates TO bazaar_booking;
GRANT SELECT, INSERT(id,shopper,service,data), UPDATE(data) ON bazaar.appointments TO bazaar_booking;
CREATE TABLE bazaar.booking_events (
  event_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  appointment text NOT NULL REFERENCES bazaar.appointments(id),
  actor text NOT NULL CHECK (length(btrim(actor))>0),
  status text NOT NULL CHECK (status IN ('Pending','Confirmed','Completed','Cancelled')),
  recorded_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON bazaar.booking_events FROM PUBLIC,anon,authenticated,service_role,bazaar_runtime;
GRANT INSERT(appointment,actor,status) ON bazaar.booking_events TO bazaar_booking;
DO $guard$
DECLARE r text;
BEGIN
  IF NOT has_column_privilege('bazaar_booking','bazaar.appointments','data','UPDATE')
    OR NOT has_column_privilege('bazaar_booking','bazaar.appointments','id','INSERT')
    OR NOT has_column_privilege('bazaar_booking','bazaar.booking_events','actor','INSERT')
    OR NOT has_function_privilege('bazaar_booking','bazaar.appointment_slot(jsonb)','EXECUTE')
    OR has_column_privilege('bazaar_booking','bazaar.appointments','shopper','UPDATE')
    OR has_column_privilege('bazaar_booking','bazaar.appointments','service','UPDATE')
    OR has_table_privilege('bazaar_booking','bazaar.appointments','DELETE,TRUNCATE')
    OR has_table_privilege('bazaar_booking','bazaar.booking_events','SELECT,DELETE,UPDATE,TRUNCATE')
    OR has_any_column_privilege('bazaar_booking','bazaar.cod_orders','SELECT,INSERT,UPDATE')
    OR has_any_column_privilege('bazaar_booking','bazaar.inventory','UPDATE')
  THEN RAISE EXCEPTION 'Unsafe booking grants'; END IF;
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role','bazaar_runtime','bazaar_catalog_sync','bazaar_admin_stock'] LOOP
    IF pg_has_role(r,'bazaar_booking','MEMBER') OR has_any_column_privilege(r,'bazaar.appointments','INSERT,UPDATE')
    THEN RAISE EXCEPTION 'Unexpected booking permission for %',r; END IF;
  END LOOP;
END $guard$;
