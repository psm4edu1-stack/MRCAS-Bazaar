-- Fresh staging only. Use in place of server/sql/runtime.sql, never in addition.
-- No order, reservation, photo, reset, scheduling or gateway writes.
REVOKE ALL ON SCHEMA bazaar FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON ALL TABLES IN SCHEMA bazaar FROM PUBLIC, anon, authenticated, service_role;
GRANT USAGE ON SCHEMA bazaar TO bazaar_runtime;
GRANT SELECT, INSERT, UPDATE(id) ON bazaar.shoppers TO bazaar_runtime;
-- UPDATE(id) allows SELECT FOR UPDATE. A trigger prevents changing an existing identity.
CREATE FUNCTION bazaar.block_identity_edit() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN RAISE EXCEPTION 'Identity edits are disabled'; END
$$;
CREATE TRIGGER no_identity_edit BEFORE UPDATE OF id ON bazaar.shoppers
  FOR EACH ROW EXECUTE FUNCTION bazaar.block_identity_edit();
GRANT SELECT, INSERT, DELETE ON bazaar.sessions, bazaar.wishes TO bazaar_runtime;
GRANT SELECT, INSERT, DELETE, UPDATE(qty) ON bazaar.cart_lines TO bazaar_runtime;
GRANT SELECT, INSERT, UPDATE(name,phone) ON bazaar.shopper_profiles TO bazaar_runtime;
GRANT SELECT ON bazaar.styling,bazaar.unavailable_dates TO bazaar_runtime;
GRANT SELECT (stock) ON bazaar.inventory TO bazaar_runtime;
GRANT SELECT (shopper,service,data) ON bazaar.appointments TO bazaar_runtime;
GRANT SELECT (shopper,data) ON bazaar.design_requests TO bazaar_runtime;
GRANT USAGE ON SCHEMA public TO bazaar_catalog_sync;
GRANT SELECT(product) ON bazaar.inventory TO bazaar_catalog_sync;
GRANT SELECT(id,category_id,name,stock_qty,price,offer_enabled,offer_price,offer_start_date,
  offer_end_date,status,product_type,deleted_at,sizes,colours) ON public.products TO bazaar_catalog_sync;
GRANT SELECT(id,is_active,slug) ON public.categories TO bazaar_catalog_sync;
CREATE POLICY bazaar_sync_products ON public.products FOR SELECT TO bazaar_catalog_sync USING (true);
CREATE POLICY bazaar_sync_categories ON public.categories FOR SELECT TO bazaar_catalog_sync USING (true);
