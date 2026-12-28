# MRCAS Bazaar • Supabase handover

Work on college-feedback. Keep the standalone interactive-demo isolated. Customer React and admin React call Express under /api/v1. Customers use server-side sessions and HttpOnly cookies. Admins use Supabase Auth and Express role checks. The Supabase catalogue is separate from private checkout inventory. SQLite remains the default shopper store until PostgreSQL is explicitly selected.

## Local setup

1. Use Node 24 and run `npm ci` in server, client and admin separately. From server run `npm test`. From client run `node --test src/services/storefront.test.js`. These checks need no provider credentials.
2. For a disposable native rehearsal, put initdb and pg_ctl on PATH and run `node tests/native-postgres.mjs` from server. This creates and removes its own loopback cluster. It uses synthetic records and a simulated payment gateway.
3. For hosted sandbox work, copy [the placeholder template](phase6.env.example) to the ignored server/.env only if that file is absent. Replace placeholders or remove optional lines. Use development mode and an isolated project. Set DISABLE_PURCHASES and DISABLE_SUBMISSIONS true. Keep payment and mail switches false. See [configuration](phase6a/configuration.md) for per-variable instructions. Normal startup does not load .env.mvp.local.
4. Set SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY from the same sandbox. Set MARKET_DATABASE_URL to a query-free URI for the dedicated backend login. Supply MARKET_CA_PEM if needed for verified TLS. Enable MARKET_POSTGRES only after schema checks. Keep credentials outside Vite and Git.
5. Run `npm run dev` in each directory in separate terminals, starting the server first, then client and admin. Use ports 5000, 5173 and 5174 respectively. Verify the customer /api proxy targets the intended local API. Use a sandbox admin with the appropriate role.

## PostgreSQL work

- [Adapter](../server/src/store/postgres.js) provides the TLS pool, transactions and schedule reads. [Customer routes](../server/src/routes/cloudCustomer.js) and [admin routes](../server/src/routes/admin.routes.js) share private records. Local tests covered ownership, bookings and inventory races on PostgreSQL 18.4. Managed TLS, grants and data import remain unverified.
- Only on an empty disposable target, provision a non-owner bazaar_runtime login without superuser or RLS bypass. As a separate owner run [server/sql](../server/sql) scripts in order, base.sql, payments.sql, reset.sql, photos.sql, runtime.sql. Stop if bazaar already exists. These scripts are a fresh schema, not an upgrade. Do not apply supabase/proposals/008_market.sql alongside them. It assumes Supabase Auth shopper identities.
- Preserve shopper IDs and password hash parameters, normalize emails with collision checks, convert JSON to JSONB and expire sessions at cutover. Quarantine unmatched owners. Reconcile service IDs, IST dates and bookings. Map catalogue products to inventory with approved stock, variant arrays and paise prices. Inventory synchronization is still pending.
- Before any authorized migration, verify encrypted off-repository backups of the database and private objects, rehearse restore and rollback, compare counts and ownership, and obtain separate production approval. Never copy customer data into fixtures. Keep the private schema outside public APIs. The runtime role has cross-account access, so verify Express ownership and admin checks plus denial for anonymous and authenticated direct clients.

## Private references and acceptance

Create a private design-references bucket with a 5 MiB object limit and image/webp only. Deny browser reads, listing and writes. Enable PRIVATE_PHOTOS_ENABLED on the sandbox after policy checks. [Photo routes](../server/src/routes/photos.js) validate JPEG, PNG or WebP inputs and re-encode to WebP under random names. Use synthetic images. Check owner access, second-account denial, authorized staff access, accounts-role denial, spoofed and oversized inputs, replacement, deletion and orphan cleanup. Confirm retention rules before real uploads.

Repeat sandbox checks for account isolation, admin updates, simultaneous bookings, last-item reservations, duplicate payment callbacks, password expiry, reuse and session revocation. Open submission guards only for scoped sandbox checks. Verify cookie persistence through the intended proxy. Razorpay remains test-only. Resend accepted one authorized email but delivery status was unavailable. Do not send more mail or activate paid services as part of setup.
