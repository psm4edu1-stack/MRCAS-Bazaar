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
