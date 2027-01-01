-- Run as the private schema migrator. Use the rollback rehearsal first.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '15s';
CREATE TABLE bazaar.google_identities (
  subject text PRIMARY KEY,
  shopper text NOT NULL UNIQUE REFERENCES bazaar.shoppers(id)
);
REVOKE ALL ON bazaar.google_identities FROM PUBLIC, anon, authenticated, service_role;
ALTER TABLE bazaar.google_identities ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON bazaar.google_identities TO bazaar_runtime;
CREATE POLICY google_read ON bazaar.google_identities FOR SELECT TO bazaar_runtime USING (true);
CREATE POLICY google_link ON bazaar.google_identities FOR INSERT TO bazaar_runtime WITH CHECK (true);

CREATE TABLE bazaar.google_proofs (
  digest text PRIMARY KEY CHECK (length(digest)=43),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload)='object'),
  expires timestamptz NOT NULL DEFAULT (clock_timestamp()+interval '5 minutes')
);
CREATE INDEX google_proof_expiry ON bazaar.google_proofs(expires);
ALTER TABLE bazaar.google_proofs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON bazaar.google_proofs FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, DELETE, INSERT(digest,payload) ON bazaar.google_proofs TO bazaar_runtime;
CREATE POLICY proof_read ON bazaar.google_proofs FOR SELECT TO bazaar_runtime USING (true);
CREATE POLICY proof_issue ON bazaar.google_proofs FOR INSERT TO bazaar_runtime WITH CHECK (true);
CREATE POLICY proof_consume ON bazaar.google_proofs FOR DELETE TO bazaar_runtime USING (true);

-- Keep password UPDATE and legacy reset table access off the runtime role.
-- No caller-supplied shopper id. Consume the linked, unexpired proof exactly once.
CREATE FUNCTION bazaar.finish_google_reset(ticket text, new_salt text, new_hash text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $reset$
DECLARE receipt jsonb;
BEGIN
  IF length(new_salt) IS DISTINCT FROM 43 OR new_hash IS NULL OR new_hash !~ '^[a-f0-9]{128}$'
    THEN RETURN false; END IF;
  DELETE FROM bazaar.google_proofs
    WHERE digest=ticket AND expires>clock_timestamp() AND payload ? 'reset'
    RETURNING payload INTO receipt;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE bazaar.shoppers s SET salt=new_salt, password_hash=new_hash
    FROM bazaar.google_identities g
    WHERE g.subject=receipt->>'subject' AND g.shopper=s.id AND s.id=receipt->>'reset'
      AND s.email NOT LIKE '%@google.mrcas.invalid'
      AND encode(sha256(convert_to(s.password_hash,'UTF8')),'hex')=receipt->>'proof';
  IF NOT FOUND THEN RETURN false; END IF;
  DELETE FROM bazaar.sessions WHERE shopper=receipt->>'reset';
  DELETE FROM bazaar.password_resets WHERE shopper=receipt->>'reset';
  RETURN true;
END $reset$;
REVOKE ALL ON FUNCTION bazaar.finish_google_reset(text,text,text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION bazaar.finish_google_reset(text,text,text) TO bazaar_runtime;
COMMIT;
