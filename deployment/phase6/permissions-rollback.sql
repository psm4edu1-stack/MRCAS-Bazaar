BEGIN; SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='60s';
SET LOCAL search_path=pg_catalog,extensions,public;
DO $$ BEGIN IF current_setting('server_version_num')::integer / 10000 <> 17 OR to_regnamespace('bazaar') IS NOT NULL OR EXISTS(SELECT 1 FROM pg_roles WHERE left(rolname,7)='bazaar_') OR EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='admin_session_active') THEN RAISE EXCEPTION 'Unexpected target'; END IF; END $$;
DO $$ BEGIN IF (SELECT count(*) FROM pg_tables WHERE schemaname='public')<>17 OR (SELECT count(*) FROM public.products)<>17 OR (SELECT count(*) FROM public.categories)<>3 OR (SELECT count(*) FROM public.product_media)<>22 OR (SELECT count(*) FROM public.admin_users)<>1 OR (SELECT count(*) FROM public.admin_users JOIN auth.users USING(id))<>1 OR (SELECT count(*) FROM storage.objects)<>28 OR (SELECT count(*) FROM storage.buckets)<>3 OR NOT EXISTS(SELECT FROM storage.buckets WHERE id='custom-references' AND public=false) THEN RAISE EXCEPTION 'Baseline mismatch'; END IF; END $$;
CREATE ROLE bazaar_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE bazaar_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE bazaar_catalog_sync NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE bazaar_admin_stock NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT bazaar_owner TO CURRENT_USER WITH SET TRUE, INHERIT FALSE;
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

-- base
-- Isolated rehearsal only. Replaces the conflicting 008 identity model. Never auto-run.
CREATE SCHEMA bazaar;
REVOKE ALL ON SCHEMA bazaar FROM PUBLIC;
CREATE TABLE bazaar.shoppers(id text PRIMARY KEY,email text NOT NULL UNIQUE CHECK(email=lower(email)),salt text NOT NULL,password_hash text NOT NULL);
CREATE TABLE bazaar.sessions(digest text PRIMARY KEY,shopper text NOT NULL REFERENCES bazaar.shoppers ON DELETE CASCADE,expires bigint NOT NULL);
CREATE INDEX session_owner ON bazaar.sessions(shopper);
CREATE INDEX expiry ON bazaar.sessions(expires);
CREATE TABLE bazaar.shopper_profiles(shopper text PRIMARY KEY REFERENCES bazaar.shoppers ON DELETE CASCADE,name text NOT NULL,phone text NOT NULL);
CREATE TABLE bazaar.inventory(product text PRIMARY KEY,stock integer NOT NULL CHECK(stock>=0),price_paise bigint NOT NULL CHECK(price_paise>0), name text NOT NULL,active boolean NOT NULL DEFAULT false);
ALTER TABLE bazaar.inventory
  ADD COLUMN sizes text[] NOT NULL DEFAULT '{}',
  ADD COLUMN colours text[] NOT NULL DEFAULT '{}';
CREATE TABLE bazaar.cart_lines(shopper text REFERENCES bazaar.shoppers ON DELETE CASCADE,id text,product text NOT NULL,qty integer NOT NULL CHECK(qty BETWEEN 1 AND 50),options jsonb NOT NULL,PRIMARY KEY(shopper,id),UNIQUE(shopper,product,options));
CREATE TABLE bazaar.wishes(shopper text REFERENCES bazaar.shoppers ON DELETE CASCADE,product text,PRIMARY KEY(shopper,product));
CREATE TABLE bazaar.styling(id text PRIMARY KEY,data jsonb NOT NULL);
CREATE UNIQUE INDEX styling_name ON bazaar.styling(lower(data->>'name'));
CREATE TABLE bazaar.unavailable_dates(id text PRIMARY KEY,date text UNIQUE NOT NULL,reason text NOT NULL);
CREATE TABLE bazaar.appointments(id text PRIMARY KEY,shopper text REFERENCES bazaar.shoppers ON DELETE SET NULL,service text NOT NULL REFERENCES bazaar.styling,data jsonb NOT NULL);
CREATE INDEX booking_owner ON bazaar.appointments(shopper);
CREATE UNIQUE INDEX appointment_start ON bazaar.appointments(service,(data->>'eventDate'),(data->>'timeSlot')) WHERE data->>'status' IN ('Pending','Confirmed');
CREATE TABLE bazaar.design_requests(id text PRIMARY KEY,shopper text REFERENCES bazaar.shoppers ON DELETE SET NULL,data jsonb NOT NULL);
CREATE INDEX design_owner ON bazaar.design_requests(shopper);

-- Pure Gregorian calendar validator; PL/pgSQL prevents planner predicate reordering.
CREATE OR REPLACE FUNCTION bazaar.is_valid_iso_date(val text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
STRICT
AS $$
DECLARE
  v_y int;
  v_m int;
  v_d int;
  v_max_d int;
BEGIN
  IF val !~ '^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$' THEN
    RETURN false;
  END IF;

  v_y := split_part(val, '-', 1)::int;
  v_m := split_part(val, '-', 2)::int;
  v_d := split_part(val, '-', 3)::int;

  v_max_d := CASE
    WHEN v_m IN (4, 6, 9, 11) THEN 30
    WHEN v_m = 2 THEN
      CASE
        WHEN (v_y % 400 = 0 OR (v_y % 4 = 0 AND v_y % 100 <> 0)) THEN 29
        ELSE 28
      END
    ELSE 31
  END;

  RETURN v_d <= v_max_d;
END;
$$;

ALTER TABLE bazaar.unavailable_dates
  ADD CONSTRAINT unavailable_dates_valid_day
  CHECK (bazaar.is_valid_iso_date(date));

ALTER TABLE bazaar.styling
  ADD CONSTRAINT styling_json_shape CHECK (
    jsonb_typeof(data) = 'object'
    AND data->>'id' = id
    AND jsonb_typeof(data->'isActive') = 'boolean'
    AND (NOT (data ? 'name') OR length(btrim(data->>'name')) > 0)
    AND (
      data->'startingPrice' IS NULL
      OR jsonb_typeof(data->'startingPrice') = 'null'
      OR (jsonb_typeof(data->'startingPrice') = 'number'
          AND (data->>'startingPrice') ~ '^(0|[1-9][0-9]{0,9})(\.[0-9]{1,2})?$')
    )
    AND (
      data->'durationMinutes' IS NULL
      OR jsonb_typeof(data->'durationMinutes') = 'null'
      OR (jsonb_typeof(data->'durationMinutes') = 'number'
          AND (data->>'durationMinutes') ~ '^[1-9][0-9]{0,5}$')
    )
  );

ALTER TABLE bazaar.appointments
  ADD CONSTRAINT appointments_json_shape CHECK (
    jsonb_typeof(data) = 'object'
    AND data->>'id' = id
    AND data->>'serviceId' = service
    AND data->>'status' IN ('Pending', 'Confirmed', 'Completed', 'Cancelled')
    AND bazaar.is_valid_iso_date(data->>'eventDate')
    AND data->>'timeSlot' ~ '^([01]\d|2[0-3]):[0-5]\d$'
    AND length(coalesce(data->>'whatsappNumber', '')) > 0
    AND (
      data->'durationMinutes' IS NULL
      OR jsonb_typeof(data->'durationMinutes') = 'null'
      OR (jsonb_typeof(data->'durationMinutes') = 'number'
          AND (data->>'durationMinutes') ~ '^[1-9][0-9]{0,5}$')
    )
  );

REVOKE ALL ON ALL TABLES IN SCHEMA bazaar FROM PUBLIC;


-- payments
-- Apply after base.sql to an isolated rehearsal database only.
CREATE TABLE bazaar.payment_orders (
  id uuid PRIMARY KEY,
  shopper text NOT NULL REFERENCES bazaar.shoppers(id),
  request_id uuid NOT NULL,
  amount bigint NOT NULL CHECK (amount BETWEEN 100 AND 100000000),
  items jsonb NOT NULL CHECK (jsonb_typeof(items)='array'),
  provider_order text NOT NULL UNIQUE,
  provider_payment text UNIQUE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','paid','cancelled','expired','failed','review')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now()+interval '15 minutes',
  UNIQUE(shopper,request_id)
);
CREATE INDEX payment_history ON bazaar.payment_orders(shopper,created_at DESC);
CREATE UNIQUE INDEX one_checkout ON bazaar.payment_orders(shopper) WHERE status='pending';
CREATE INDEX payment_expiry ON bazaar.payment_orders(expires_at) WHERE status='pending';
CREATE TABLE bazaar.payment_events (
  event_hash text PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES bazaar.payment_orders(id),
  received_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON bazaar.payment_orders, bazaar.payment_events FROM PUBLIC;


-- reset
-- Rehearsal only. Apply after the private shopper schema.
CREATE TABLE bazaar.password_resets (
  shopper text PRIMARY KEY REFERENCES bazaar.shoppers(id) ON DELETE CASCADE,
  digest text UNIQUE NOT NULL,
  expires bigint NOT NULL
);
ALTER TABLE bazaar.password_resets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON bazaar.password_resets FROM PUBLIC;


-- photos
-- Apply after design_requests. Provision private Supabase Storage bucket
-- design-references (5 MiB, image/webp) separately. No browser storage grants.
create table bazaar.reference_photos (
  id uuid primary key,
  request_id text references bazaar.design_requests(id) on delete set null,
  state text not null check(state in ('pending','ready','retired')),
  created_at timestamptz not null default now()
);
alter table bazaar.reference_photos enable row level security;
revoke all on bazaar.reference_photos from public;
create unique index one_active_reference on bazaar.reference_photos(request_id) where state='ready';
create index reference_cleanup on bazaar.reference_photos(state,created_at);


-- preview-grants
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


-- constraints
-- Full PostgreSQL only (requires btree_gist). Apply after runtime.sql.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Validates every referenced field sequentially before constructing tsrange.
-- Returns NULL on invalid/non-Confirmed payloads so GiST never raises cast errors.
CREATE OR REPLACE FUNCTION bazaar.appointment_slot(payload jsonb)
RETURNS tsrange
LANGUAGE plpgsql
IMMUTABLE
STRICT
AS $$
DECLARE
  v_date text;
  v_time text;
  v_dur_node jsonb;
  v_dur int;
  v_start timestamp;
BEGIN
  IF jsonb_typeof(payload) <> 'object' THEN
    RETURN NULL;
  END IF;

  IF payload->>'status' <> 'Confirmed'
     OR length(btrim(coalesce(payload->>'serviceId', ''))) = 0 THEN
    RETURN NULL;
  END IF;

  v_date := payload->>'eventDate';
  v_time := payload->>'timeSlot';
  IF NOT bazaar.is_valid_iso_date(v_date)
     OR coalesce(v_time, '') !~ '^([01]\d|2[0-3]):[0-5]\d$' THEN
    RETURN NULL;
  END IF;

  v_dur_node := payload->'durationMinutes';
  IF v_dur_node IS NULL OR jsonb_typeof(v_dur_node) = 'null' THEN
    -- Preserve full-day blocking when Confirmed appointment has no approved duration.
    v_start := make_timestamp(
      split_part(v_date, '-', 1)::int,
      split_part(v_date, '-', 2)::int,
      split_part(v_date, '-', 3)::int,
      0, 0, 0
    );
    RETURN tsrange(v_start, v_start + interval '1 day', '[)');
  END IF;

  IF jsonb_typeof(v_dur_node) <> 'number'
     OR (payload->>'durationMinutes') !~ '^[1-9][0-9]{0,5}$' THEN
    RETURN NULL;
  END IF;

  v_dur := (payload->>'durationMinutes')::int;
  v_start := make_timestamp(
    split_part(v_date, '-', 1)::int,
    split_part(v_date, '-', 2)::int,
    split_part(v_date, '-', 3)::int,
    split_part(v_time, ':', 1)::int,
    split_part(v_time, ':', 2)::int,
    0
  );
  RETURN tsrange(v_start, v_start + make_interval(mins => v_dur), '[)');
END;
$$;

ALTER TABLE bazaar.appointments
  ADD CONSTRAINT appointments_no_confirmed_overlap
  EXCLUDE USING gist (
    service WITH =,
    bazaar.appointment_slot(data) WITH &&
  )
  WHERE (data->>'status' = 'Confirmed');

REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA bazaar FROM PUBLIC,anon,authenticated,service_role;

-- inventory_sync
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


-- cod_orders
-- Additive proposal after base.sql and provision of bazaar_runtime.
-- Preview runtime can read history only. Do not grant it checkout writes.

CREATE TABLE bazaar.cod_orders (
  id uuid PRIMARY KEY,
  shopper text NOT NULL REFERENCES bazaar.shoppers(id),
  request_id uuid NOT NULL,
  request_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'Order Placed'
    CHECK (status IN ('Order Placed','Confirmed','Packed','Out for Delivery','Delivered','Cancelled')),
  collected_at timestamptz CHECK (collected_at IS NULL OR status='Delivered'),
  payment_method text NOT NULL DEFAULT 'COD' CHECK (payment_method='COD'),
  fulfilment text NOT NULL DEFAULT 'Delivery' CHECK (fulfilment='Delivery'),
  delivery jsonb NOT NULL CHECK (jsonb_typeof(delivery)='object'),
  items jsonb NOT NULL CHECK (jsonb_typeof(items)='array' AND jsonb_array_length(items)>0),
  shipping_paise bigint NOT NULL CHECK (shipping_paise>=0),
  total_paise bigint NOT NULL CHECK (total_paise>shipping_paise AND total_paise<=9007199254740991),
  UNIQUE(shopper,request_id)
);
CREATE INDEX cod_orders_history ON bazaar.cod_orders(shopper,created_at DESC);
REVOKE ALL ON bazaar.cod_orders FROM PUBLIC, bazaar_runtime;
CREATE TABLE bazaar.cod_events(
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES bazaar.cod_orders,
  action text NOT NULL CHECK(action IN ('Order Placed','Confirmed','Packed','Out for Delivery','Delivered','Cancelled','COD collected')),
  actor text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(order_id,action)
);
REVOKE ALL ON bazaar.cod_events FROM PUBLIC,bazaar_runtime;
GRANT SELECT(id,shopper,created_at,status,collected_at,shipping_paise,total_paise,items) ON bazaar.cod_orders TO bazaar_runtime;



-- delivery_draft
-- The immutable approval snapshot can only be set by a separately authorized migration.
-- No runtime grants allow writing approved. Editing or deactivating fails closed.
CREATE TABLE bazaar.delivery_draft (
  singleton boolean PRIMARY KEY CHECK (singleton),
  draft jsonb CHECK (jsonb_typeof(draft)='object'),
  approved jsonb CHECK (jsonb_typeof(approved)='object'),
  active boolean NOT NULL DEFAULT false,
  CHECK (NOT active OR (approved IS NOT NULL AND draft IS NOT NULL AND approved=draft)),
  changed_at timestamptz
);
INSERT INTO bazaar.delivery_draft(singleton) VALUES(true);
REVOKE ALL ON bazaar.delivery_draft FROM PUBLIC, anon, authenticated, bazaar_runtime;
GRANT SELECT(singleton,draft,approved,active), UPDATE(draft,active,changed_at) ON bazaar.delivery_draft TO bazaar_runtime;

-- One optional saved delivery address per customer. No access for the preview runtime.
CREATE TABLE bazaar.delivery_addresses (
  shopper text PRIMARY KEY REFERENCES bazaar.shoppers(id) ON DELETE CASCADE,
  details jsonb NOT NULL CHECK (jsonb_typeof(details)='object')
);
REVOKE ALL ON bazaar.delivery_addresses FROM PUBLIC, anon, authenticated, bazaar_runtime;

REVOKE SELECT ON bazaar.payment_orders FROM bazaar_owner;
GRANT SELECT(items,status) ON bazaar.payment_orders TO bazaar_owner;
REVOKE bazaar_owner FROM CURRENT_USER;
DO $$ BEGIN IF has_schema_privilege('anon','bazaar','USAGE') OR has_schema_privilege('authenticated','bazaar','USAGE') OR has_table_privilege('bazaar_runtime','bazaar.cod_orders','INSERT') OR has_any_column_privilege('bazaar_runtime','bazaar.inventory','UPDATE') THEN RAISE EXCEPTION 'Unsafe grants'; END IF; END $$;
-- Inspect effective permissions after removing temporary memberships.
DO $check$
DECLARE
  r text;
  f record;
BEGIN
  FOR f IN SELECT * FROM (VALUES
    ('bazaar.sync_inventory_metadata(text,text,integer,numeric,boolean,numeric,date,date,text,text,timestamptz,text[],text[])'::regprocedure,'bazaar_owner','bazaar_catalog_sync'),
    ('bazaar.set_inventory_physical_stock(text,integer)'::regprocedure,'bazaar_owner','bazaar_admin_stock')
  ) AS expected(fn,owner_name,caller) LOOP
    IF NOT EXISTS (SELECT FROM pg_proc p WHERE p.oid=f.fn AND p.proowner=f.owner_name::regrole AND p.prosecdef)
       OR EXISTS (SELECT FROM pg_proc p, LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
                  WHERE p.oid=f.fn AND (a.grantee NOT IN (p.proowner,f.caller::regrole) OR (a.grantee<>p.proowner AND a.is_grantable)))
    THEN RAISE EXCEPTION 'Unexpected owner or ACL for %',f.fn; END IF;
    FOREACH r IN ARRAY ARRAY['bazaar_owner','bazaar_runtime','bazaar_catalog_sync','bazaar_admin_stock','anon','authenticated','service_role'] LOOP
      IF has_function_privilege(r,f.fn,'EXECUTE') IS DISTINCT FROM (r IN (f.owner_name,f.caller))
         OR (r=f.caller AND NOT has_schema_privilege(r,(SELECT pronamespace FROM pg_proc WHERE oid=f.fn),'USAGE'))
      THEN RAISE EXCEPTION 'Incorrect execution privileges for % on %',r,f.fn; END IF;
    END LOOP;
  END LOOP;
  IF has_schema_privilege('bazaar_owner','bazaar','CREATE')
     OR EXISTS (SELECT FROM pg_roles WHERE rolname='bazaar_session_reader')
     OR EXISTS (SELECT FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='admin_session_active')
     -- PG17 grants CREATEROLE creators ADMIN only via the bootstrap superuser.
     -- Accept only that exact grant, never a surviving SET or INHERIT grant.
     OR EXISTS (SELECT FROM pg_auth_members m JOIN pg_roles b ON b.oid=m.roleid
                WHERE left(b.rolname,7)='bazaar_' AND
                  (m.member<>current_user::regrole OR m.grantor<>10 OR NOT m.admin_option
                   OR m.set_option OR m.inherit_option))
     OR EXISTS (SELECT FROM pg_roles b WHERE left(b.rolname,7)='bazaar_' AND
                (b.rolcanlogin OR b.rolsuper OR b.rolbypassrls OR b.rolcreaterole OR b.rolcreatedb OR b.rolreplication
                 OR (NOT (SELECT rolsuper FROM pg_roles WHERE rolname=current_user)
                     AND (pg_has_role(current_user,b.oid,'SET') OR pg_has_role(current_user,b.oid,'USAGE')))))
  THEN RAISE EXCEPTION 'Unexpected role, RPC or temporary privileges'; END IF;
  FOR r IN SELECT rolname FROM pg_roles WHERE left(rolname,7)='bazaar_' LOOP
    IF has_schema_privilege(r,'auth','CREATE')
       OR EXISTS (SELECT FROM pg_class WHERE relnamespace='auth'::regnamespace AND relkind IN ('r','p')
                  AND (has_any_column_privilege(r,oid,'SELECT,INSERT,UPDATE,REFERENCES')
                       OR has_table_privilege(r,oid,'DELETE,TRUNCATE,TRIGGER')))
    THEN RAISE EXCEPTION 'Unexpected managed access for %',r; END IF;
  END LOOP;
END $check$;

-- Approval gate. Default is rollback. No inventory data or login roles are created.
ROLLBACK;
BEGIN READ ONLY;
SET LOCAL statement_timeout='15s';
DO $$ BEGIN IF current_setting('server_version_num')::integer / 10000 <> 17 OR to_regnamespace('bazaar') IS NOT NULL OR EXISTS(SELECT 1 FROM pg_roles WHERE left(rolname,7)='bazaar_') OR EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='admin_session_active') THEN RAISE EXCEPTION 'Unexpected target'; END IF; END $$;
DO $$ BEGIN IF (SELECT count(*) FROM pg_tables WHERE schemaname='public')<>17 OR (SELECT count(*) FROM public.products)<>17 OR (SELECT count(*) FROM public.categories)<>3 OR (SELECT count(*) FROM public.product_media)<>22 OR (SELECT count(*) FROM public.admin_users)<>1 OR (SELECT count(*) FROM public.admin_users JOIN auth.users USING(id))<>1 OR (SELECT count(*) FROM storage.objects)<>28 OR (SELECT count(*) FROM storage.buckets)<>3 OR NOT EXISTS(SELECT FROM storage.buckets WHERE id='custom-references' AND public=false) THEN RAISE EXCEPTION 'Baseline mismatch'; END IF; END $$;
SELECT has_database_privilege(current_user,current_database(),'CREATE') AS database_create,
 has_schema_privilege(current_user,'public','CREATE') AS public_create,
 (SELECT rolcreaterole FROM pg_roles WHERE rolname=current_user) AS can_create_roles;
ROLLBACK;
