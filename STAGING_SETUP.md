# MRCAS Bazaar staging setup

**Decision: ready for isolated authentication and shopping-list validation; not ready for college-wide checkout.** This is a static audit of the local staging worktree, not a statement about what is installed in the new remote project. No SQL, remote checks or deployments were run.

## Configuration (names only)

| Component | Configure for staging | Conditional / optional |
|---|---|---|
| Storefront, at Vite build time | VITE_API_URL (HTTPS API including /api/v1), VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY | VITE_SITE_URL (canonical storefront), VITE_WHATSAPP_NUMBER and VITE_UPI_ID (replace development defaults before enabling these actions) |
| Admin, at Vite build time | VITE_API_URL, VITE_CUSTOMER_URL (storefront origin) | Its example also lists VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY; the current admin runtime uses the backend API, not these two variables. |
| Express runtime | NODE_ENV (production mode, not a staging enum), SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, CORS_ORIGIN (comma-separated exact storefront and admin HTTPS origins) | PORT, PRODUCT_IMAGE_MB, PAYMENT_MODE; ALLOW_DEMO_MODE should be disabled, DEMO_AUTH_SECRET is for local demo auth only. DATA_DIR selects the local catalogue directory, not a database connection. |
| Initial admin CLI only | INITIAL_SUPER_ADMIN_EMAIL, INITIAL_SUPER_ADMIN_PASSWORD plus the server Supabase URL and service-role key | INITIAL_SUPER_ADMIN_NAME |

Use the same staging project for client and server. All VITE-prefixed configuration is public. Keep privileged keys and bootstrap credentials out of both frontend builds, Git and logs. No direct PostgreSQL connection string is read by these application packages.

## Schema and policy review

Under supabase/migrations, execution order by filename is:

1. 001_initial_schema.sql — catalogue, makers, media/credits, admin profiles, customers, coupons, orders/items, custom requests, bookings, blocked dates, reviews, banners, audit logs and counters.
2. 002_rls_policies.sql — public visibility and admin role policies.
3. 003_storage_buckets.sql — storage buckets and object access.
4. 004_functions_triggers.sql — timestamps, order numbering and stock function.
5. 005_product_offers.sql — product offer fields.
6. 006_product_catalogue.sql — catalogue and media metadata.
7. 007_product_entry.sql — additional product entry fields.
8. 008_customer_shopping.sql — cart and wishlist. Present locally but not tracked in the inspected Git index: a deployment from the current committed revision cannot assume it exists.

Do not include supabase/proposals (remediation and rollback, not numbered migrations to execute), supabase/tests (disposable fixtures), or supabase/seed (optional category data) in this sequence. Do not blindly replay migrations on a partially initialized database.

**Gaps:** Shopping has an auth.users foreign key, owner-only USING and WITH CHECK and authenticated SELECT/INSERT/UPDATE grants. Emptying a list does not require DELETE. Orders and order_items exist, but there is no equivalent complete customer-owned checkout flow. Do not grant broad customer access to fix this. Bookings exist, but there is no managed services catalogue table in the migration sequence; application settings and non-product campaigns also need a defined persistent home. Review the pending security proposal against the final schema, including execution privileges on order-number and stock functions and column exposure on publicly readable tables. A service-role API bypasses RLS: it must independently enforce authorization and published/consent rules. Remote schema, policies, Auth settings and storage permissions are unverified.

## What is actually connected?

| Flow | Static finding |
|---|---|
| Register / confirm / log in / recover | Storefront AuthPage calls Supabase Auth directly; CustomerAuth restores sessions and subscribes to changes. Confirmation email delivery, recovery redirects and session renewal depend on project configuration. |
| Cart / wishlist | The signed-in browser reads its own customer_shopping row, initializes it if absent, and updates only the affected column. The database policy is the authorization boundary. Concurrent devices changing the same list can still overwrite each other. |
| Checkout | **Not a Supabase order transaction.** Express verifies the customer token and can read products from Supabase, but withCatalogue still merges getDemoStore into the response model. Order creation inserts into the local orders array and calls saveDemoStore. SQL order/stock objects alone do not connect this route to PostgreSQL. Do not accept real payments or promise stock reservation. |

## Demo dependencies and local URLs

The server mode label is not proof of durable persistence. Inspect server/src/store/catalogue.js, demoStore.js, productPhotos.js, middleware/authenticate.js and routes/auth.routes.js, admin.routes.js and public.routes.js. Demo auth is separate from customer Supabase Auth. Local JSON, backups, sample settings, services, bookings, requests, coupons, reviews, order tracking and audit paths must not become staging systems of record. The storefront also imports client/src/data/seedData.js; fallback values or a demo QR can make incomplete configuration look functional. Both frontend public image directories contain a demo payment QR. Backend test fixtures are not deployment data.

The API fallback is http://localhost:5000/api/v1; the admin storefront link defaults to http://localhost:5173. The checkout page contains visible development instructions pointing at http://localhost:5174. Replace runtime fallbacks by setting build-time configuration; configuration alone will not remove hardcoded checkout copy. Local Vite settings, examples, test URLs and documentation are not necessarily runtime blockers. The appendix identifies source locations without reproducing configuration lines or URL credentials.

## Next steps, in order (not executed)

1. Review the exact staging release contents, including untracked auth/shopping files and migration 008. Keep environment files and local data out of the release.
2. Before any database change, have the staging owner verify the project identity, applied migration history and backup/restore plan. Rehearse 001–008 on a disposable instance. Review policy/function grants, then approve and apply only missing migrations to staging in order. Do not apply the proposal wholesale.
3. Set the per-component environment names above. Set Auth Site URL to the staging storefront; allow its confirmation and /reset-password callbacks, configure email delivery and verify both flows. Bootstrap the first admin privately; remove one-time credentials afterward.
4. Before enabling checkout, implement server-owned transactional order/item creation, inventory checks and deductions, rollback and retry/idempotency. Migrate or explicitly disable remaining demo-dependent workflows; use durable image storage, approved catalogue data and verified payment details. Do not upload the local JSON as a substitute.
5. Build both frontends with staging settings. Configure SPA route fallback, API HTTPS access and exact CORS origins. Verify no browser request goes to loopback and no private keys appear in client assets.
6. With two disposable staging accounts, verify confirmation, sign-in, refresh, recovery, logout, list persistence and cross-user denial. Check admin role boundaries, media visibility, concurrent orders, failed-payment handling and order persistence after backend restart. Keep checkout closed until these checks pass.

## Loopback inventory (tracked and nonignored application/configuration/documentation text)

- "admin/.env.example":2 - localhost:5000
- "admin/.env.example":3 - localhost:5173
- "admin/src/config/roles.js":1 - localhost:5000
- "admin/src/config/roles.js":2 - localhost:5173
- "admin/vite.config.js":12 - localhost:5000
- "client/.env.example":4 - localhost:5000
- "client/.env.example":9 - localhost:5173
- "client/src/config/constants.js":1 - localhost:5000
- "client/src/config/constants.js":4 - localhost:5173
- "client/src/pages/customer/CartCheckoutPage.jsx":372 - localhost:5174
- "client/vite.config.js":12 - localhost:5000
- "docs/phase2-foundation-hardening.md":73 - localhost
- "docs/product-management.md":5 - localhost:5174, localhost:5173
- "docs/project-audit.md":66 - localhost
- "README.md":22 - localhost:5000
- "server/.env.example":6 - localhost:5173, localhost:5174, 127.0.0.1:5173, 127.0.0.1:5174
- "server/src/config/env.js":14 - localhost:5173, localhost:5174, 127.0.0.1:5173, 127.0.0.1:5174
- "server/src/server.js":5 - localhost
- "server/src/store/productPhotos.js":34 - localhost
