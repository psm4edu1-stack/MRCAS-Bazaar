# MRCAS Bazaar staging preview

Use the standalone preview on Node 24. It serves one catalogue page and GET /api/v1/storefront on loopback. It never starts the normal API, React apps, login, payment or JSON store. No Supabase account details or remote state were available during setup.

## Connect from PowerShell

1. Confirm the project reference in your **staging** dashboard. Use only public-safe test data. In SQL Editor inspect [check-preview.sql](../supabase/check-preview.sql) and run its read-only checks. Inspect each result separately if the editor shows only the last result.
2. **Empty dedicated project only** — run `node supabase/preview.mjs | Set-Clipboard` from the repo root. Paste into a new staging SQL Editor tab, review the entire transaction, then manually run once. This installs the schema and staging grants. Skip this step entirely if already set up. Never run the ordinary migrations on top. No seed, bootstrap or customer signup is required. See the checklist below for an existing or partial database.
3. In Connect / API Keys copy the project URL and **publishable** key from the same project. Create the ignored file `server/.env.staging.local` with only these two lines, filling in the values after the equals signs. Use the hosted HTTPS URL without a trailing slash and a key starting with `sb_publishable_`. Keep the Data API enabled for public. No secret, legacy JWT, database password or user token is accepted by this preview.

```dotenv
SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
```

4. From the repo root run `npm.cmd --prefix server run staging`. On a fresh checkout first install dependencies with `npm.cmd --prefix server ci`. Visit http://127.0.0.1:5050 and refresh to reload. Stop with Ctrl+C. A successful empty list means no rows visible to anon. A 503 means check the project, key, grants, schema and Data API. Never fix a 503 by adding a privileged key.

## Migration and verification checklist

- Confirm the target, save a backup of any existing schema, data and storage before changes, and compare migration history, constraints, functions, grants, RLS and buckets. An existing database with equivalent read permissions and schema can be previewed without applying SQL. On differences stop and prepare a reviewed incremental migration. Never reset, reseed, replace buckets or bypass the empty-project guard. A direct SQL Editor install does not record CLI migration history. Record it before any future CLI deployment.
- [preview.mjs](../supabase/preview.mjs) prints one transaction from 001 schema, 002 RLS, 003 buckets, 004 routines, 005 offers, 006 catalogue and 007 draft entry, then limits browser roles. It refuses existing public tables, relevant functions, storage policies, buckets or auth users. Original 003 updates matching buckets, 004 replaces triggers, 006 backfills makers and changes grants, and 007 enforces unique nonblank SKUs. Do not run files from proposals or seed. On error inspect the failure and roll back any open transaction.
- Run check-preview.sql again. Expect all 17 application tables with RLS enabled, only categories, products and product_media readable by anon at column level, no signed-in table access or app writes, and no execute for either browser role on generate_order_number, decrement_product_stock, reserve_catalogue_stock or save_catalogue_product. The two admin lookup helpers are used by RLS. Review any extra routines, views or policies. Check preview_products and preview_images are restrictive. The storage policy blocks direct object operations including listing for both roles. Public object URLs are still public.
- Original 002 alone permits broader reads including consented archived makers, media, approved reviews, banners and blocked dates. It does not limit columns. 006 revokes some mutations but leaves the order-number routine exposed under default grants. Normal server catalogue reads use a privileged client that bypasses RLS. The preview uses anon and returns only active, undeleted products in active categories, with product-level offers. Verify against known staging rows. No product data is inserted automatically.
- A compatible schema requires products.category_id referencing categories.id via products_category_id_fkey, product_media.product_id referencing products.id, the publication and pricing columns from 001/005/006 and the read grants above. An empty catalogue is valid. Never use real personal data in this preview.

## Environment and authentication audit

| Process | Variables |
|---|---|
| Standalone preview | Only the two server fields above. No client or admin env file. |
| Normal customer client | VITE_API_URL defaults to /api/v1. See [interactive demo](marketplace.md) for proxy selection and account storage. |
| Normal admin | VITE_API_URL and VITE_CUSTOMER_URL default to the local API and http://localhost:5173. No direct Supabase client. |
| Full API, separate environment | SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY in server/.env only. Set NODE_ENV=production and MARKET_DATA_DIR to a private persistent directory for production. Optional PORT, CORS_ORIGIN, PRODUCT_IMAGE_MB and PAYMENT_MODE. PAYMENT_MODE does not disable orders. ALLOW_DEMO_MODE=true and DEMO_AUTH_SECRET are local demo settings only. INITIAL_SUPER_ADMIN_EMAIL, INITIAL_SUPER_ADMIN_PASSWORD and optional INITIAL_SUPER_ADMIN_NAME belong to the separate bootstrap command. |

Never put private keys in VITE_* or a frontend directory. The Vite guard rejects known private names and key formats. Production and incomplete full-server setups fail closed. Tests ignore real project configuration. Admin login uses signInWithPassword, an active admin_users record keyed by auth.users.id, JWT validation and role checks. The standalone preview has no customer authentication. See [marketplace](marketplace.md) for the separate customer identity store and session protections.

## Catalogue data sources outside preview

- The full API loads server/.env independently of the working directory. It never reads .env.staging.local. Without full credentials startup stops unless local demo is explicitly enabled. Local demo requires an existing valid server/data/demo-store.json. Missing or damaged data returns 503. Restore only a verified backup if that local dataset is needed.
- In Supabase mode, server/src/store/catalogue.js loads products, embedded product_media, categories, makers and per-product offers from PostgreSQL. Public reads filter to active products in active categories and active consenting makers. Admin catalogue, category dependencies (including banner links) and catalogue overview use PostgreSQL. Product audit inserts follow the product RPC separately. A failed audit insert returns a warning after a successful save.
- The interactive storefront reads services, blocked dates and customer data from SQLite. Campaigns, reviews and order reports still require the legacy demo store. Checkout remains disabled in Supabase mode.
- Storage 003 defines public product-media (10 MiB), public site-assets (5 MiB) and private custom-references (5 MiB, authorized signed access only). ProductPhotos code accepts up to five still JPEG, PNG or WebP files, 8 MiB each by default, and writes 1920 and 480 pixel maximum-width WebP variants. Preview reads the first image by display_order from product_media using media_url and alt_text. The preview accepts same-project public product-media URLs and the eight explicitly listed local SVG placeholders for the [college demo](college-demo.md). No upload is required. Keep sensitive or unpublished media out of public buckets.

References from Supabase cover [key types](https://supabase.com/docs/guides/getting-started/api-keys), [Data API access](https://supabase.com/docs/guides/database/secure-data) and [bucket visibility](https://supabase.com/docs/guides/storage/buckets/fundamentals).
