# Vercel readiness · P4 local preparation

Use two new projects in `psm4edu1-stack/MRCAS-Bazaar`. Leave the interactive demo, its domains and its Git settings untouched. No project has been created here. Keep automatic deployments off during preparation. Import only after approval and integration into `college-feedback`. The local work is on `feature/payments-recovery`.

| Vercel setting | Customer | Administrator |
| --- | --- | --- |
| Root directory | `client` | `admin` |
| Include source files outside root | Enabled | Enabled |
| Framework / Node | Vite / 24.x | Vite / 24.x |
| Install | `npm ci --include=dev` | `npm ci --include=dev` |
| Build / output | `npm run build` / `dist` | `npm run build` / `dist` |
| Environment | Production, system variables exposed | Production, system variables exposed |
| `VITE_API_URL` | `/api/v1` | `/api/v1` |
| `VITE_CUSTOMER_URL` | Omit | Required approved HTTPS storefront origin |
| `VITE_SITE_URL` | Optional HTTPS storefront origin | Omit |
| `VITE_RAZORPAY_TEST` | `false` | Omit |

Both builds need the repository-level guard and branding assets. Use origins without paths or trailing slashes. Vercel's `VERCEL=1` activates the admin origin requirement. Leave `VITE_CONTACT_PHONE`, `VITE_WHATSAPP_NUMBER`, `VITE_UPI_ID`, `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` unset for this rehearsal. The build controls `VITE_READ_ONLY_PREVIEW`. Use no backend environment group or private values. Rebuild after any public setting change.

## P5D.3 · Delivery-only COD contract for Developer 2

**Proposed interface pending approval.** Phase 1 accepts delivery only with cash due on receipt. The college must approve removing campus pickup and replacing the proposed UPI workflow. No gateway, proof upload, order submission or WhatsApp send is enabled. The preview validates sample input locally and excludes contact information and delivery details from drafts. Do not open ordering until approved fees, service coverage and persistent ordering are verified.

1. **Preview and quote.** A delivery estimate requires the existing storefront settings to supply numeric `deliveryFee` in INR and an explicit `deliveryFeeApproved: true`. The API does not currently supply this approval. Absent, negative, fractional-paise or unapproved fees must leave the total pending. Never infer a fee from the local demo. At submission calculate the authoritative fee from approved rates and service area, independent of browser settings. Validate the PIN and destination against approved service areas server-side. Reject unsupported areas and missing rates. Recheck before reserving stock.
2. **Request.** After release approval accept only COD, an opaque idempotency key retained on retry, product IDs, validated variants, quantities and delivery details. Reject pickup (legacy pickupOnCampus must be false). Require full name, ten-digit Indian mobile number, house or flat number, street and area, city, state and six-digit PIN. Allow optional landmark and delivery instructions. Validate all fields server-side. Persist a protected address and phone snapshot per order in the same transaction. Limit access to the owner and authorized delivery staff. Mask list views, audit access, encrypt in transit and at rest, apply approved retention and exclude personal data from logs, URLs, analytics and WhatsApp drafts. Derive ownership from the server session. Agree a secure guest receipt mechanism with the college before supporting guests. Reject browser-supplied ownership, totals, status or staff fields. Apply existing request origin, CSRF, rate and purchase guards.
3. **Persistence and reservation.** Use a reviewed COD order and line-item model. Do not invent provider IDs or repurpose Razorpay test rows. Generate a unique server ID and human reference (wireframe MB-YYMM-0001). Enforce database uniqueness on owner and idempotency key. Return the original receipt for identical retries, reject a changed payload with the same key. Lock inventory in a consistent order, validate current stock across variants and compute current selling prices and approved discounts in integer paise. Reconfirm changed prices. Atomically reserve stock and persist item names, options, prices, quantities, subtotal, fee, total, owner and timestamp. Roll back everything on failure.
4. **Receipt and history.** Only acknowledge after commit. Return the immutable receipt and expose the same record in the authorized staff queue and owner-filtered customer history. Verify persistence across restart. Never include another shopper's data. A WhatsApp draft, redirect or page refresh is not proof of receipt.
5. **Independent lifecycles.** Create with `paymentMethod=cod`, `paymentStatus=unpaid` and `fulfilmentStatus=placed`. Authorized administrators manage dispatch and record placed → confirmed → packed → out for delivery → delivered or eligible cancellation (cancelled). Enforce transitions server-side, record actor and time, and expose progress in customer history. No fulfilment transition changes payment status. Flag delivered-but-unpaid exceptions for follow-up. No screenshot upload, client-side paid switch or automatic settlement.
6. **Cash reconciliation.** Only staff with an explicitly granted cash-collection permission may confirm actual receipt against the server amount. Require an idempotent, conditional unpaid-to-paid update and an append-only audit entry in one transaction. Record order ID, staff identity, timestamp, amount, previous and new payment status, reason and unique operation ID. Deny customer, repeated, mismatched and cancelled-order settlement. Log and separately authorize corrections.
7. **Cancellation.** Lock the order and reservation together. For eligible unfulfilled orders, cancel and release the reservation exactly once in the same transaction. Replays cannot increase stock twice. Send collected cash and completed handoffs through a separately approved refund or return workflow. Preserve the payment and inventory audit trail.
8. **Release gate.** On a disposable backend prove two-shopper isolation, staff role denials, changed prices, pending fees, last-unit races, retry after timeout, duplicate cash collection, cancellation races, failure rollback, receipt visibility and restart persistence. A reviewed handoff is required for shared routes, storefront settings, admin controls and schema. No live opening until these tests and college approval are recorded.

## Historical P5D preview · deferred payment options

Keep `VITE_WHATSAPP_NUMBER`, `VITE_UPI_ID` and `VITE_UPI_QR_PATH` empty. The following notes apply only to future separately approved work. The cash-only interface does not expose payment details or send drafts. No environment setting alone reactivates the previous checkout.

- The storefront response currently omits `settings.whatsappOrderingEnabled`. Before adding it, agree on an explicit server permission that respects purchase and submission restrictions. Check stock, variants, discounts and delivery charges again before accepting any order. Opening WhatsApp cannot establish an order.
- Manual UPI has no active order source. Coordinate an authenticated persisted order with an ID, method `manual_upi`, status `awaiting_payment`, approved payee and server-calculated integer `amountPaise`. Keep this distinct from Razorpay test records. Require owner checks, expiry, duplicate protection and a staff-only audited settlement process. Never treat a screenshot, client action or draft as payment evidence.
- Verify the QR decodes to the approved payee before publishing any asset. Keep the image on the storefront origin. Test the complete flow with synthetic orders before approving production changes.

## Pending project routing rules

Use [project routing rules](https://vercel.com/docs/routing/project-routing-rules) separately in each project. No tracked routing manifest exists in either app. Stage and test the rules before any authorized publication. Replace the placeholder only with the fixed approved Render hostname.

1. First rewrite `/api/v1/:path*` to `https://<approved-render-host>/api/v1/:path*` in both projects. Cover bare `/api/v1` explicitly if needed. Keep the browser URL unchanged. Preserve method, body, query, Origin, Cookie, Authorization, X-MRCAS, response status and Set-Cookie. Require private, no-store API responses and disable CDN caching. Never route an API failure to HTML.
2. Internally rewrite each listed page path to `/index.html` for document requests. Serve root directly. Leave static files, missing assets and other API paths outside the SPA rules.
   - Customer — `/contact`, `/policies`, `/shop`, `/shop/:categorySlug`, `/product/:slug`, `/custom-order`, `/services`, `/cart`, `/checkout`, `/order-confirmation/:orderNumber`, `/track-order`, `/about`, `/makers`, `/wishlist`, `/login`, `/forgot-password`, `/reset-password`, `/register`, `/account`.
   - Administrator — `/login`, `/dashboard`, `/orders`, `/products`, `/categories`, `/variants`, `/pricing`, `/inventory`, `/offers`, `/custom-requests`, `/bookings`, `/makers`, `/banners`, `/seo`, `/coupons`, `/reviews`, `/customers`, `/reports`, `/users`, `/settings`, `/audit-logs`.
3. Set Referrer-Policy to no-referrer on recovery pages. Preserve recovery links and avoid logging tokens. Test fresh loads, refreshes, API 401/403/503, logout and cross-account isolation. Confirm Secure HttpOnly SameSite=Lax host-only customer cookies and admin bearer forwarding. Admin tokens remain accessible to JavaScript in session or local storage. Require server role checks even when the UI hides a route.

## Combined integration gates

- P3B `62f770f` added PostgreSQL startup checks, shutdown and origin safeguards. The API no longer hosts client/dist in production. Confirm that the deployment revision includes these changes and test the one-hop proxy assumption with actual ingress traffic.
- [P5A rehearsal and P5B.1 inspection](P5B1_COMPATIBILITY.md) found a deployment blocker. The hosted staging database lacks all 14 required `bazaar` tables. Preserve all 17 public application tables. Verify the private schema and API readiness before routing either site to Render.
- Developer 2 must verify `server/src/store/postgres.js` and `server/src/store/market.js` with shared `server/src/routes/public.routes.js`. Eliminate SQLite design writes and verify private Storage, authorization and rollback in isolation.
- Coordinate cloud request eligibility and account history in `client/src/context/StoreContext.jsx` and the account UI before enabling submissions. Keep purchases and submissions disabled and all demo, payment, recovery and private upload flags off. Confirm the actual Render hostname, both frontend origins, cache policy and end-to-end sessions before release.
- Local Node 24 builds passed with a synthetic customer origin. Missing hosted customer origin failed as expected. Backend 94/94 and storefront 2/2 passed. Local Edge with mocked API responses and SPA fallback exercised mobile and desktop refresh, protected redirects, cookie and bearer handling, disabled checkout and preview-only requests. No hosted routing or provider verification.

## Earlier platform considerations

Reviewed the official guidance below. No Vercel account changes or deployment.

- [Express on Vercel](https://vercel.com/docs/frameworks/backend/express) supports a single function for Express. Prefer the exported app, exclude local startup listeners and seeding, ensure the production import path never opens SQLite or writes JSON. Preserve /api/v1 before any SPA catch-all. Build and host client/dist and admin/dist as separate static sites with SPA rewrites. Do not bundle server/data, local test fixtures, env files or the backup folder.
- The current target is Express on Render behind the [Vercel rewrites](https://vercel.com/docs/routing/rewrites) above. Express-on-Vercel considerations apply only if the hosting plan changes.
- [Vercel function limits](https://vercel.com/docs/functions/limitations) include a default 4.5 MB request limit. Send large images directly to Storage using restricted signed uploads. Validate paths, MIME, dimensions and size server-side. Use durable shared throttling, no process-local session state, background migrations or dependence on a writable deployment. Review bundle size, region, memory and duration.
- [Supabase connections](https://supabase.com/docs/guides/database/connecting-to-postgres) recommends transaction pooling for serverless workloads using PostgreSQL connections. Prefer existing HTTPS APIs and narrowly authorized transactional functions where possible. Disable prepared statements with transaction pooling. Use direct verified TLS for backups and migrations.
- [Auth redirects](https://supabase.com/docs/guides/auth/redirect-urls) require exact allowlisted HTTPS production paths. Define Site URL and /auth/callback for approved domains and a separate local development list. Validate state, origin, secure cookie scope and recovery flow. Keep customer API same-origin by proxy if possible. Restrict CORS_ORIGIN to approved frontends. No wildcard with credentials.
- Review [plan limits](https://vercel.com/docs/plans/hobby) and [fair use](https://vercel.com/docs/limits/fair-use-guidelines) with the college. Budget for an institution-owned paid team plan, monitoring, backups, usage alerts, retention and support. Hobby eligibility, traffic, institutional procurement and data residency are unconfirmed.

Do not deploy until cloud-only persistence, live integration, permission audits, dependency fixes and reversal of post-cutover writes have been demonstrated.
