BEGIN;
CREATE TABLE bazaar.google_identities (
  subject text PRIMARY KEY,
  shopper text NOT NULL UNIQUE REFERENCES bazaar.shoppers(id)
);
REVOKE ALL ON bazaar.google_identities FROM PUBLIC;
ALTER TABLE bazaar.google_identities ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON bazaar.google_identities TO bazaar_runtime;
CREATE POLICY google_read ON bazaar.google_identities FOR SELECT TO bazaar_runtime USING (true);
CREATE POLICY google_link ON bazaar.google_identities FOR INSERT TO bazaar_runtime WITH CHECK (true);
COMMIT;
