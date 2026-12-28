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
REVOKE ALL ON ALL TABLES IN SCHEMA bazaar FROM PUBLIC;
