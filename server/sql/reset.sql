-- Rehearsal only. Apply after the private shopper schema.
CREATE TABLE bazaar.password_resets (
  shopper text PRIMARY KEY REFERENCES bazaar.shoppers(id) ON DELETE CASCADE,
  digest text UNIQUE NOT NULL,
  expires bigint NOT NULL
);
ALTER TABLE bazaar.password_resets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON bazaar.password_resets FROM PUBLIC;
