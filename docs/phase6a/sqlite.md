# Development snapshot
Stable source digests before and after inspection. Temporary DB plus WAL with rebuilt shared memory. Read only.
- development.sqlite 4096 bytes
- development.sqlite-shm 32768 bytes
- development.sqlite-wal 206032 bytes

## shoppers (1)
```sql
CREATE TABLE shoppers (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, password_hash TEXT NOT NULL
)
```

## sessions (1)
```sql
CREATE TABLE sessions (
  digest TEXT PRIMARY KEY, shopper TEXT NOT NULL REFERENCES shoppers(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
)
```

## cart_lines (0)
```sql
CREATE TABLE cart_lines (
  shopper TEXT NOT NULL REFERENCES shoppers(id) ON DELETE CASCADE,
  id TEXT NOT NULL, product TEXT NOT NULL, options TEXT NOT NULL, qty INTEGER NOT NULL CHECK(qty BETWEEN 1 AND 50),
  PRIMARY KEY(shopper,id), UNIQUE(shopper,product,options)
)
```

## wishes (0)
```sql
CREATE TABLE wishes (
  shopper TEXT NOT NULL REFERENCES shoppers(id) ON DELETE CASCADE, product TEXT NOT NULL,
  PRIMARY KEY(shopper,product)
)
```

## styling (4)
```sql
CREATE TABLE styling (
  id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data))
)
```

## unavailable_dates (0)
```sql
CREATE TABLE unavailable_dates (
  id TEXT PRIMARY KEY, date TEXT NOT NULL UNIQUE, reason TEXT NOT NULL
)
```

## appointments (1)
```sql
CREATE TABLE appointments (
  id TEXT PRIMARY KEY, shopper TEXT REFERENCES shoppers(id) ON DELETE SET NULL,
  service TEXT NOT NULL REFERENCES styling(id), data TEXT NOT NULL CHECK(json_valid(data))
)
```

## design_requests (0)
```sql
CREATE TABLE design_requests (id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)))
```

## applied (1)
```sql
CREATE TABLE applied (version TEXT PRIMARY KEY)
```

## shopper_profiles (0)
```sql
CREATE TABLE shopper_profiles (
  shopper TEXT PRIMARY KEY REFERENCES shoppers(id) ON DELETE CASCADE,
  name TEXT NOT NULL, phone TEXT NOT NULL
)
```

## styling_name (-)
```sql
CREATE UNIQUE INDEX styling_name ON styling(lower(json_extract(data,'$.name')))
```

## appointment_repeat (-)
```sql
CREATE UNIQUE INDEX appointment_repeat ON appointments(
  service,json_extract(data,'$.whatsappNumber'),json_extract(data,'$.eventDate'),json_extract(data,'$.timeSlot')
) WHERE json_extract(data,'$.status') <> 'Cancelled'
```
Integrity and FK checks passed. Designs missing owner = 0

Appointments without linked shopper = 1
Shoppers matching expected salt/hash lengths = 1
Triggers = 0