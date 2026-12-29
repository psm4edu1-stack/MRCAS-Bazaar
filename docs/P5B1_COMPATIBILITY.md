# P5B.1 · mrcas-bazaar-staging compatibility review

Application revision `62f770f`. The project owner's hosted inspection of the Mumbai staging project found **0 of 14 required tables in `bazaar`**. Preserve all 17 existing public application tables, their data and the administrator's Auth identity. Matching public names do not confirm compatible definitions. The absence of tables does not establish whether the schema or runtime role exists.

Production startup is blocked because the readiness query references all ten base tables. The remaining four tables support payments, recovery and private photos. No hosted changes were made during this audit.

## P5A rehearsal evidence

All 20 focused tests across eight suites passed. Provider calls used test doubles. PostgreSQL 18.4 passed the five scripts, restricted-role, ownership, booking and stock race checks on a disposable cluster. A synthetic dump restored into a second database on that cluster matched all 14 tables under the runtime role. Inventory deletion was denied and a stock update rolled back. The rehearsal reused the cluster role and did not test hosted Auth, Storage recovery or customer migration.

## Inspection first

1. Confirm the existing staging project and region in the dashboard. Open SQL Editor, new query. Run [P5B1_INSPECTION.sql](P5B1_INSPECTION.sql) through COMMIT in one execution. It reads catalogues only. Sections without entries are omitted. If the editor hides results after COMMIT, use the report statement alone. The two commented, optional aggregate and bucket queries can run separately after checking their column names.
2. Inspect 01–05 for actual table kinds, column types, defaults, generated fields, FKs, checks and valid unique or partial indexes. In 06–11 compare RLS enabled and forced flags, policies, schema usage, role memberships and effective privileges including stock-only updates. Check 12–13 for function signatures, execution rights, security definer functions and triggers. Review function implementations privately for drift. Check exposed Data API schemas in dashboard settings separately.
3. Keep results restricted. Expressions and policies may contain literals. Share only redacted deltas. No connection string, JWT, storage path, customer row or function body is needed. Missing metadata or insufficient visibility means unknown. The script was tested locally on empty PGlite and with the five private scripts, not on hosted Supabase.

## Compatibility map

| Hosted public model from migrations | Application requirement | Decision |
| --- | --- | --- |
| All 17 supplied names match 001 | 002 adds role helpers and policies, 003 Storage rules, 004 triggers and stock/order functions | Verify actual grants, RLS and triggers. Preserve existing rows and IDs. |
| products, categories, makers, product_media, product_credits | 005 offers, 006 catalogue fields, generated stock_status, thumbnail_url, storage_path, save_catalogue_product, 007 draft category and unique SKU | Check the schema, RPC permissions, credentials and media links. Never replay 006 blindly. It updates maker_id and changes grants and policies. |
| auth.users plus admin_users.id UUID | Supabase bearer validation and active admin profile | Keep the existing administrator. Verify identity link, role and login privately. Never promote a shopper. |
| customers.id UUID, unique phone, optional email | bazaar.shoppers.id text, unique lowercase email, salted scrypt, optional profile, digest-based cookie sessions | Different identities. Preserve canonical UUID strings where applicable. Never infer ownership from an email or phone alone. |
| products.stock_qty and decimal price | inventory.product text, integer stock and price_paise, options and active flag | Map canonical product UUID strings. Reconcile nulls, variants, offers and integer paise. Establish a single stock authority before checkout. No automatic synchronization established. |
| orders, order_items, order_counters | payment_orders UUID, JSON items, unique provider IDs and per-shopper requests, payment_events deduplication | No automatic public order mirror. Decide fulfillment and history ownership before accepting money. |
| service_bookings.service_id references products with broad slots, blocked_dates uses DATE | styling, appointments and unavailable_dates use text IDs, JSON and exact local times | Map each service and preserve slot semantics. Do not guess exact times. |
| custom_requests.customer_id UUID and reference_files array | design_requests uses text shopper FK and JSON, reference_photos uses UUID object IDs | No interchangeable ownership or object path. Keep legacy submissions blocked. |

## Conditional additive plan

The following is a planning order for a disposable clone. It is not an approved hosted migration. If objects already exist, compare definitions, ownership, grants and policies individually. Skip matches and stop on incompatible collisions. Do not hide drift with IF NOT EXISTS.

1. Confirm a separate private `bazaar` schema and non-owner `bazaar_runtime` role or plan only missing equivalents. No elevated privileges, browser grants, Data API exposure or runtime DDL. Separate the schema owner from the runtime login.
2. `server/sql/base.sql` defines shoppers, sessions, shopper_profiles, inventory, cart_lines, wishes, styling, unavailable_dates, appointments and design_requests. All ten are referenced by readiness. Also verify the public categories probe. Health does not prove writes or the other four tables.
3. `payments.sql` adds payment_orders and payment_events. `reset.sql` adds password_resets. `photos.sql` adds reference_photos. Reproduce reviewed constraints, helper indexes, expiry, uniqueness and RLS. These four tables are needed for full integration.
4. Use `runtime.sql` as the grant specification after those tables exist. Its referenced objects are mandatory for the unmodified script. Verify role membership and negative access tests. Only reset and photo metadata explicitly enable RLS in this set. Their backend policies permit cross-account maintenance. Express must enforce shopper ownership.
5. Preserve public tables. Add only reviewed missing catalogue prerequisites separately. Do not apply proposal 008 alongside this identity model. No table rewrite, reseed, bucket change or admin recreation is proposed.

## Private reference photographs

`server/src/routes/photos.js` requires the literal private bucket ID `design-references` and checks that ID at runtime. No bucket environment variable exists. The reported `custom-references` supports the 5 MiB limit and WebP output. Its other allowed formats do not enforce server-side sanitization by themselves. The handler checks MIME and decoded format, rejects animation, bounds pixels, re-encodes to WebP and stores a generated UUID key. It authorizes owner reads and admin reads for super_admin and cdft_admin.

**Reuse is conditional.** Migration 003 allows those admin roles direct Storage reads. Check all effective storage.objects policies, including broad permissive policies, and existing uses and objects. Require no direct browser access for application-private references. Do not revoke legacy permissions without impact review. If isolation is demonstrable, agree on an isolated namespace, coordinate a server bucket change covering upload, lookup, download and cleanup, and test unauthorized access, replacement, retirement and orphan deletion. Otherwise prefer the dedicated private design-references bucket after separate approval. Keep uploads disabled today until these checks pass.

## Server connection setup for an approved rehearsal

1. In the existing project's Connect panel select the database endpoint. For an IPv4-only persistent backend choose **Session pooler**, port 5432. Use Direct, port 5432, only when IPv6 or an existing supported IPv4 route is verified. Copy the actual host and database name, never infer them from Mumbai. Avoid transaction pooling for this initial rehearsal.
2. Obtain a dedicated least-privilege login with the runtime grants from the authorized owner. The local NOLOGIN group cannot authenticate by itself. Verify inheritance, RLS policy applicability and no owner, superuser or BYPASSRLS privileges. Do not use the dashboard owner password, API key or service key as a database password. If no authorized login exists, stop here.
3. In server-only secret settings set `MARKET_POSTGRES=true`. Build `MARKET_DATABASE_URL` privately as `postgresql://<encoded-user>:<encoded-password>@<dashboard-host>:5432/<database>`. Direct user is the login name. Shared session pooler user is `<login>.<project-ref>`. Percent-encode user and password components separately exactly once. No query, fragment, whitespace or sslmode suffix. Never paste the completed URI into chat, source, shell history or Vite.
4. The adapter verifies TLS and allows six pooled connections per process. Use the endpoint hostname. For a chain requiring a custom trust root, obtain the correct CA from Database settings and supply `MARKET_CA_PEM` as PEM with real or escaped newlines. Do not disable verification. Check available connections and network restrictions.
5. Supply `SUPABASE_URL` as the exact HTTPS origin without trailing slash and distinct `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` from that same project. Follow the [Render blueprint](../render.yaml) for `CORS_ORIGIN`, platform-provided `PORT` and all six mandatory safety flags. Production reads host variables directly. The local recovery file is unrelated.
6. On the authorized clone verify TLS, effective role, schema usage and grants, then health and storefront. Exercise synthetic ownership, session expiry, role denial, stock races, webhook replay, booking collisions, reset single use and private-photo isolation. Keep provider traffic mocked. Do not exercise writes on staging during this audit.

## Recovery and release gates

- Before any approved migration preserve a timestamped, encrypted backup with schema, data, roles/grants, Auth and configuration. Export actual Storage bytes separately with a protected checksum manifest. Verify the available recovery window. Record the current release and independently reconcile product, category, media and admin counts against the supplied 17, 3, 22 and 1.
- Restore into an isolated local PostgreSQL instance with compatible roles, extensions and managed dependencies. Use a restricted existing sandbox for platform-specific checks only after approval. Never restore over staging. Verify object checksums, relational links, policies and authentication. Local database recovery alone cannot certify hosted Auth and Storage.
- Rehearse the reviewed delta, compare before/after counts, test failed transaction rollback and restore a second copy. Freeze writes before any later cutover. Abort on ownership, policy, financial or count discrepancies. After a committed failure, isolate writes, preserve the delta and reconcile it against the verified previous release before reopening. Never drop shared tables as rollback.
- Outstanding code gates include cloud history returning an empty orders list, demo-only design submission eligibility, the disabled SQLite public design route, separate stock sources, development-only Razorpay, restricted Resend and production flags that reject enabling these features. Verify the release branch contains the approved revision.

References: [Supabase database connections and TLS](https://supabase.com/docs/guides/database/connecting-to-postgres), [backup scope](https://supabase.com/docs/guides/platform/backups).
