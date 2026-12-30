-- Additive proposal after base.sql and provision of bazaar_runtime.
-- Preview runtime can read history only. Do not grant it checkout writes.
BEGIN;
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
COMMIT;
