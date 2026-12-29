# P6A · Integration and deployment readiness

Reviewed 29 December 2026 for the 30 December 2026, 09:00 IST deadline. Repository inspection only. No provider dashboard, remote database, live demo or physical device was tested here.

**Decision — hold transactional release.** The published storefront previews delivery-only Cash on Delivery (COD). It cannot submit orders. Developer 2's expected branch is absent. A protected, submission-disabled rehearsal needs verified private tables first. A separate static demonstration is the fallback after the corrections and approvals below. If neither passes, leave the current site unchanged and present the local preview with synthetic data.

## Integration baseline

Remote heads checked with `git ls-remote --heads origin`. The local tracking tips matched. Counts exclude the working copy, including the preserved unstaged docs/release.md.

| Branch | Commit | Commits unique to base / feature | Files changed from base |
|---|---|---|---|
| feature/payments-recovery | 0bb8bd9d0dafec270afac98c9b25ef1d14d28868 | 0 / 0 | 0 |
| college-feedback | 8b9708b0a0f00ef63a3a3ec7294ec10456e036d1 | 0 / 9 | 27 |
| main | 802de149651c42ccf201ae0fd498ecc4871ee9f3 | 0 / 16 | 208 |

Both bases are ancestors. There are no competing commits on either base at this snapshot. The final appendix lists both deltas. Main lacks the seven earlier checkpoints through ownership assignment, including the earlier demo and QA changes. The nine feature commits progress from P1 payment simulation and P2 recovery through Render, Vercel, production safeguards, rehearsal documentation, WhatsApp preparation, delivery-only COD and P5E.2. The last two supersede earlier pickup and UPI plans. Other remote branches are staging and publish/reconciled-baseline. Neither is evidence of Developer 2 delivery. No conflict prediction is possible for unpublished code.

### Proposed sequence for separately authorized integration

1. Confirm automatic deployments are off and no integration branch can change the public demo. Record current deployment IDs, immutable Git tips, environment versions and database backup references privately. Use a separate clean worktree based on a freshly verified college-feedback. Keep the existing release notes out of staging.
2. Review the feature changes first. Bring the exact published feature tip into the candidate by fast-forward only if ancestry still holds. Do not merge main into it. If tips changed, recompute merge bases, two-sided file lists and differences before proceeding.
3. Wait for origin/feature/supabase-integration and an explicit Developer 2 handover including SQL order, grants, storage policies, data mapping, test results and rollback. Compare both sides against their common ancestor. Review the full patch and secrets before any candidate merge. Resolve by contract with both owners, never by wholesale file replacement.
4. After approval integrate Developer 2 into the isolated candidate. Test the combined revision against a disposable clone. Promote only the exact reviewed candidate to college-feedback after sign-off. Keep main and the demo separate. Require new approval for migrations, hosting changes and any public cutover.

| Conflict area | Joint review requirement |
|---|---|
| server/src/server.js, config/env.js, app.js and routes/health.routes.js under server/src | Preserve PostgreSQL-first startup, six guards, bounded readiness, redacted errors, CORS and pool shutdown. Review any new bootstrap imports for file writes. |
| server/src/store/postgres.js, market.js, server/sql and supabase migrations | D2 owns schema and storage. Align public catalogue identifiers, private shopper IDs, inventory and price snapshots. Avoid incompatible public-table assumptions and SQLite fallback. |
| server/src/routes/cloudCustomer.js, customer.routes.js, public.routes.js and admin.routes.js | Cloud history currently returns an empty orders array. Legacy public POSTs are blocked in catalogue mode. The legacy design path writes SQLite and is explicitly blocked in production. Use authenticated PostgreSQL routes and test direct calls. |
| client/src/context/StoreContext.jsx, useShopper.js, client/src/App.jsx and admin/src/pages/OrdersPage.jsx | Align owned cart lines, history, protected routes, server quotes, admin permissions and independent COD states. Preserve private metadata and keyboard labels. Keep historical receipts accurate. |
| server/src/routes/payments.js, reset.js and photos.js | Separate test payments from COD. Keep email and private upload gates closed. Recheck token transactions, session revocation and object ownership with the integrated adapter. |

Follow [file ownership](TEAM_FILE_OWNERSHIP.md). Names sharing a directory in the table are relative to that directory.

## Render · prepare settings only

Source is render.yaml, server/package.json, server/src/config/env.js, server/src/server.js, server/src/app.js, server/src/store/postgres.js and server/src/routes/health.routes.js. The blueprint follows college-feedback, which currently predates these safeguards. Do not sync it from the old branch.

| Setting | Reviewed target |
|---|---|
| Repository and service | psm4edu1-stack/MRCAS-Bazaar, mrcas-bazaar Node web service, API only |
| Root and branch | server, college-feedback after reviewed integration |
| Runtime and plan | NODE_VERSION range >=24.16.0 and <25, free plan in blueprint, no disk. Verify actual runtime, cold-start and capacity before public use. |
| Build and start | `npm ci --omit=dev` then `node src/server.js`. No seed, migration, frontend build or local mode. |
| Network and health | 0.0.0.0 on supplied PORT, GET /api/v1/health, automatic deployment off |
| Shutdown | SIGTERM/SIGINT stop intake and end the pool. Connections drain with a 10s forced-close timer and a 20s exit deadline. |

### Redacted settings inventory

These are code requirements, not confirmation of dashboard configuration. Prepare the non-secret settings now. D2 must verify actual endpoints, secrets, TLS, grants and catalogue access before startup. Use provider secret storage, never Vite, Git, CLI history or screenshots.

| Exact names | Requirement and responsibility |
|---|---|
| NODE_ENV, NODE_VERSION | D1 sets production and the blueprint range. RENDER is a platform indicator. Render mode rejects nonproduction. |
| PORT, RENDER_EXTERNAL_URL | Platform supplies the port and normally its external URL. Validate the latter as an exact HTTPS origin when present. |
| MARKET_POSTGRES, MARKET_DATABASE_URL | Required true and a secret dedicated login URI from D2. No local/demo database fallback. |
| MARKET_CA_PEM | Optional server-only CA chain if needed. Keep certificate verification enabled. |
| PRODUCT_IMAGE_MB | Optional product image size limit, default 8, integer 1–20. Separate from private reference photo limits. |
| SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY | Required server-side project origin and distinct keys for catalogue, authentication and privileged operations. D2 verifies project match. Service role is strictly secret. |
| CORS_ORIGIN | D1 supplies comma-separated exact HTTPS customer and admin origins with no paths, trailing slashes or wildcards. The API adds RENDER_EXTERNAL_URL when present. |
| DISABLE_PURCHASES, DISABLE_SUBMISSIONS | Both required true. |
| ALLOW_DEMO_MODE, RAZORPAY_TEST_ENABLED, RESET_TEST_ENABLED, PRIVATE_PHOTOS_ENABLED | All four required false. Production startup rejects missing or unsafe values. |
| MARKET_DATA_DIR, DEMO_AUTH_SECRET, PAYMENT_MODE | Omit in production. Local data directory is discarded. PAYMENT_MODE only models legacy UPI/gateway values. It cannot activate COD. |
| RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET | Leave absent. No test or real gateway activation. |
| RESEND_API_KEY, RESET_ORIGIN, RESET_FROM, RESET_TEST_TO | Leave absent for initial rehearsal. Any later recovery rollout requires reviewed production guards, sender approval and separate authorization. |

Use the actual dashboard connection panel. Prefer the session pooler on port 5432 for IPv4 or direct 5432 with verified reachability. Use a dedicated login with bazaar_runtime membership and the correct endpoint-specific username. Encode credentials separately exactly once. Require a postgres or postgresql URI with host, user, password and one database path. Omit query parameters, fragments and sslmode suffixes. Pool maximum six per process, 6s acquisition, 10s statement timeout, 15s idle timeout. Check aggregate connection budget. Never disable TLS verification.

Production requires a pool and successful private schema and Supabase categories probes before listening. The readiness deadline is 3.5s. Expect sanitized 200 when ready, 503 on later failure. Startup failure may leave no listener. A pass checks ten base tables and catalogue reachability only. It cannot prove checkout, writes, policies or storage. Test graceful drain, reconnection and cold starts. Keep credentials and request bodies out of logs.

## Vercel · two real application projects

No tracked vercel.json supplies these production rewrites. Vite development proxies do not implement hosting routes. Prepare dashboard settings separately after approval. Do not repoint the demonstration domain.

| Setting | Customer | Administrator |
|---|---|---|
| Root | client | admin |
| Framework, runtime | Vite, Node 24.x | Vite, Node 24.x |
| Install, build, output | npm ci --include=dev, npm run build, dist | npm ci --include=dev, npm run build, dist |
| Branch and access | reviewed college-feedback, include sources outside root, auto deploy off | same, separate restricted admin origin |
| VITE_API_URL | /api/v1 | /api/v1 |
| VITE_SITE_URL | Approved HTTPS origin for public indexing only | omit |
| VITE_CUSTOMER_URL | omit | required approved customer origin for hosted build |
| VITE_RAZORPAY_TEST | false | omit |

Both need root brand.css and publicEnvGuard.mjs. Expose system variables VERCEL and VERCEL_ENV. Omit VITE_CONTACT_PHONE, VITE_WHATSAPP_NUMBER, VITE_UPI_ID, VITE_UPI_QR_PATH, VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY for rehearsal. VITE_READ_ONLY_PREVIEW is build-controlled. Do not copy backend environment groups. Confirm DNS ownership, TLS and exact separate origins before configuring CORS and redirect allowlists. No approved domains inferred.

- [ ] Proxy /api/v1 and /api/v1/:path* internally to the approved Render HTTPS origin with the identical path before SPA handling. Preserve method, query, body, Origin, X-MRCAS, Cookie, Authorization, status and Set-Cookie. Never cache API responses or redirect the browser to the backend.
- [ ] Serve real assets, robots.txt and the production sitemap first. Internally rewrite known page routes to /index.html using the [route inventory](vercel-readiness.md). Verify direct refresh and history on both projects. Unknown paths, missing assets and API errors must retain correct HTTP status. The SPA recovery view alone gives a soft 404.
- [ ] Verify allowed and disallowed origins, preflight, credentialed requests, missing-origin and cross-site mutation behavior, CSRF controls, one-hop Express proxy trust, spoofed forwarding headers and per-client limits through both hops. Check secure HttpOnly SameSite=Lax customer cookies, path /, host scope, persistence and logout. Test administrator bearer expiry, role denial and revocation independently.
- [ ] Admin and previews should return noindex. Nine private/auth views set metadata after React loads. Add and test host-level noindex headers for private, preview and admin responses. A production sitemap requires production build mode, VERCEL_ENV production and VITE_SITE_URL. Expect eight static public entries only. Confirm preview isolation, no fallback HTML for absent sitemap, canonical and social metadata, catalogue markup and actual HTTP 404 handling before public indexing.

## Demonstration fallback · separate release gate

The interactive-demo package is a copied Vite application with its own lockfile, catalogue.json, prepare.py and static packaging pipeline. None of the 27 changes since college-feedback updates it. Existing public deployment revision and runtime settings are unknown. Do not assume rebuilding client updates the demo. Never run export.mjs as part of an offline rehearsal because it reads provider-backed catalogue configuration.

| Area | Local demo evidence | Minimum safe correction before any update |
|---|---|---|
| Checkout | src/pages/customer/CartCheckoutPage.jsx displays cartSubtotal as both subtotal and total, with a WhatsApp action. No dedicated delivery-only COD preview. | Match the current delivery-only COD wording, validate quantities and aggregate stock, show fee and final total as pending until approved. No assumed free delivery, QR, UPI, gateway, success receipt or submit button. |
| Contact and privacy | src/WhatsApp.jsx includes personalisationNote and enables wa.me when a number is configured. An empty number still allows a telephone link. | Disable outbound ordering regardless of environment. Remove contact data and notes from drafts. Show a local delivery and COD draft only. Review product enquiries and approve any remaining contact actions. |
| Delivery | ProductDetailPage.jsx supports pickupInfo. InformationPage.jsx also carries pickup wording. The real storefront still needs a review of those surfaces and tracking. | Remove current pickup offers and instructions across both experiences with owner approval. Preserve factual historic records. Use sample-only delivery details or omit the form. Never retain addresses or phones. |
| Persistence | src/context/StoreContext.jsx stores cart and wishlist locally. App.jsx previews custom orders and states tracking is unavailable. | Prominent demonstration notice, clear/reset controls, no real credentials, bookings, file transfers, payment requests or remote writes. Verify service and custom forms through the network panel. |
| Catalogue and brand | Nine entries in the demo JSON and 42 tracked photo WebPs. Shared brand.css, local logo and photographs. The real application uses the API. | Compare approved slugs, prices, variants, availability, photo rights and archived visibility against the signed-off list. Counts alone cannot prove parity. Do not invent data or copy hosted records. |
| Layout | layout-check.mjs covers the eight target widths. The 88 prior checks covered client/admin. | Run a separate demo sweep and physical device smoke tests. Preserve typography, slideshow and maroon-and-white layout. |

### Demo-only checklist

- [ ] Obtain approval for demo edits, copy, contacts, publication owner and target. Preserve the current artifact, URL mapping and rollback reference. If the deadline arrives before approval, use local presentation only.
- [ ] Work in an isolated copy of interactive-demo. Review prepare.py before any regeneration because it copies and adapts checkout code. Use the approved local snapshot and no provider secrets. Review the build scripts and pack.py allowlist, routes, CSP and indexing policy.
- [ ] After approval build with npm ci and npm run build. Inspect verify.mjs, shopping-check.mjs, integration-check.mjs and layout-check.mjs for external calls before running offline. Block outbound calls. Test cart edits, stock, missing charges, search, wishlist reset, service preview, account preview, no order or payment redirects and no private fields in storage or URLs.
- [ ] Test navigation, deep links, keyboard, portrait and landscape, 360/390/430/768/1024/1280/1440/1920px and real Android Chrome and iPhone Safari. Confirm no production API writes, secrets, claims or build logs in artifacts.
- [ ] Only after separate publication approval use the inspected static output under interactive-demo/publish/.vercel/output. Exclude the parent directory, previous outputs and CLI state. Verify the preview before any alias change. Roll back by restoring the previous immutable demo deployment and alias. Never redirect app authentication or API traffic to the demo.

## Transactional release checklist

Every item below is a future gate. The historical [compatibility audit](P5B1_COMPATIBILITY.md) recorded zero of fourteen expected bazaar tables and seventeen existing public application tables. Reconfirm privately before acting. The local P5A PostgreSQL rehearsal is evidence for the original scripts only.

### 1 · Database and provider readiness — D2 and database owner

- [ ] Confirm D2 branch, schema diff, environment ownership and release approvals. Use [read-only inspection](P5B1_INSPECTION.sql) only under authorization. Reconcile existing public UUIDs, private shopper identities, staff Auth IDs, product mapping, grants, RLS, indexes and constraints. Preserve all existing public tables, catalogue, media, administrator and customer records.
- [ ] Agree recovery point, recovery time and maintenance window. Verify provider backup availability and export an encrypted, access-controlled logical backup with schema, data and grants. Separately document roles, Auth recovery, bucket policies and object backups. Verify checksums, counts and restoration in an isolated target. A database dump alone does not restore object bytes.
- [ ] On a disposable clone review and rehearse additive changes in order under server/sql — base.sql, payments.sql, reset.sql, photos.sql, then runtime.sql. Reconcile overlapping Supabase migrations first. Do not blindly rerun scripts. Test effective restricted role, negative access and cross-owner denial. The original 14-table set does not establish a COD ledger. Require D2's reviewed additive COD model and grants before real orders.
- [ ] Resolve private bucket mismatch. server/src/routes/photos.js requires design-references. Earlier inspection reported private custom-references. Reuse only after approved configuration alignment and private-policy, ownership, MIME, size, signed access, replacement and cleanup tests. Never store references in product-media. Keep uploads off pending verification.
- [ ] Rehearse rollback and repeat forward application with synthetic records. Compare counts, foreign keys, sessions, catalogue, reservations and receipts. Require written approval before any hosted migration. No destructive replacement or automatic migration on boot.

### 2 · Integrated candidate — both developers

- [ ] Verify active backend and storefront suites plus new D2 tests. Run builds separately from database-heavy tests. Historical P5E.2 results were 100 backend and 2 storefront passes, both production builds successful, 88 browser layout passes. Earlier intermittent failures remain unexplained. Capture sanitized diagnostics on recurrence. No fresh run in this planning checkpoint.
- [ ] Verify invalid configuration fails before listen, schema and catalogue outages fail closed, no SQLite or JSON writes, health recovery and shutdown. Review every authenticated mutation independently. Submission flags alone do not establish a fully read-only API. Keep rehearsal isolated from real customers.
- [ ] Validate registration, login, expiry, logout, session revocation and staff role boundaries. Verify two-shopper isolation including guessed identifiers and history. Test cart and wishlist across reload, restart and separate devices. Use synthetic accounts. Keep real mail disabled.
- [ ] Exercise booking collision, editing, cancellation, staff visibility and genuine receipt persistence. Verify custom request status, ownership, staff review and authorized private references. Check administrator login contrast, date label and missing-image accessibility findings.
- [ ] Require delivery only. Validate full name, Indian mobile, house or flat, street and area, city, state, PIN and optional landmark and instructions. Reject unsupported areas. Store a protected order address snapshot. Server verifies price, variants, stock, discounts, approved fee and final paise total. Never send personal details in URLs.
- [ ] Atomically reserve inventory and persist immutable lines, unique server ID and idempotency key. Test duplicate submissions, last-unit races, cancellation restoring once, restart, customer history and staff receipt. COD begins unpaid. Placed, confirmed, packed, out for delivery, delivered and cancelled are fulfilment states. Only authorized cash collection with an audit record changes payment. Delivery never marks paid.
- [ ] Obtain institutional approval for delivery-only COD, service areas, charges, privacy, retention, cancellations and staff procedures. No UPI, gateway or live WhatsApp ordering. Current production validation and COD_ONLY deliberately prevent opening. Require an explicitly reviewed release change with independent gates and a tested kill switch. Never bypass safeguards by changing flags alone.

### 3 · Deployment order after approval

1. Freeze a tested candidate and capture recovery artifacts. Approve and verify the database change first. Confirm restricted credentials and storage controls.
2. Bring up the integrated Render API with all safeguards active. Check health, logs, pool, proxy, failure paths and access controls. Do not proceed on 503 or unknown migration state.
3. Verify restricted admin and customer previews on their own origins. Validate rewrites and real hosted authentication with approved synthetic accounts. Check cookies, CORS, logout, admin revocation, isolation, order visibility and persistence. Never send real orders to test infrastructure.
4. Repeat device tests, accessibility and cold mobile performance with final fonts and assets. Require staff acceptance and a staffed rollback window. Obtain separate go-live approval. Promote admin readiness before customer traffic. Open only reviewed COD functionality after end-to-end acceptance. Keep unrelated providers disabled.
5. Observe health, API failures, authentication denials, duplicate receipts, inventory drift and unpaid deliveries. Reconcile each accepted order with staff. If any gate fails, stop and use the fallback decision above.

## Rollback runbook

- Triggers include cross-account access, public private files, failed authentication, lost or duplicate orders, incorrect charges, stock drift or sustained readiness failure. Stop traffic and writes first through the approved maintenance control. Preserve logs without personal data and record the last acknowledged order and cutoff time.
- Revert customer and admin traffic to compatible known-good immutable builds, then the API only if compatible with the current schema. Otherwise hold maintenance. Recheck cookies, proxy routes and health. The current feature SHA is a source checkpoint, not proof of a known-good hosted application.
- Keep compatible additive tables in place. Never drop live data to match code. For corruption, restore the verified backup to an isolated target, reconcile post-backup orders, cash, stock, identities and files, then require database owner approval for cutover. Check access controls and ownership before reopening.
- Abandon an unpromoted candidate without touching the original branch. For a published regression prepare a reviewed revert on a new branch. No force push or shared history rewrite. Preserve docs/release.md. Record incident, owner, results and explicit reopening decision.

## Changed-file inventory

Committed paths only. The first list is the complete college-feedback delta. Combine both lists for the main delta. No changes from this planning document are included.

### 27 paths relative to college-feedback

```text
admin/.env.example
admin/src/pages/OrdersPage.jsx
admin/vite.config.js
client/.env.example
client/src/config/constants.js
client/src/pages/customer/AuthPage.jsx
client/src/pages/customer/CartCheckoutPage.jsx
client/src/pages/customer/PasswordRecoveryPage.jsx
client/src/pages/customer/TestCheckout.jsx
client/vite.config.js
docs/P5B1_COMPATIBILITY.md
docs/P5B1_INSPECTION.sql
docs/P5E_COLLEGE_REQUIREMENTS_AUDIT.md
docs/vercel-readiness.md
publicEnvGuard.mjs
render.yaml
server/src/app.js
server/src/config/env.js
server/src/routes/health.routes.js
server/src/routes/payments.js
server/src/routes/reset.js
server/src/server.js
server/src/store/razorpay.js
server/tests/health.test.js
server/tests/passwordRecovery.test.js
server/tests/payments.test.js
server/tests/publicEnv.test.js
```

### 181 additional paths relative to main

```text
admin/src/index.css
admin/src/pages/BookingsPage.jsx
admin/src/pages/CustomRequestsPage.jsx
client/src/App.jsx
client/src/components/layout/Footer.jsx
client/src/components/layout/Navbar.jsx
client/src/components/layout/useActiveNavigation.js
client/src/components/shop/CardGallery.jsx
client/src/context/StoreContext.jsx
client/src/index.css
client/src/pages/customer/AccountPage.jsx
client/src/pages/customer/CampusHero.css
client/src/pages/customer/CampusHero.jsx
client/src/pages/customer/Creation.jsx
client/src/pages/customer/CustomOrderPage.jsx
client/src/pages/customer/HomePage.jsx
client/src/pages/customer/InformationPage.jsx
client/src/pages/customer/MakersPage.jsx
client/src/pages/customer/OrderConfirmationPage.jsx
client/src/pages/customer/ProductDetailPage.jsx
client/src/pages/customer/ReferencePhoto.jsx
client/src/pages/customer/ServicesPage.jsx
client/src/pages/customer/ShopPage.jsx
client/src/pages/customer/WishlistPage.jsx
client/src/pages/customer/bazaar.css
client/src/utils/catalogue.js
client/src/utils/formatters.js
docs/SUPABASE_HANDOVER.md
docs/TEAM_FILE_OWNERSHIP.md
docs/phase6.env.example
docs/phase6a/README.md
docs/phase6a/configuration.md
docs/phase6a/data.md
docs/phase6a/development-history.md
docs/phase6a/environment.md
docs/phase6a/sqlite.md
interactive-demo/README.md
interactive-demo/integration-check.mjs
interactive-demo/layout-check.mjs
interactive-demo/prepare.py
interactive-demo/shopping-check.mjs
interactive-demo/src/App.jsx
interactive-demo/src/WhatsApp.jsx
interactive-demo/src/components/layout/useActiveNavigation.js
interactive-demo/src/components/shop/CardGallery.jsx
interactive-demo/src/config/constants.js
interactive-demo/src/context/StoreContext.jsx
interactive-demo/src/index.css
interactive-demo/src/pages/customer/AccountPage.jsx
interactive-demo/src/pages/customer/AuthPage.jsx
interactive-demo/src/pages/customer/CampusHero.css
interactive-demo/src/pages/customer/CampusHero.jsx
interactive-demo/src/pages/customer/CartCheckoutPage.jsx
interactive-demo/src/pages/customer/Creation.jsx
interactive-demo/src/pages/customer/CustomOrderPage.jsx
interactive-demo/src/pages/customer/HomePage.jsx
interactive-demo/src/pages/customer/InformationPage.jsx
interactive-demo/src/pages/customer/MakersPage.jsx
interactive-demo/src/pages/customer/ProductDetailPage.jsx
interactive-demo/src/pages/customer/ServicesPage.jsx
interactive-demo/src/pages/customer/ShopPage.jsx
interactive-demo/src/pages/customer/WishlistPage.jsx
interactive-demo/src/pages/customer/bazaar.css
interactive-demo/src/utils/catalogue.js
interactive-demo/src/utils/formatters.js
interactive-demo/verify.mjs
qa/phase2/after-1440-home.png
qa/phase2/after-1440-shop.png
qa/phase2/after-390-home.png
qa/phase2/after-390-shop.png
qa/phase2/before-1440-home.png
qa/phase2/before-1440-shop.png
qa/phase2/before-390-home.png
qa/phase2/before-390-shop.png
qa/phase2/index.html
qa/phase3/after-1440-full.png
qa/phase3/after-1440-home.png
qa/phase3/after-1440-shop.png
qa/phase3/after-390-full.png
qa/phase3/after-390-home.png
qa/phase3/after-390-shop.png
qa/phase3/before-1440-full.png
qa/phase3/before-1440-home.png
qa/phase3/before-1440-shop.png
qa/phase3/before-390-full.png
qa/phase3/before-390-home.png
qa/phase3/before-390-shop.png
qa/phase3/index.html
qa/phase4/after-1440-cart.png
qa/phase4/after-1440-product.png
qa/phase4/after-1440-shop.png
qa/phase4/after-1440-wishlist.png
qa/phase4/after-390-cart.png
qa/phase4/after-390-product.png
qa/phase4/after-390-shop.png
qa/phase4/after-390-wishlist.png
qa/phase4/before-1440-cart.png
qa/phase4/before-1440-product.png
qa/phase4/before-1440-shop.png
qa/phase4/before-1440-wishlist.png
qa/phase4/before-390-cart.png
qa/phase4/before-390-product.png
qa/phase4/before-390-shop.png
qa/phase4/before-390-wishlist.png
qa/phase4/catalogue.html
qa/phase4/index.html
qa/phase5/after-admin-bookings-1440.png
qa/phase5/after-admin-bookings-390.png
qa/phase5/after-admin-custom-requests-1440.png
qa/phase5/after-admin-custom-requests-390.png
qa/phase5/after-client-account-1440.png
qa/phase5/after-client-account-390.png
qa/phase5/after-client-booking-1440.png
qa/phase5/after-client-booking-390.png
qa/phase5/after-client-contact-1440.png
qa/phase5/after-client-contact-390.png
qa/phase5/after-client-custom-1440.png
qa/phase5/after-client-custom-390.png
qa/phase5/after-client-makers-1440.png
qa/phase5/after-client-makers-390.png
qa/phase5/after-client-policies-1440.png
qa/phase5/after-client-policies-390.png
qa/phase5/after-client-review-1440.png
qa/phase5/after-client-review-390.png
qa/phase5/after-demo-account-1440.png
qa/phase5/after-demo-account-390.png
qa/phase5/after-demo-booking-1440.png
qa/phase5/after-demo-booking-390.png
qa/phase5/after-demo-contact-1440.png
qa/phase5/after-demo-contact-390.png
qa/phase5/after-demo-custom-1440.png
qa/phase5/after-demo-custom-390.png
qa/phase5/after-demo-makers-1440.png
qa/phase5/after-demo-makers-390.png
qa/phase5/after-demo-policies-1440.png
qa/phase5/after-demo-policies-390.png
qa/phase5/after-demo-review-1440.png
qa/phase5/after-demo-review-390.png
qa/phase5/before-admin-bookings-1440.png
qa/phase5/before-admin-bookings-390.png
qa/phase5/before-admin-custom-requests-1440.png
qa/phase5/before-admin-custom-requests-390.png
qa/phase5/before-client-account-1440.png
qa/phase5/before-client-account-390.png
qa/phase5/before-client-booking-1440.png
qa/phase5/before-client-booking-390.png
qa/phase5/before-client-custom-1440.png
qa/phase5/before-client-custom-390.png
qa/phase5/before-demo-account-1440.png
qa/phase5/before-demo-account-390.png
qa/phase5/before-demo-booking-1440.png
qa/phase5/before-demo-booking-390.png
qa/phase5/before-demo-custom-1440.png
qa/phase5/before-demo-custom-390.png
qa/phase5/index.html
qa/phase5/readiness.md
server/package-lock.json
server/package.json
server/sql/base.sql
server/sql/payments.sql
server/sql/photos.sql
server/sql/reset.sql
server/sql/runtime.sql
server/src/routes/account.routes.js
server/src/routes/admin.routes.js
server/src/routes/admin.schemas.js
server/src/routes/cloudCustomer.js
server/src/routes/customer.routes.js
server/src/routes/index.js
server/src/routes/photos.js
server/src/routes/public.routes.js
server/src/store/catalogue.js
server/src/store/postgres.js
server/src/store/slots.js
server/tests/accountIntegration.test.js
server/tests/cloudAdmin.test.js
server/tests/integration.test.js
server/tests/native-postgres.mjs
server/tests/passwordResetPostgres.test.js
server/tests/photos.test.js
server/vitest.config.js
```

