# Phase 2 — Foundation Hardening (Implementation Record)

## Status
- **Approved scope:** foundation hardening only. Implemented on `main` without touching the five pre-existing uncommitted frontend files, without dependency installs/upgrades, without Git-destructive operations, and without modifying any Supabase migration.
- **Precondition completed:** authoritative PDF requirements were extracted into `docs/reference-requirements.md` before code changes.
- **Out of scope (still):** Supabase data-layer migration, payment gateway, customer accounts/order tracking, UI feature work, deployment.

## What changed

### 1. Environment / mode configuration — `server/src/config/env.js`
- Added `ALLOW_DEMO_MODE` (`true`/`false`, optional).
- Derived `isProduction`, `allowDemo`, `dataMode`, `authMode` explicitly.
- **Demo is impossible in production:** `allowDemo = !isProduction && ALLOW_DEMO_MODE !== 'false'`.
- **Production fail-fast:** with `NODE_ENV=production`, missing/placeholder Supabase credentials cause immediate exit with an explicit message. Demo store/auth cannot be the production fallback.
- Added a startup warning when only Supabase Auth is configured while catalog/order persistence still uses the demo store, so the partial Supabase state is not mistaken for production readiness.

### 2. Demo auth removal from production path
- `server/src/utils/demoToken.js`: `signDemoToken()` throws and `verifyDemoToken()` returns `null` unless `env.allowDemo`.
- `server/src/middleware/authenticate.js`: after the Supabase branch, demo token verification is only reachable when `env.allowDemo`; otherwise returns `503` with "Supabase Auth is required".
- `server/src/routes/auth.routes.js`: `/demo-accounts` returns `404` unless demo is allowed; `/login` demo fallback returns `503` otherwise; `/forgot-password` demo-specific copy is gated; `/me`, `/mode`, `/logout` report the derived modes.
- `server/src/routes/admin.routes.js`: `POST /demo-reset` is gated on `env.allowDemo` as well as Supabase configuration.

### 3. Supabase-first configuration / JWT verification
- `supabasePublic.auth.getUser(token)` remains the verification path (server-side network validation of the Supabase Auth JWT), followed by an `admin_users` lookup requiring `is_active = true`.
- Mode precedence is now explicit: Supabase first when fully configured; demo only in development/test and only when allowed.
- `health`, `storefront`, `products`, order responses, and admin overview now report `env.dataMode` / `env.authMode` / `env.allowDemo` instead of recomputing mode inline.
- **Known limit (not fixed here):** Supabase Auth does not yet imply Supabase data. Catalog, orders, custom requests, bookings, and users still read/write the JSON demo store. Documented as a risk below.

### 4. RBAC consistency
- `server/src/config/roles.js` unchanged: five roles map to the wireframe's departments (CS = `super_admin`, CDFT, VisCom, BBA DM = `marketing_admin`, Accounts).
- Added `server/tests/foundation.test.js` asserting every permission references a known role and `ROLE_META` covers exactly the role catalog.
- No role was broadened. All existing `requireRole(...)` guards remain in place and run before validation middleware.

### 5. API validation review — `server/src/routes/admin.schemas.js` (new)
Centralised Zod schemas applied to every state-changing admin endpoint:

| Area | Endpoints | Validation added |
|---|---|---|
| Products | `PATCH /products/:id`, `/stock`, `/pricing`, `/media`, `/seo`, `POST /products` (existing) | non-negative finite price/stock, enum type/status, bounded text, image alt text required |
| Categories | `POST/PATCH /categories` | name length, bounded text, subcategory array |
| Offers | `POST/PATCH /offers` | title, discount type/value, bounded fields |
| Orders | `PATCH /orders/:id/fulfilment`, `/payment` | strict status enums (replaces ad-hoc string checks) |
| Custom/bookings | `PATCH /custom-requests/:id`, `/bookings/:id`, `/services/:id/price`, `POST /blocked-dates` | status enums, date format, non-negative amounts |
| Content | `POST/PATCH /makers`, `/banners`, `/coupons`, `PATCH /reviews/:id` | required names, enums, boolean flags, positive coupon value |
| Governance | `POST/PATCH /users`, `PATCH /settings` | email format, min password, role must be in the role catalog, non-negative delivery fee |

Unknown fields are stripped by `validate()` rather than trusted. Read endpoints are unchanged.

### 6. Server-side pricing / stock / coupon strategy — `server/src/routes/public.routes.js`
- Introduced one `resolveCoupon()` helper shared by `POST /coupons/validate` and `POST /orders`.
- Coupon checks now include active flag, `validFrom`/`validUntil` window, `maxUses`, min order amount, and server-computed discount. Invalid coupons are rejected at order creation instead of being silently ignored.
- Order creation now rejects a ready-made item when `qty > stockQty` before decrementing stock.
- Prices still come only from the server-side catalog; client-supplied `total` / `unitPrice` are stripped by the existing Zod schema and never written to an order.

## Tests
- `npm test` (Vitest): **4 files, 15 tests, all passing**.
  - `tests/health.test.js` — health/security headers/404.
  - `tests/rbac.test.js` — unauthenticated/unauthorized guards.
  - `tests/integration.test.js` — 5-role RBAC, cross-portal sync, plus new checks for server-side pricing, stock guard, invalid coupon, invalid admin payloads (400), and demo-mode metadata.
  - `tests/foundation.test.js` — new: environment guards, demo token tamper/mode checks, role/permission consistency.
- Manual subprocess checks: `NODE_ENV=production` without Supabase exits with code 1 and a clear message; `ALLOW_DEMO_MODE=false` disables demo.

## Migration / RLS review (review only — no migration files changed)
Reviewed `supabase/migrations/001_initial_schema.sql`, `002_rls_policies.sql`, `003_storage_buckets.sql`, `004_functions_triggers.sql`, and `supabase/seed/001_categories.sql`.

Findings requiring a separate approved migration plan:

1. **High — `SECURITY DEFINER` functions are executable by PUBLIC by default.** `generate_order_number()` and `decrement_product_stock()` have no `REVOKE EXECUTE ... FROM PUBLIC` / service-role grant in migration 004. An anon-key client could increment order counters or call the stock helper with a negative quantity. Recommended fix: revoke PUBLIC execute and grant only `service_role`, and add `p_qty > 0` guard.
2. **High — RLS is looser than Express RBAC on products/categories/orders.** RLS `FOR ALL` on `products` and `categories` includes `marketing_admin`; RLS `SELECT` on `orders`/`order_items` includes `marketing_admin`. Express restricts marketing to SEO/banners/coupons/reviews and anonymised customer stats only. Because the API uses `service_role`, this is currently defense-in-depth only, but a direct anon-key query would bypass the stricter app rules. Recommended fix in a reviewed migration: align RLS role sets with `PERMISSIONS` and split product SEO columns into a narrower policy.
3. **Medium — no direct-client write path for guest records.** RLS intentionally has no INSERT policies for `orders`, `order_items`, `customers`, `custom_requests`, or `service_bookings`; guest workflows work only through the service-role API. Preserve this; do not add anon INSERT policies.
4. **Medium — private reference uploads have no upload path.** `custom-references` is correctly private with SELECT limited to super_admin/cdft_admin, but there is no INSERT policy and no signed-upload endpoint. The demo currently accepts base64 in `referenceImageData`. A Supabase data phase must add server-issued signed upload URLs (never a public INSERT policy).
5. **Low — model/string mismatches to resolve during data migration:** wireframe order ID `M-BYYM-M0001` vs implemented `MB-YYMM-0001`; order statuses snake_case in SQL vs title case in demo store; `product_type` includes `service` in SQL but the Express create schema allows only `ready|custom` with services as separate records.
6. **Low — config:** `CORS_ORIGIN` has localhost defaults; production must set an explicit whitelist. `PAYMENT_MODE=gateway` is accepted by config but no gateway implementation exists.
7. **Positive:** RLS is enabled on all data tables; `admin_users` writes are super-admin-only; makers follow consent/archive rules; reviews require approval; audit logs are service-role-write-only.

## Security findings addressed in this phase
- Known demo auth secret could no longer mint sessions in production (demo token helpers are environment-gated).
- Demo account/password listing and demo reset are no longer reachable outside allowed demo environments.
- Demo fallback can no longer silently become the production auth/data mode.
- Admin state changes now validate input types/enums instead of relying on ad-hoc checks.
- Coupon abuse via client-supplied subtotal/usage bypass and overselling ready stock are blocked at order creation.

## Residual risks / do-not-do list
- **No production deployment.** Supabase Auth is partial; data layer is still demo JSON.
- No migrations were applied or edited; the findings above need an approved migration plan first.
- No real payment operations; Phase 1 remains UPI QR + manual admin verification.
- Official logo/icon assets remain unconfirmed; placeholders preserved.
- Existing uncommitted frontend files were not touched.
- No dependencies installed/upgraded and no Git history altered.

## Next gate
Stop here for review/approval. Phase 3 (only if approved) should begin with an approved migration/RLS plan and Supabase data-layer implementation, then UI/workflow features from `docs/reference-requirements.md`.
