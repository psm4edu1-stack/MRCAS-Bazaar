-- Isolated rehearsal only. Replaces the conflicting 008 identity model. Never auto-run.
CREATE SCHEMA bazaar;
REVOKE ALL ON SCHEMA bazaar FROM PUBLIC;
CREATE TABLE bazaar.shoppers(id text PRIMARY KEY,email text NOT NULL UNIQUE CHECK(email=lower(email)),salt text NOT NULL,password_hash text NOT NULL);
CREATE TABLE bazaar.sessions(digest text PRIMARY KEY,shopper text NOT NULL REFERENCES bazaar.shoppers ON DELETE CASCADE,expires bigint NOT NULL);
CREATE INDEX session_owner ON bazaar.sessions(shopper);
CREATE INDEX expiry ON bazaar.sessions(expires);
CREATE TABLE bazaar.shopper_profiles(shopper text PRIMARY KEY REFERENCES bazaar.shoppers ON DELETE CASCADE,name text NOT NULL,phone text NOT NULL);
CREATE TABLE bazaar.inventory(product text PRIMARY KEY,stock integer NOT NULL CHECK(stock>=0),price_paise bigint NOT NULL CHECK(price_paise>0), name text NOT NULL,active boolean NOT NULL DEFAULT false);
ALTER TABLE bazaar.inventory
  ADD COLUMN sizes text[] NOT NULL DEFAULT '{}',
  ADD COLUMN colours text[] NOT NULL DEFAULT '{}';
CREATE TABLE bazaar.cart_lines(shopper text REFERENCES bazaar.shoppers ON DELETE CASCADE,id text,product text NOT NULL,qty integer NOT NULL CHECK(qty BETWEEN 1 AND 50),options jsonb NOT NULL,PRIMARY KEY(shopper,id),UNIQUE(shopper,product,options));
CREATE TABLE bazaar.wishes(shopper text REFERENCES bazaar.shoppers ON DELETE CASCADE,product text,PRIMARY KEY(shopper,product));
CREATE TABLE bazaar.styling(id text PRIMARY KEY,data jsonb NOT NULL);
CREATE UNIQUE INDEX styling_name ON bazaar.styling(lower(data->>'name'));
CREATE TABLE bazaar.unavailable_dates(id text PRIMARY KEY,date text UNIQUE NOT NULL,reason text NOT NULL);
CREATE TABLE bazaar.appointments(id text PRIMARY KEY,shopper text REFERENCES bazaar.shoppers ON DELETE SET NULL,service text NOT NULL REFERENCES bazaar.styling,data jsonb NOT NULL);
CREATE INDEX booking_owner ON bazaar.appointments(shopper);
CREATE UNIQUE INDEX appointment_start ON bazaar.appointments(service,(data->>'eventDate'),(data->>'timeSlot')) WHERE data->>'status' IN ('Pending','Confirmed');
CREATE TABLE bazaar.design_requests(id text PRIMARY KEY,shopper text REFERENCES bazaar.shoppers ON DELETE SET NULL,data jsonb NOT NULL);
CREATE INDEX design_owner ON bazaar.design_requests(shopper);

-- Pure Gregorian calendar validator; PL/pgSQL prevents planner predicate reordering.
CREATE OR REPLACE FUNCTION bazaar.is_valid_iso_date(val text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
STRICT
AS $$
DECLARE
  v_y int;
  v_m int;
  v_d int;
  v_max_d int;
BEGIN
  IF val !~ '^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$' THEN
    RETURN false;
  END IF;

  v_y := split_part(val, '-', 1)::int;
  v_m := split_part(val, '-', 2)::int;
  v_d := split_part(val, '-', 3)::int;

  v_max_d := CASE
    WHEN v_m IN (4, 6, 9, 11) THEN 30
    WHEN v_m = 2 THEN
      CASE
        WHEN (v_y % 400 = 0 OR (v_y % 4 = 0 AND v_y % 100 <> 0)) THEN 29
        ELSE 28
      END
    ELSE 31
  END;

  RETURN v_d <= v_max_d;
END;
$$;

ALTER TABLE bazaar.unavailable_dates
  ADD CONSTRAINT unavailable_dates_valid_day
  CHECK (bazaar.is_valid_iso_date(date));

ALTER TABLE bazaar.styling
  ADD CONSTRAINT styling_json_shape CHECK (
    jsonb_typeof(data) = 'object'
    AND data->>'id' = id
    AND jsonb_typeof(data->'isActive') = 'boolean'
    AND (NOT (data ? 'name') OR length(btrim(data->>'name')) > 0)
    AND (
      data->'startingPrice' IS NULL
      OR jsonb_typeof(data->'startingPrice') = 'null'
      OR (jsonb_typeof(data->'startingPrice') = 'number'
          AND (data->>'startingPrice') ~ '^(0|[1-9][0-9]{0,9})(\.[0-9]{1,2})?$')
    )
    AND (
      data->'durationMinutes' IS NULL
      OR jsonb_typeof(data->'durationMinutes') = 'null'
      OR (jsonb_typeof(data->'durationMinutes') = 'number'
          AND (data->>'durationMinutes') ~ '^[1-9][0-9]{0,5}$')
    )
  );

ALTER TABLE bazaar.appointments
  ADD CONSTRAINT appointments_json_shape CHECK (
    jsonb_typeof(data) = 'object'
    AND data->>'id' = id
    AND data->>'serviceId' = service
    AND data->>'status' IN ('Pending', 'Confirmed', 'Completed', 'Cancelled')
    AND bazaar.is_valid_iso_date(data->>'eventDate')
    AND data->>'timeSlot' ~ '^([01]\d|2[0-3]):[0-5]\d$'
    AND length(coalesce(data->>'whatsappNumber', '')) > 0
    AND (
      data->'durationMinutes' IS NULL
      OR jsonb_typeof(data->'durationMinutes') = 'null'
      OR (jsonb_typeof(data->'durationMinutes') = 'number'
          AND (data->>'durationMinutes') ~ '^[1-9][0-9]{0,5}$')
    )
  );

REVOKE ALL ON ALL TABLES IN SCHEMA bazaar FROM PUBLIC;
