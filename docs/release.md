# Release and recovery runbook

## Local integration

Use Node 24. Keep the private staging files described in [publishing](publishing.md) outside version control. Check the environment examples in server, client and admin. For a fresh checkout install all three lockfiles with npm ci in the respective folders. From the repository root use separate terminals.

```powershell
npm.cmd --prefix client run build
npm.cmd --prefix server run marketplace
```

Open http://127.0.0.1:5052. The first launch adds the empty shopper_profiles table if missing. SQLite startup retains existing rows. Keep server/data outside the web root. For the separate admin portal use the default shared local data directory and run each command in its own terminal.

```powershell
npm.cmd --prefix server run staging:admin
npm.cmd --prefix admin run staging
```

Open http://localhost:5175. Admin saves can change staging. Publish only approved items. The document review workflow is local to staging administration. Check [publishing](publishing.md) for review steps and image visibility.

## P5A hosting and integration gates

The current API uses PostgreSQL for shopper data, Supabase for catalogue and admin identity, and two independent Vite sites. Keep the public demo unchanged. Developer 1 owns the hosting checks. Developer 2 must review the database plan and supply hosted evidence. No dashboard values or hosted access have been verified here.

### Redacted settings

| Location | Exact names | Requirement and verification |
| --- | --- | --- |
| Render blueprint | `NODE_VERSION`, `NODE_ENV`, `MARKET_POSTGRES` | Node >=24.16.0 <25, production, true. Use the existing blueprint settings. |
| Render runtime | `PORT`, `RENDER`, `RENDER_EXTERNAL_URL` | Platform supplied. Require a valid listener port. Check the external HTTPS origin added to CORS. |
| Render server only | `MARKET_DATABASE_URL`, `MARKET_CA_PEM` | Required secret PostgreSQL URL with user, password, host and database. No query or fragment. Use the restricted runtime login. Supply the CA only for a private trust chain. Verify TLS, grants and capacity for six connections per process. |
| Render server only | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Required HTTPS project origin, anon key and distinct privileged secret from the same project. Verify admin identity, profile roles and catalogue access. Never expose service credentials to Vite. |
| Render | `CORS_ORIGIN` | Required comma-separated storefront and admin HTTPS origins without paths, wildcards or trailing slashes. |
| Render | `DISABLE_PURCHASES`, `DISABLE_SUBMISSIONS` | Both required true. |
| Render | `ALLOW_DEMO_MODE`, `RAZORPAY_TEST_ENABLED`, `RESET_TEST_ENABLED`, `PRIVATE_PHOTOS_ENABLED` | All required false. Production rejects other settings. |
| Render | `PRODUCT_IMAGE_MB`, `PAYMENT_MODE` | Optional. Defaults are 8 and upi_manual. Neither enables checkout. Omit `MARKET_DATA_DIR` and `DEMO_AUTH_SECRET`. |
| Isolated provider tests only | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Keep off Render. Development gateway accepts test credentials only. Keep secrets server-side. |
| Restricted recovery only | `RESEND_API_KEY`, `RESET_FROM`, `RESET_TEST_TO`, `RESET_ORIGIN` | Secret key, verified sender, private test recipient and approved storefront origin. Omit for this release. Production ignores local recovery files. |
| Vercel both | `VITE_API_URL` | Public /api/v1. Enable source outside root and system environment variables. |
| Vercel admin | `VERCEL`, `VITE_CUSTOMER_URL` | Platform indicator and required public HTTPS storefront origin. No trailing slash. |
| Vercel customer | `VITE_RAZORPAY_TEST`, `VITE_SITE_URL` | false and optional public HTTPS site origin. Build controls `VITE_READ_ONLY_PREVIEW`. |
| Vercel unused | `VITE_CONTACT_PHONE`, `VITE_WHATSAPP_NUMBER`, `VITE_UPI_ID`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Leave unset for this rehearsal. |

### Database, storage and rollback

1. Freeze the candidate revision. Inventory existing shopper IDs, profiles, catalogue IDs, inventory, appointment slots, design ownership and outstanding payments. Resolve unmatched rows before import. Keep shopper credentials separate from Supabase admin identities.
2. Before any approved change, freeze writes and take encrypted, access-controlled backups of source data, PostgreSQL including grants, Auth configuration and users, and actual Storage objects with checksums. Retain the previous release and settings. Rehearse recovery to a separate project.
3. On a disposable clone only, create a non-owner `bazaar_runtime` role without elevated privileges. Review `server/sql/` in order — `base.sql`, `payments.sql`, `reset.sql`, `photos.sql`, `runtime.sql`. These are rehearsal scripts. Do not rerun over an existing schema or combine with proposal 008. A reviewed production migration and import are still required.
4. Verify 14 tables, grants, constraints and runtime writes. Keep schema `bazaar` outside browser APIs. Only reset and photo tables explicitly enable RLS in this set. Backend runtime policies allow cross-account maintenance, so test ownership in Express with two synthetic users. Confirm browser roles cannot access private rows or objects.
5. Provision private `design-references` separately with 5 MiB limit, image/webp only and no browser grants. Verify public and unrelated-user denial, authorized admin read, replacement, deletion and cleanup in isolation. Reconcile object UUIDs against metadata. Keep catalogue media separate.
6. Check row counts, identities, totals, stock, overlap prevention, duplicate event handling, expired reset rejection and session revocation. Test restore and rollback on the clone. Record evidence and obtain approval before cutover.
7. Abort on readiness failure, access leakage, incorrect totals or missing objects. Roll back uncommitted transactions. After commit, stop traffic and writes, preserve intervening changes, restore the prior revision against a verified separate copy and reconcile writes before reopening. Never overwrite the source or switch the production API to SQLite.

### Local evidence at 62f770f

Twenty tests passed across eight backend suites covering accounts, cloud admin, reset, payments, photos, roles, the catalogue and preview guards. Provider calls used test doubles. Reset and photo tests used PGlite. No hosted provider was exercised.

From `server`, `node tests/native-postgres.mjs` creates a disposable loopback cluster. PostgreSQL 18.4 passed the five scripts, restricted role, ownership, booking and stock races. A separate temporary extension ran `pg_dump -Fc` and `pg_restore --single-transaction --exit-on-error` into another database on the same disposable cluster. All 14 tables matched under the runtime role. Inventory deletion was denied and a stock update rolled back. This rehearsal reused the cluster role and excluded hosted Auth, Storage and real customer migration.

### Hosting acceptance after approval

1. Confirm the release branch contains the reviewed changes. The blueprint targets `college-feedback`. Keep auto-deploy off. Render Free web service, root `server`, `npm ci --omit=dev`, `node src/server.js`, no disk. Verify `/api/v1/health` returns 200 and no-store, then verify storefront, restricted database writes and persistence after restart. Check 503 on dependency loss only on a clone.
2. Use separate Vercel Vite projects rooted at `client` and `admin`, Node 24, `npm ci --include=dev`, `npm run build`, output `dist`. Follow [the routing matrix](vercel-readiness.md). Rewrite /api/v1/:path* first to the fixed approved HTTPS Render host with the same path. Include the bare API base. Keep API errors out of SPA rewrites. Test refresh on /account, /reset-password and /orders.
3. Through each browser origin verify method, query, body, Origin, Authorization, X-MRCAS, Cookie and Set-Cookie forwarding. Check no caching and no redirects to the backend. Check allowed preflight, rejected foreign Origin (403), credentialed response headers and client IP rate limits through the real proxy chain.
4. Test synthetic customer login, Secure HttpOnly host-only SameSite=Lax cookie, session reload, logout, missing X-MRCAS denial and cross-user isolation. Check admin bearer login, missing credentials (401), unauthorized role (403) and permitted access. Confirm blocked checkout, mail, photos and submissions. Do not issue real provider requests.
5. A public catalogue-only release needs explicit scope approval and a verified read-only boundary. Disabled submissions do not prevent customer registration or administrator writes. The full release needs approved payment, recovery and private upload flows, cloud order history and design-request routing. Changing flags alone cannot enable them.

## Legacy source backup and migration proposals

The following historical procedures concern local source preservation and earlier identity proposals. They do not implement the current private PostgreSQL import. Keep the historical Auth mapping separate pending Developer 2 review.

Keep archives on encrypted, access-restricted storage. The full SQLite backup contains personal data and credential hashes. Never place it or any generated files in a repository, web directory or browser bundle. From the project root choose a fresh private destination.

```powershell
$backup = Join-Path $env:LOCALAPPDATA ("MRCAS-backups/" + (Get-Date -Format yyyyMMdd-HHmmss))
node server/src/scripts/prepare-market.mjs server/data/development.sqlite $backup
```

For a hosted snapshot select the actual persistent market.sqlite source. The tool uses the SQLite online backup API, checks integrity and foreign keys, and produces counts and an identity template. Protect sessions in the backup. Never transfer sessions or passwords to Supabase Auth.

Before any remote change, obtain a recoverable Supabase backup covering PostgreSQL, Auth and Storage objects. Restore to an isolated project and verify schema versions, extensions, triggers, RLS grants, row counts and object checksums. A service key alone is insufficient to attest to a complete restore. No remote restore was performed here.

The current public.customers schema requires unique phones. SQLite shoppers have unique emails and optional profiles. The existing service_bookings table references product IDs and broad slots, while SQLite uses styling IDs and exact local times. Preserve exact times, status and original references. Keep legacy guest requests unowned pending manual verification. Resolve reused numbers and unmatched products manually.

Use an approved invitation or recovery process and independently verify each identity. Map each source shopper UUID to exactly one verified Auth UUID in a private copy of identity-template.json. Use a fresh second destination and provide the verified mapping as the third argument to the preparation script. It produces private-stage.json without sessions, salts or password hashes.

The SQL in supabase/proposals/market-stage.sql is a rehearsal only. Load the JSON texts from private-stage.json and counts.json into psql variables stage_json and counts_json in a protected session on a clone. Disable query and console logging of sensitive values. Never pass real payloads as command-line arguments. The proposal validates ownership, product and service links and table totals, then rolls back. Raw staging is denied to browser roles. The owner-read policy is a proposal with no live grants. Test signed-in customers, admins, anonymous access and service roles against the actual clone before any future cutover.

No cutover script runs at startup. Keep SQLite authoritative until approval. At cutover freeze writes, take final snapshots, reconcile counts and totals and compare each ownership mapping. If any check fails abort the transaction and keep the previous app and disk. After a committed cutover, freeze both sides, archive intervening writes, restore the previous release against a verified separate copy and reconcile all new writes before reopening. Never overwrite the original disk or reset a shared database.
