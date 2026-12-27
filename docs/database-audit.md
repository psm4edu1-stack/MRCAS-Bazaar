# Stage 9A architecture and database audit

The working tree started with 85 Git status entries. Preserve these edits. React and Vite power client and admin. Express server/src/app.js mounts customer, public and administrator routes. Existing catalogue.js reads Supabase. authenticateAdmin checks Supabase tokens and active trusted roles. Customer routes use salted scrypt and hashed expiring cookie sessions in market.js. public.routes.js, admin.routes.js and slots.js also access local services, requests and appointments. The legacy demoStore.js uses JSON and disk media. productPhotos.js and service uploads need review before serverless use. Do not enable demo mode in production.

Inspected server, client and admin manifests, scripts, test inventory, config names, migrations 001–007, existing prepare-market.mjs exporter, market-stage.sql and review-only security proposal. Prior proposals are separate from deployed policy evidence. Original server/data/development.sqlite is the source. Three bazaar-test-* SQLite copies were backed up separately and excluded. No other application SQLite files identified before testing.

## SQLite snapshot

Each definition below includes data types, constraints and indexes. Nullable fields follow SQLite rules. No foreign key or integrity violations. No normalized shopper email duplicates or malformed addresses detected. The password fields and session digest remain in protected backups only. No timestamps are fabricated for cart or saved items.

### shoppers · 1 · credential → members plus verified Auth

~~~sql
CREATE TABLE shoppers (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, password_hash TEXT NOT NULL
)
~~~

### sessions · 1 · credential → expire at approved cutover

~~~sql
CREATE TABLE sessions (
  digest TEXT PRIMARY KEY, shopper TEXT NOT NULL REFERENCES shoppers(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
)
~~~

### cart_lines · 0 · private → lines

~~~sql
CREATE TABLE cart_lines (
  shopper TEXT NOT NULL REFERENCES shoppers(id) ON DELETE CASCADE,
  id TEXT NOT NULL, product TEXT NOT NULL, options TEXT NOT NULL, qty INTEGER NOT NULL CHECK(qty BETWEEN 1 AND 50),
  PRIMARY KEY(shopper,id), UNIQUE(shopper,product,options)
)
~~~

### wishes · 0 · private → wishes

~~~sql
CREATE TABLE wishes (
  shopper TEXT NOT NULL REFERENCES shoppers(id) ON DELETE CASCADE, product TEXT NOT NULL,
  PRIMARY KEY(shopper,product)
)
~~~

### styling · 4 · published fields only → styling

~~~sql
CREATE TABLE styling (
  id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data))
)
CREATE UNIQUE INDEX styling_name ON styling(lower(json_extract(data,'$.name')))
~~~

### unavailable_dates · 0 · internal → unavailable_dates

~~~sql
CREATE TABLE unavailable_dates (
  id TEXT PRIMARY KEY, date TEXT NOT NULL UNIQUE, reason TEXT NOT NULL
)
~~~

### appointments · 1 · private → appointments

~~~sql
CREATE TABLE appointments (
  id TEXT PRIMARY KEY, shopper TEXT REFERENCES shoppers(id) ON DELETE SET NULL,
  service TEXT NOT NULL REFERENCES styling(id), data TEXT NOT NULL CHECK(json_valid(data))
)
CREATE UNIQUE INDEX appointment_repeat ON appointments(
  service,json_extract(data,'$.whatsappNumber'),json_extract(data,'$.eventDate'),json_extract(data,'$.timeSlot')
) WHERE json_extract(data,'$.status') <> 'Cancelled'
~~~

### design_requests · 0 · private → design_requests

~~~sql
CREATE TABLE design_requests (id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)))
~~~

### applied · 1 · internal → local version marker only

~~~sql
CREATE TABLE applied (version TEXT PRIMARY KEY)
~~~

### shopper_profiles · 0 · private → profiles

~~~sql
CREATE TABLE shopper_profiles (
  shopper TEXT PRIMARY KEY REFERENCES shoppers(id) ON DELETE CASCADE,
  name TEXT NOT NULL, phone TEXT NOT NULL
)
~~~

## Supabase public schema

All existing tables stay in place. API types from PostgREST. An asterisk means the API lists the field as required. Other fields may be nullable, generated or defaulted. Base DDL from 001 documents declared keys, nullability and uniqueness. Apply subsequent files 005–007 when reviewing changes. Live PostgreSQL constraints, grants, functions and RLS cannot be certified from REST. Check pg_catalog before approval. Empty tables have no rows to test. Duplicate and relationship checks below cover simple keys from the base definitions. Complex, partial, composite and later constraints still need a native dump.

### public.admin_users · 1 · restricted

id* uuid, full_name* text, email* text, department* text, role* text, is_active* boolean, created_at* timestamp with time zone, updated_at* timestamp with time zone

Duplicate keys 0, unresolved references 0, missing base required values 0.

~~~sql
id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    department TEXT NOT NULL CHECK (department IN ('CDFT', 'VisCom', 'CS', 'BBA DM', 'Accounts')),
    role TEXT NOT NULL CHECK (role IN ('super_admin', 'cdft_admin', 'viscom_admin', 'marketing_admin', 'accounts_admin')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
~~~

### public.audit_logs · 1 · restricted

id* uuid, admin_id uuid, action* text, entity_type* text, entity_id text, metadata* jsonb, created_at* timestamp with time zone

Duplicate keys 0, unresolved references 0, missing base required values 0.

~~~sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
~~~

### public.banners · 0 · mixed public and internal

id* uuid, title* text, subtitle text, image_url text, alt_text text, cta_text text, cta_link text, placement* text, sort_order* int32, is_active* boolean, created_at* timestamp with time zone, updated_at* timestamp with time zone

Duplicate keys 0, unresolved references 0, missing base required values 0.

~~~sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    subtitle TEXT,
    image_url TEXT,
    alt_text TEXT,
    cta_text TEXT,
    cta_link TEXT,
    placement TEXT NOT NULL DEFAULT 'hero' CHECK (placement IN ('hero', 'announcement', 'promo')),
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
~~~

### public.blocked_dates · 0 · restricted

id* uuid, blocked_date* date, reason* text, created_by uuid, created_at* timestamp with time zone

Duplicate keys 0, unresolved references 0, missing base required values 0.

~~~sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    blocked_date DATE NOT NULL UNIQUE,
    reason TEXT NOT NULL,
    created_by UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
~~~

### public.categories · 3 · mixed public and internal

id* uuid, name* text, slug* text, parent_id uuid, description text, image_url text, seo_title text, meta_description text, sort_order* int32, is_active* boolean, created_at* timestamp with time zone, updated_at* timestamp with time zone, tagline text, subcategory_labels jsonb

Duplicate keys 0, unresolved references 0, missing base required values 0.

~~~sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    parent_id UUID REFERENCES public.categories(id) ON DELETE CASCADE,
    description TEXT,
    image_url TEXT,
    seo_title TEXT,
    meta_description TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
~~~

### public.coupons · 0 · restricted

id* uuid, code* text, discount_type* text, value* numeric, min_order_amount* numeric, max_uses int32, used_count* int32, valid_from timestamp with time zone, valid_until timestamp with time zone, is_active* boolean, created_at* timestamp with time zone, updated_at* timestamp with time zone

Duplicate keys 0, unresolved references 0, missing base required values 0.

~~~sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    discount_type TEXT NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
    value NUMERIC(10, 2) NOT NULL CHECK (value > 0),
    min_order_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (min_order_amount >= 0),
    max_uses INTEGER CHECK (max_uses IS NULL OR max_uses > 0),
    used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
    valid_from TIMESTAMPTZ,
    valid_until TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
~~~

### public.custom_requests · 0 · restricted

id* uuid, request_number* text, product_id uuid, category_label* text, customer_id* uuid, customer_name* text, whatsapp_number* text, details* text, reference_files* text[], quantity* int32, needed_by date, whatsapp_consent* boolean, quoted_price numeric, advance_amount numeric, status* text, assigned_maker_id uuid, internal_notes text, created_at* timestamp with time zone, updated_at* timestamp with time zone

Duplicate keys 0, unresolved references 0, missing base required values 0.

~~~sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_number TEXT NOT NULL UNIQUE,
    product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
    category_label TEXT NOT NULL,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
    customer_name TEXT NOT NULL,
    whatsapp_number TEXT NOT NULL,
    details TEXT NOT NULL,
    reference_files TEXT[] NOT NULL DEFAULT '{}',
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    needed_by DATE,
    whatsapp_consent BOOLEAN NOT NULL DEFAULT true,
    quoted_price NUMERIC(10, 2) CHECK (quoted_price IS NULL OR quoted_price >= 0),
    advance_amount NUMERIC(10, 2) CHECK (advance_amount IS NULL OR advance_amount >= 0),
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'quoted', 'advance_paid', 'in_making', 'ready', 'delivered', 'cancelled')),
    assigned_maker_id UUID REFERENCES public.makers(id) ON DELETE SET NULL,
    internal_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
~~~

### public.customers · 0 · restricted

id* uuid, full_name* text, phone* text, email text, default_address text, pincode text, created_at* timestamp with time zone, updated_at* timestamp with time zone

Duplicate keys 0, unresolved references 0, missing base required values 0.

~~~sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL UNIQUE,
    email TEXT,
    default_address TEXT,
    pincode TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
~~~

### public.makers · 0 · mixed public and internal

id* uuid, name* text, department* text, year_of_study text, batch_year text, bio text, photo_url text, consent_given* boolean, status* text, created_at* timestamp with time zone, updated_at* timestamp with time zone, specialty text

Duplicate keys 0, unresolved references 0, missing base required values 0.

~~~sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    department TEXT NOT NULL CHECK (department IN ('CDFT', 'VisCom', 'CS', 'BBA DM')),
    year_of_study TEXT,
    batch_year TEXT,
    bio TEXT,
    photo_url TEXT,
    consent_given BOOLEAN NOT NULL DEFAULT false,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
~~~

### public.order_counters · 0 · restricted

yymm* text, last_seq* int32

Duplicate keys 0, unresolved references 0, missing base required values 0.

~~~sql
yymm TEXT PRIMARY KEY,
    last_seq INTEGER NOT NULL DEFAULT 0
~~~

### public.order_items · 0 · restricted

id* uuid, order_id* uuid, product_id* uuid, product_name_snapshot* text, qty* int32, unit_price* numeric, selected_size text, selected_colour text, personalisation_note text

Duplicate keys 0, unresolved references 0, missing base required values 0.

~~~sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
    product_name_snapshot TEXT NOT NULL,
    qty INTEGER NOT NULL CHECK (qty > 0),
    unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
    selected_size TEXT,
    selected_colour TEXT,
    personalisation_note TEXT
~~~

### public.orders · 0 · restricted

id* uuid, order_number* text, customer_id* uuid, customer_name* text, phone* text, email text, address text, pincode text, pickup_on_campus* boolean, shipping_fee* numeric, coupon_id uuid, discount_amount* numeric, subtotal* numeric, total* numeric, payment_method* text, payment_status* text, payment_reference text, order_status* text, notes text, created_at* timestamp with time zone, updated_at* timestamp with time zone

Duplicate keys 0, unresolved references 0, missing base required values 0.

~~~sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number TEXT NOT NULL UNIQUE,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
    customer_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    address TEXT,
    pincode TEXT,
    pickup_on_campus BOOLEAN NOT NULL DEFAULT true,
    shipping_fee NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
    coupon_id UUID REFERENCES public.coupons(id) ON DELETE SET NULL,
    discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
    subtotal NUMERIC(10, 2) NOT NULL CHECK (subtotal >= 0),
    total NUMERIC(10, 2) NOT NULL CHECK (total >= 0),
    payment_method TEXT NOT NULL DEFAULT 'upi_manual' CHECK (payment_method IN ('upi_manual', 'gateway', 'whatsapp')),
    payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
    payment_reference TEXT,
    order_status TEXT NOT NULL DEFAULT 'new' CHECK (order_status IN ('new', 'confirmed', 'packed', 'ready_for_pickup', 'shipped', 'delivered', 'cancelled')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
~~~

### public.product_credits · 0 · mixed public and internal

id* uuid, product_id* uuid, maker_id* uuid, role* text

Duplicate keys 0, unresolved references 0, missing base required values 0.

~~~sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    maker_id UUID NOT NULL REFERENCES public.makers(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('made_by', 'photographed_by')),
    UNIQUE (product_id, maker_id, role)
~~~

### public.product_media · 22 · mixed public and internal

id* uuid, product_id* uuid, media_url* text, media_type* text, alt_text* text, display_order* int32, uploaded_by uuid, created_at* timestamp with time zone, thumbnail_url text, storage_path text

Duplicate keys 0, unresolved references 0, missing base required values 0.

~~~sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    media_url TEXT NOT NULL,
    media_type TEXT NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
    alt_text TEXT NOT NULL,
    display_order INTEGER NOT NULL DEFAULT 0,
    uploaded_by UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
~~~

### public.products · 17 · mixed public and internal

id* uuid, category_id uuid, name* text, slug* text, short_description text, long_description text, care_instructions text, price numeric, product_type text, stock_qty int32, low_stock_threshold int32, lead_time_days int32, colours* jsonb, sizes* jsonb, is_bestseller* boolean, is_customisable* boolean, seo_title text, meta_description text, status* text, created_at* timestamp with time zone, updated_at* timestamp with time zone, offer_enabled* boolean, offer_price numeric, offer_start_date date, offer_end_date date, subcategory_id uuid, subcategory text, maker_id uuid, sku text, material text, dimensions text, weight text, delivery_info text, video_url text, photographer_name text, deleted_at timestamp with time zone, is_featured* boolean, compare_at_price numeric, stock_status text

Duplicate keys 0, unresolved references 0, missing base required values 17. These are eight low_stock_threshold and nine lead_time_days nulls explicitly permitted by migration 006. Adjusted missing required count is zero.

~~~sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    short_description TEXT,
    long_description TEXT,
    care_instructions TEXT,
    price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
    product_type TEXT NOT NULL DEFAULT 'ready' CHECK (product_type IN ('ready', 'custom', 'service')),
    stock_qty INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
    low_stock_threshold INTEGER NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
    lead_time_days INTEGER NOT NULL DEFAULT 3 CHECK (lead_time_days >= 0),
    colours JSONB NOT NULL DEFAULT '[]'::jsonb,
    sizes JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_bestseller BOOLEAN NOT NULL DEFAULT false,
    is_customisable BOOLEAN NOT NULL DEFAULT false,
    seo_title TEXT,
    meta_description TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
~~~

### public.reviews · 0 · restricted

id* uuid, product_id uuid, order_id uuid, reviewer_name* text, rating* int32, text* text, approved* boolean, created_at* timestamp with time zone

Duplicate keys 0, unresolved references 0, missing base required values 0.

~~~sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
    order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
    reviewer_name TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    text TEXT NOT NULL,
    approved BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
~~~

### public.service_bookings · 0 · restricted

id* uuid, booking_number* text, service_id* uuid, customer_id* uuid, customer_name* text, whatsapp_number* text, event_date* date, time_slot* text, venue_type* text, venue_address text, people_count* int32, notes text, advance_paid* numeric, total_amount numeric, status* text, created_at* timestamp with time zone, updated_at* timestamp with time zone

Duplicate keys 0, unresolved references 0, missing base required values 0.

~~~sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_number TEXT NOT NULL UNIQUE,
    service_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
    customer_name TEXT NOT NULL,
    whatsapp_number TEXT NOT NULL,
    event_date DATE NOT NULL,
    time_slot TEXT NOT NULL CHECK (time_slot IN ('Morning', 'Afternoon', 'Evening')),
    venue_type TEXT NOT NULL DEFAULT 'campus' CHECK (venue_type IN ('campus', 'external')),
    venue_address TEXT,
    people_count INTEGER NOT NULL DEFAULT 1 CHECK (people_count > 0),
    notes TEXT,
    advance_paid NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (advance_paid >= 0),
    total_amount NUMERIC(10, 2) CHECK (total_amount IS NULL OR total_amount >= 0),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
~~~

## Compatibility

Existing phone-unique public.customers requires a name and phone. It cannot safely represent an email-only account. public.service_bookings requires a product UUID and Morning, Afternoon or Evening. SQLite styling is independent with HH:mm times. Keep these cloud tables intact. Reuse products, media, categories, Auth and admin_users. Do not merge customers by phone or repurpose product IDs as services. Public settings were accessible. Auth identities and logs are restricted. Only limited identity metadata was exported.

