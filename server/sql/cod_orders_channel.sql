-- Additive migration after cod_orders.sql to support admin-recorded WhatsApp orders
-- using the exact same authoritative cod_orders and inventory tables.
BEGIN;
ALTER TABLE bazaar.cod_orders
  ALTER COLUMN shopper DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS channel text NOT NULL DEFAULT 'website'
    CHECK (channel IN ('website', 'whatsapp')),
  ADD COLUMN IF NOT EXISTS recorded_by text;

CREATE UNIQUE INDEX IF NOT EXISTS cod_orders_admin_request
  ON bazaar.cod_orders(request_id)
  WHERE shopper IS NULL;

-- Preview runtime stays strictly read-only on customer-visible fields.
COMMIT;
