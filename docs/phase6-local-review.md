# Phase 6 local review | 30 December 2026

**Deployment blocked.** Local demonstration and UI review only. No provider activation, sending, production data access, initialization, schema changes, commits or deployments.

## Scope and evidence

Branch `feature/payments-recovery` started with 28 modified tracked files and six untracked entries. It now has 31 modified tracked files plus 13 untracked entries. Git could not inspect the pre-existing interactive-demo/tmp0jmjp3nm directory. Keep the existing untracked shared shopping files with the storefront. No source photos or database files were edited. The 27 December catalogue report records nine active IDs. The demo verifier opened nine product routes. Neither establishes current hosted counts or verifies the fourteen originals.

| Request sections | Classification | Evidence and limitations |
|---|---|---|
| 1–3, 21 | Completed and verified for local preservation | Inspected ownership, release and handover. Current hosted catalogue verification is blocked by external configuration and handover. |
| 4, 22 | Completed and verified for sampled pages | Shared hero type spacing, aligned actions, 44px playback and visible focus. Preserved images, geometry and reduced motion. Edge captured both homepages, registration and admin login at 320, 360, 390, 430, 768, 1024, 1366 (608 and 768 high), 1440. No horizontal page overflow measured. Both hero actions fit. Admin password requires vertical scrolling at 320 and 360. Full internal role layouts, assistive technology, image crops through every transition and contrast audit pending. |
| 5, 10–11 | Completed and verified in part | Demo verifier passed nine products, responsive grids and navigation. Selection tests covered shared stock and selected drafts. Existing service preview stays closed to submissions. Live schedule checks, WhatsApp recipient and operational approval pending. |
| 6–8 | UI prepared only | Mobile login and registration, name, normalization, code entry, resend timer and internal destination validation. No provider connected. Guest cart returned to login with a simulated empty session. Unavailable session service retains retry. Existing profile phone remains unverified. Saved addresses, secure identity mapping, action replay and end-to-end logout pending. |
| 9 | Implemented but awaiting integration | Separate street and area, selected variant lines with unit and extended price. Existing COD preview retained. Contact remains a sample field until verified session data exists. No submission or real discounts enabled. |
| 12–14 | UI prepared only | Super Admin invitation preview replaces direct creation. Role changes require confirmation and UI guards the last active Super Admin. Store settings are read-only pending approval. Admin login, overview metrics, connectivity and activation enforcement remain with D2. Invitation, recovery, approval and verification emails blocked by external configuration. |
| 15 | Implemented but awaiting integration | CDFT sees delivery labels on recognized COD orders and read-only payment status. Existing New and Shipped values display as Order Placed and Out for Delivery on those orders. Confirm semantics before enabling real fulfilment. Legacy or unknown methods are read-only. |
| 16 | Pending | VisCom media editing, validation and storage remain with D2. No storage changes. |
| 17 | Implemented but awaiting integration | Marketing aggregate screen drops pickup counts. Finance display requires role and response permission. SEO, media, offers, coupons, moderation, banner filtering and campaign approval remain pending. |
| 18 | Implemented but awaiting integration | Accounts order dialog uses native focus containment, Escape and scrolling. Added date, price breakdown, legacy method and masked contacts. Reports distinguish gross from legacy paid value. Browser CSV excludes contact columns and neutralizes formula prefixes. Registered directory, separate outstanding/collected balances and audited reconciliation pending. No new financial states or automatic payment writes. |
| 19 | Failed verification | Five local synthetic role logins and selected URL/API checks passed. All five previous tokens still returned 200 from auth/me after logout. Hosted behavior unknown. |
| 20, 24–26 | Blocked by external configuration for production | Prioritize session revocation and contract review before hosting or private data. No changes to D2 files. |
| 23 | Completed and verified for builds and local suites, failed verification for revocation | See commands below. Remaining role mutations, direct storage, concurrency, email, real SMS, audit coverage and hosted isolation pending. |

## Ownership and next integration steps

Changed D1 files client/src/pages/customer/{AuthPage,CartCheckoutPage}.jsx and admin/src/pages/OrdersPage.jsx. Other presentation work in shopping.css and admin/src/pages/GovernancePages.jsx. New client/src/pages/customer/phoneEntry.mjs, admin/src/pages/orderCsv.mjs, qa/phase6-{browser,roles}.mjs, qa/phase6-review.test.mjs, qa/p6-review/ and this report. Existing edits in the demo cart have no intended content change from this pass.

1. D2 owns server auth.routes.js, authenticate.js, admin.routes.js, admin.schemas.js, cloudCustomer.js, persistence, storage and bootstrap. Fix logout invalidation and test every protected resource after logout and suspension. Direct server CSV still includes personal data and lacks formula neutralization. Fix at source. Guard final active Super Admin atomically and deny unapproved activation. Bootstrap attempts deleteUser after insert failure but ignores its returned error. Check both returned errors and throws, stop provisioning on incomplete cleanup and require authorized reconciliation before retry. Never blindly delete an existing identity.
2. Coordinate shared server roles, customer routes, session middleware, client StoreContext, useShopper, AccountPage, App, both API clients and admin role config. Current server grants Accounts product reads, CDFT full customer reads and retains custom workflow permissions. Review minimum access. Do not expose local demo auth or seed accounts. Verify media-only updates, financial exclusions, immutable actor/time/reference logs and approval rules directly against the integrated API.
3. Agree a reviewed mapping of existing shopper IDs to verified Supabase phone identities. Resolve duplicate normalized numbers without auto-linking. Proposed phoneAuth.request receives mobile, fullName and mode, returns opaque id and retryAfter seconds. verify receives challengeId, code and local router state. Keep state local. Send only challenge and code through the existing client. Server must enforce expiry, limits, attempt caps, generic failures, one-use verification and rotation of the existing HttpOnly session. Create or activate only after verification. Reload useShopper and revalidate allowlisted intent, item, price, variant and stock once. Test cross-account denial and logout. No client tokens or OTP logging.
4. Confirm inventory sync and photo counts read-only with D2. Agree COD fields, allowed transitions, exact amounts, authenticated actor, timestamps, idempotency, audit and cancellation treatment. Confirm fees, areas, approved promotions, service slots and official contact independently. Verify reset delivery, single-use expiry, redirect, old-password rejection and session revocation. Keep submissions closed through sandbox acceptance and institutional approval.

## Reproduction from repository root with Node 24

Use separate PowerShell terminals for these local UI launches. The first two expect an approved local API on port 5000. Without it they show unavailable states. No backend startup or initialization is required to review the isolated demo.

~~~powershell
npm.cmd --prefix client run dev -- --host 127.0.0.1 --port 5173
npm.cmd --prefix admin run dev -- --host 127.0.0.1 --port 5174
npm.cmd --prefix interactive-demo run dev -- --host 127.0.0.1 --port 4186
~~~

Local verification commands follow. First default server run had three timeouts and one startup assertion failure. The limited-worker run passed 100/100 in 21 files. Node tests passed 8/8. All builds and demo verification passed. Role test intentionally exits nonzero while logout fails. The browser harness intercepts requests locally and simulates an empty guest session. Screenshots are under qa/p6-review. The role harness uses disposable test data and loopback only. It checks users, reports, orders, CSV, audit and customer API reads, direct orders or users pages and order dialog Escape. Super Admin has no prohibited module in this sample.

~~~powershell
npm.cmd --prefix server test -- --maxWorkers=2 --testTimeout=120000
node --test --test-isolation=none client/src/services/storefront.test.js qa/p6-final/selection.test.mjs qa/phase6-review.test.mjs
npm.cmd --prefix client run build
npm.cmd --prefix admin run build
npm.cmd --prefix interactive-demo run build
$env:PLAYWRIGHT_CORE="$env:TEMP\mrcas-ui-check\node_modules\playwright-core"
node qa/phase6-browser.mjs
node qa/phase6-roles.mjs
Push-Location interactive-demo
node verify.mjs
Pop-Location
~~~

Planning estimate after handover, assuming two developers and stable contracts, is 2–4 working days for access and session work, 4–8 for commercial, media and data integration, and 2–4 for security, responsive and deployment acceptance. Provider setup, approvals and migration remediation may extend this.
