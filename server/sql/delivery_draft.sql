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
