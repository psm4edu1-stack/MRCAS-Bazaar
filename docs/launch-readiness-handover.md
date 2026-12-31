# MRCAS Bazaar release handover

Review branch `development/launch-readiness-2027`, based on GitHub main
`9bf16e53da3a21e5f34dfee11f18741eecb8747b`. Coordinate the merge and any
auto-deploy triggers with the deployment developer. No hosting change or
transaction activation is included.

## Parallel local development

Use Node 24.16.0. From the repository root run these in separate terminals.
The server requires the existing private development environment with
`NODE_ENV=development`. Never copy a hosted owner credential into that file.

```powershell
npm.cmd --prefix server run dev:isolated
npm.cmd --prefix client run dev:isolated
npm.cmd --prefix admin run dev:isolated
```

Use 127.0.0.1 for all three. Customer uses port 5183, admin 5184, API 5080.
Check `http://127.0.0.1:5080/api/v1/health`. Leave the existing listener on
5000 running. The isolated profile reads the configured Supabase catalogue,
uses a separate local SQLite directory and customer cookie, disables checkout,
submissions, OTP and test payments and blocks administrator writes outside
authentication. Admin login uses the configured Auth service. Use synthetic
test accounts only. Stop the three local processes with Ctrl+C.

## Release inputs and verification

1. Run `npm ci` in server, client and admin with the checked-in lockfiles.
   Run `npm.cmd --prefix server test -- --maxWorkers=1` from the root.
   The optional real PostgreSQL test uses a **temporary** local PostgreSQL 17
   cluster. Set NODE_ENV to test and MRCAS_PG17_BIN to the local 17 bin directory
   for `node server/tests/commerce-postgres.mjs` in a separate shell.
2. Build with `npm.cmd --prefix client run build` and
   `npm.cmd --prefix admin run build`. Outputs are client/dist and admin/dist.
   Use production mode with same-origin VITE_API_URL=/api/v1. Set VITE_CUSTOMER_URL
   only to the approved HTTPS storefront origin. VITE_SITE_URL requires the
   approved canonical origin. Never expose service keys to Vite.
3. Use the server-only names in [the environment template](phase6.env.example).
   Set NODE_ENV=production, PORT, CORS_ORIGIN, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY,
   SUPABASE_SECRET_KEY, MARKET_POSTGRES=true, MARKET_DATABASE_URL for a restricted
   TLS session login, and MARKET_CA_PEM. Use a single supervised API process
   with `npm start` from server. Keep ALLOW_DEMO_MODE=false, PAYMENT_MODE=cod,
   DISABLE_PURCHASES=true, DISABLE_SUBMISSIONS=true, COD_CHECKOUT_ENABLED=false,
   RESET_TEST_ENABLED=false, PRIVATE_PHOTOS_ENABLED=false and CUSTOMER_OTP_ENABLED=false.
   Leave cancellation, payment gateways, private uploads and SMS credentials unset.
4. Require coordinated hostname, proxy, HTTPS, origin, secure-cookie, health,
   audit and rollback checks from [hosting readiness](../deployment/hostinger/readiness.md).
   Restrict the admin origin and prevent caching authenticated responses.
   Check signed-out 401, wrong-role 403, logout revocation and actual role permissions.
   Retain previous builds and matching API revision for rollback.

## Unresolved release gates

### Coordinated verification and rollback

1. Supabase owner must provide a passing isolated managed restore receipt for
   Vault continuity, original roles/ACLs, triggers and replication as well as
   the existing row and Storage comparisons. The current receipt has 44 errors.
2. With the protected server environment from step 3 above, run
   `node server/src/scripts/checkRestrictedRuntime.mjs` from the repository root.
   It requires verified TLS and rolls back its read-only transaction. Stop on
   nonzero exit. Active RLS counts alone cannot establish ownership isolation.
   Verify two synthetic customers cannot read or mutate each other's orders,
   carts or bookings. Test role denials and revoked sessions.
3. No live flag combination is authorised in this revision. Only after recovery,
   separately reviewed scoped writer integration and test authorisation, rehearse
   on an isolated hosted copy. The future COD target requires MARKET_POSTGRES=true,
   PAYMENT_MODE=cod, DISABLE_SUBMISSIONS=false, DISABLE_PURCHASES=false and
   COD_CHECKOUT_ENABLED=true. Booking tests alone require DISABLE_SUBMISSIONS=false
   with purchases disabled and COD_CHECKOUT_ENABLED=false. The current production
   validator rejects these targets. Never remove the validator to run a test.
4. Match all nine product IDs, ledger stock and prices. Verify approved PINs,
   exclusions and approved shipping with test addresses. Record initial stock,
   replay one order twice, verify one deduction, test tracking with correct and
   incorrect phone, cancellation and exact restoration. Use a separate order
   for fulfilment and collection. Confirm approved service rates, duration,
   operating hours and closures. Race two requests, confirm one as authorised
   staff, verify customer history and overlap rejection. Check events and restore
   the disposable target. Record redacted results before separate release approval.
5. On failure stop new requests and drain in-flight operations. Restore
   DISABLE_PURCHASES=true, DISABLE_SUBMISSIONS=true, COD_CHECKOUT_ENABLED=false,
   leave ALLOW_COD_CANCELLATION unset, revert to the restricted login and previous
   approved API and builds, then verify health and write denials. Reconcile orders,
   stock, appointments and audit events before reopening. Never overwrite live
   data with the rehearsal snapshot.

- Verify provider recovery, private schema and Storage restoration, ownership,
  grants, RLS, Vault and replication before any hosted write or migration.
  Local verification used HTTPS catalogue and image reads. A successful health
  response in development does not verify MARKET_DATABASE_URL.
- The 34 additional static preview entries have no authorised inventory.
  Keep them separate. Never use the demo as an inventory source. Reconcile
  stock and prices in the private ledger against the approved active catalogue.
- Restricted production startup intentionally rejects commerce writer grants.
  Separate reviewed activation work is required for commerce and booking
  writers, status audit permissions, row isolation and design-request updates.
  Do not loosen the readiness probe or grant owner privileges. Customer
  PostgreSQL custom submissions remain unavailable. Existing requests can be
  reviewed. Admin role provisioning is external to the demo user editor.
- Set delivery draft `tariff=india-flat-v1`, `feePaise=null`, no free threshold
  or PIN fees. Supply positive integer paise in `rates.tamilNadu` and
  `rates.restOfIndia` (₹60/₹100 are provisional test values only).
  Use unique six-digit PIN strings in nonempty `eligible` and disjoint
  `excluded`. Check area restrictions. Require separate approval of the
  exact draft before activation.
- For each active non-demo service set approved `startingPrice` in INR,
  `durationMinutes` (1–1440), `availability.days` (unique 0 Sunday to 6 Saturday)
  and distinct IST `availability.opens` and `availability.closes` (HH:mm).
  Earlier closing times mean next day. Missing hours disable booking.
  Register closures before testing.
- Orders require the approved india-flat-v1 draft and eligible PIN list.
  Verify retries, stale quotes, cancellations, stock restoration and COD
  collection in authorised staging. Gross totals include shipping. Category
  figures use current assignments and historical item values. Guest WhatsApp
  orders count toward sales but not registered customer totals.
- Verify real service definitions, availability, duration, pricing, holiday
  blocks and cancellation rules. Exercise conflicting requests with synthetic
  accounts. Never use real customer addresses for testing.
- Customer listings show masked profiles in pages of 50 registered accounts.
  Marketing gets aggregate counts. The audit screen returns only the latest
  100 public audit events. Private booking and COD events have separate
  ledgers. Test uploads and audit persistence only in an approved isolated target.
- Require explicit sign-off separately for admin writes, orders and bookings.
  Do not use the local development switch for hosted processes.
