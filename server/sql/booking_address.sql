-- Add after legacy imports. Addresses stay in the existing private appointment snapshot.
-- Historical bookings may have only venueAddress and email. Never backfill them.
BEGIN;
CREATE OR REPLACE FUNCTION bazaar.check_booking_address()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE
  address jsonb := NEW.data->'serviceAddress';
  field text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (OLD.data->'serviceAddress') IS DISTINCT FROM address THEN
      RAISE EXCEPTION 'Booking address is immutable' USING ERRCODE='23514';
    END IF;
    RETURN NEW;
  END IF;
  IF jsonb_typeof(address) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Service address required' USING ERRCODE='23514';
  END IF;
  FOREACH field IN ARRAY ARRAY['house','street','area','landmark','city','state','pin'] LOOP
    CONTINUE WHEN field='landmark' AND NOT (address ? field);
    IF jsonb_typeof(address->field) IS DISTINCT FROM 'string'
      OR length(address->>field)>120 OR (address->>field) ~ '[[:cntrl:]]'
      OR (field <> 'landmark' AND (address->>field) !~ '[^[:space:]]') THEN
      RAISE EXCEPTION 'Invalid service address field' USING ERRCODE='23514';
    END IF;
  END LOOP;
  IF (address->>'pin') !~ '^[1-9][0-9]{5}$'
    OR address - ARRAY['house','street','area','landmark','city','state','pin'] <> '{}'::jsonb
    OR (address->>'state') NOT IN (
      'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam',
      'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu',
      'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
      'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh',
      'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
      'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
      'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'
    ) THEN
    RAISE EXCEPTION 'Invalid service address' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION bazaar.check_booking_address() FROM PUBLIC;
CREATE OR REPLACE TRIGGER appointment_address
  BEFORE INSERT OR UPDATE OF data ON bazaar.appointments
  FOR EACH ROW EXECUTE FUNCTION bazaar.check_booking_address();
COMMIT;
