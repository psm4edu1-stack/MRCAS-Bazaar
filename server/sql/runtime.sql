-- Isolated rehearsal after all four schemas. Pre-create bazaar_runtime
-- as a dedicated non-owner role without elevated privileges.
BEGIN;
GRANT USAGE ON SCHEMA bazaar TO bazaar_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON bazaar.sessions, bazaar.cart_lines,
  bazaar.wishes, bazaar.password_resets, bazaar.reference_photos TO bazaar_runtime;
GRANT SELECT, INSERT, UPDATE ON bazaar.shoppers, bazaar.shopper_profiles,
  bazaar.appointments, bazaar.design_requests, bazaar.payment_orders TO bazaar_runtime;
GRANT SELECT, INSERT ON bazaar.payment_events TO bazaar_runtime;
GRANT SELECT ON bazaar.inventory, bazaar.styling, bazaar.unavailable_dates TO bazaar_runtime;
GRANT UPDATE(stock) ON bazaar.inventory TO bazaar_runtime;
-- SELECT FOR UPDATE requires update permission on at least one column.
GRANT INSERT, UPDATE, DELETE ON bazaar.styling, bazaar.unavailable_dates TO bazaar_runtime;
-- Only the trusted Express backend may perform cross-account maintenance.
CREATE POLICY reset_backend ON bazaar.password_resets TO bazaar_runtime USING (true) WITH CHECK (true);
CREATE POLICY photo_backend ON bazaar.reference_photos TO bazaar_runtime USING (true) WITH CHECK (true);
COMMIT;
