-- Optional after base migration. Rehearsal only. Keep the mapping on application rollback.
BEGIN;
-- Run as the same schema migrator that created shoppers.
CREATE TABLE IF NOT EXISTS bazaar.phone_identities (
  shopper text PRIMARY KEY REFERENCES bazaar.shoppers(id) ON DELETE CASCADE,
  subject uuid NOT NULL UNIQUE,
  phone text NOT NULL UNIQUE CHECK(phone ~ '^[6-9][0-9]{9}$'),
  verified_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON bazaar.phone_identities FROM PUBLIC, bazaar_runtime;
GRANT SELECT, INSERT(shopper,subject,phone) ON bazaar.phone_identities TO bazaar_runtime;
ROLLBACK;
