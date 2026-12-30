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

-- Existing website orders retain their shopper. Never treat an unlinked order as a website sale.
ALTER TABLE bazaar.cod_orders ADD CONSTRAINT cod_channel_identity CHECK (
  (channel='website' AND shopper IS NOT NULL AND recorded_by IS NULL)
  OR (channel='whatsapp' AND shopper IS NULL AND nullif(btrim(recorded_by),'') IS NOT NULL)
);
-- Preview runtime stays strictly read-only on customer-visible fields.
COMMIT;
