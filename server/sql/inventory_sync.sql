-- Full PostgreSQL only. Apply as bazaar schema owner after runtime.sql.
-- Pre-requisite: roles bazaar_owner, bazaar_runtime, bazaar_catalog_sync, and bazaar_admin_stock must exist.

DO $$
DECLARE
  r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['bazaar_owner', 'bazaar_runtime', 'bazaar_catalog_sync', 'bazaar_admin_stock'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      RAISE EXCEPTION 'Missing required role: %. Provision roles before applying inventory_sync.sql.', r;
    END IF;
  END LOOP;
END $$;

GRANT USAGE, CREATE ON SCHEMA bazaar TO bazaar_owner;
GRANT USAGE ON SCHEMA bazaar TO bazaar_catalog_sync, bazaar_admin_stock;
GRANT SELECT, INSERT, UPDATE ON bazaar.inventory TO bazaar_owner;
GRANT SELECT ON bazaar.payment_orders TO bazaar_owner;

-- 1. Catalogue metadata sync: NEVER overwrites live stock on existing inventory rows.
CREATE OR REPLACE FUNCTION bazaar.sync_inventory_metadata(
  p_product_id text,
  p_name text,
  p_initial_stock integer,
  p_price numeric,
  p_offer_enabled boolean,
  p_offer_price numeric,
  p_offer_start date,
  p_offer_end date,
  p_status text,
  p_product_type text,
  p_deleted_at timestamptz,
  p_sizes text[],
  p_colours text[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = bazaar, pg_catalog, pg_temp
AS $$
DECLARE
  v_today_ist date := (NOW() AT TIME ZONE 'Asia/Kolkata')::date;
  v_effective numeric;
  v_paise bigint;
  v_active boolean;
BEGIN
  v_effective := CASE
    WHEN coalesce(p_offer_enabled, false)
      AND p_offer_price IS NOT NULL
      AND p_offer_start IS NOT NULL
      AND p_offer_end IS NOT NULL
      AND v_today_ist BETWEEN p_offer_start AND p_offer_end
    THEN p_offer_price
    ELSE p_price
  END;

  v_active := (
    p_status = 'active'
    AND p_deleted_at IS NULL
    AND p_product_type = 'ready'
    AND v_effective IS NOT NULL
    AND v_effective > 0
  );

  IF v_effective IS NULL OR v_effective <= 0 THEN
    UPDATE bazaar.inventory SET active = false WHERE product = p_product_id;
    RETURN;
  END IF;

  v_paise := ROUND(v_effective * 100)::bigint;

  INSERT INTO bazaar.inventory (product, stock, price_paise, name, active, sizes, colours)
  VALUES (
    p_product_id,
    GREATEST(0, coalesce(p_initial_stock, 0)),
    v_paise,
    p_name,
    v_active,
    coalesce(p_sizes, '{}'),
    coalesce(p_colours, '{}')
  )
  ON CONFLICT (product) DO UPDATE SET
    price_paise = EXCLUDED.price_paise,
    name        = EXCLUDED.name,
    active      = EXCLUDED.active,
    sizes       = EXCLUDED.sizes,
    colours     = EXCLUDED.colours;
END;
$$;

-- 2. Admin physical-stock adjustment: locks inventory row FIRST, then reads pending
--    payment_orders under READ COMMITTED without locking payment_orders (deadlock-free).
CREATE OR REPLACE FUNCTION bazaar.set_inventory_physical_stock(
  p_product_id text,
  p_new_physical_stock integer
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = bazaar, pg_catalog, pg_temp
AS $$
DECLARE
  v_current_available integer;
  v_pending integer;
  v_target_available integer;
BEGIN
  IF p_new_physical_stock IS NULL OR p_new_physical_stock < 0 THEN
    RAISE EXCEPTION 'Physical stock must be non-negative.';
  END IF;

  SELECT stock INTO v_current_available
  FROM bazaar.inventory
  WHERE product = p_product_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventory product % not found.', p_product_id;
  END IF;

  SELECT coalesce(SUM((item->>'qty')::integer), 0)::integer
  INTO v_pending
  FROM bazaar.payment_orders po,
       jsonb_array_elements(po.items) AS item
  WHERE po.status = 'pending'
    AND item->>'product' = p_product_id;

  v_target_available := p_new_physical_stock - v_pending;
  IF v_target_available < 0 THEN
    RAISE EXCEPTION 'Cannot reduce physical stock (%) below pending reservations (%).', p_new_physical_stock, v_pending;
  END IF;

  UPDATE bazaar.inventory
  SET stock = v_target_available
  WHERE product = p_product_id;

  RETURN v_target_available;
END;
$$;

-- Set ACLs as creator before transferring to the non-inherited definer.
REVOKE ALL ON FUNCTION bazaar.sync_inventory_metadata(
  text, text, integer, numeric, boolean, numeric, date, date, text, text, timestamptz, text[], text[]
) FROM PUBLIC, bazaar_runtime, bazaar_admin_stock;

REVOKE ALL ON FUNCTION bazaar.set_inventory_physical_stock(text, integer)
  FROM PUBLIC, bazaar_runtime, bazaar_catalog_sync;

GRANT EXECUTE ON FUNCTION bazaar.sync_inventory_metadata(
  text, text, integer, numeric, boolean, numeric, date, date, text, text, timestamptz, text[], text[]
) TO bazaar_catalog_sync;

GRANT EXECUTE ON FUNCTION bazaar.set_inventory_physical_stock(text, integer)
  TO bazaar_admin_stock;

ALTER FUNCTION bazaar.sync_inventory_metadata(
  text, text, integer, numeric, boolean, numeric, date, date, text, text, timestamptz, text[], text[]
) OWNER TO bazaar_owner;

ALTER FUNCTION bazaar.set_inventory_physical_stock(text, integer)
  OWNER TO bazaar_owner;

REVOKE CREATE ON SCHEMA bazaar FROM bazaar_owner;
