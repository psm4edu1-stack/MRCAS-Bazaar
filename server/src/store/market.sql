PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS shoppers (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS shopper_profiles (
  shopper TEXT PRIMARY KEY REFERENCES shoppers(id) ON DELETE CASCADE,
  name TEXT NOT NULL, phone TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  digest TEXT PRIMARY KEY, shopper TEXT NOT NULL REFERENCES shoppers(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS cart_lines (
  shopper TEXT NOT NULL REFERENCES shoppers(id) ON DELETE CASCADE,
  id TEXT NOT NULL, product TEXT NOT NULL, options TEXT NOT NULL, qty INTEGER NOT NULL CHECK(qty BETWEEN 1 AND 50),
  PRIMARY KEY(shopper,id), UNIQUE(shopper,product,options)
);
CREATE TABLE IF NOT EXISTS wishes (
  shopper TEXT NOT NULL REFERENCES shoppers(id) ON DELETE CASCADE, product TEXT NOT NULL,
  PRIMARY KEY(shopper,product)
);
CREATE TABLE IF NOT EXISTS styling (
  id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data))
);
CREATE UNIQUE INDEX IF NOT EXISTS styling_name ON styling(lower(json_extract(data,'$.name')));
CREATE TABLE IF NOT EXISTS unavailable_dates (
  id TEXT PRIMARY KEY, date TEXT NOT NULL UNIQUE, reason TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS appointments (
  id TEXT PRIMARY KEY, shopper TEXT REFERENCES shoppers(id) ON DELETE SET NULL,
  service TEXT NOT NULL REFERENCES styling(id), data TEXT NOT NULL CHECK(json_valid(data))
);
CREATE UNIQUE INDEX IF NOT EXISTS appointment_repeat ON appointments(
  service,json_extract(data,'$.whatsappNumber'),json_extract(data,'$.eventDate'),json_extract(data,'$.timeSlot')
) WHERE json_extract(data,'$.status') <> 'Cancelled';
CREATE TABLE IF NOT EXISTS design_requests (id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)));
CREATE TABLE IF NOT EXISTS applied (version TEXT PRIMARY KEY);
