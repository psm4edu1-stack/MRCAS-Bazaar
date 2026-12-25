# RLS / RBAC Permission Matrix — Current vs Proposed

## Scope and reading notes

- **Current** = `supabase/migrations/001_initial_schema.sql` … `004_functions_triggers.sql` as written in the repository. No migration has been applied in this phase.
- **Proposed** = `supabase/proposals/005_security_remediation.sql` (NOT applied).
- **Express RBAC** = `server/src/config/roles.js` (`PERMISSIONS`) + `requireRole(...)` in `server/src/routes/admin.routes.js`.
- Legend: `S/C/A/M/Acc` = super_admin / cdft_admin / marketing_admin / accounts_admin where relevant; `VisCom` = viscom_admin; `anon` = unauthenticated Supabase key; `auth` = any authenticated user.
- **service_role bypasses RLS entirely.** RLS is therefore a second layer for direct-client queries, not the primary enforcement for the Express API. Frontend role checks are never treated as security.
- RLS policies are OR-combined: if any permissive policy matches, access is allowed. `TO authenticated` narrows a policy so `anon` never matches it.

## 1. Database role surface

| Role | Intended use | RLS behaviour | Notes |
|---|---|---|---|
| `anon` | Public storefront reads, guest submissions through Express | Subject to all RLS policies | Must never receive admin/writes policies |
| `authenticated` | Any Signed-in Supabase user (admin or future customer) | Subject to all RLS policies; `current_admin_role()` returns NULL for non-admins | Admin policies require an `admin_users` row with `is_active = true` |
| `service_role` | Express backend only | **Bypasses RLS** | Key must remain server-side; never shipped to client |
| `postgres` / superuser | Maintenance and migrations | Bypasses RLS | Out of application scope |

## 2. Function privileges

| Function | Security | Current EXECUTE | Proposed EXECUTE | Rationale |
|---|---|---|---|---|
| `public.generate_order_number()` | DEFINER, `search_path=public` | PUBLIC (anon, auth, service_role) | **service_role only**; `search_path=''`; fully qualified objects | Prevents anon/auth counter increment and search_path shadowing |
| `public.decrement_product_stock(uuid,int)` | DEFINER, `search_path=public` | PUBLIC; no qty sign guard | **service_role only**; `search_path=''`; rejects `qty <= 0`/NULL | Prevents anon/auth stock tampering and negative-qty stock inflation |
| `public.current_admin_role()` | DEFINER, `search_path=public` | PUBLIC (default) | PUBLIC (unchanged; no GRANT/REVOKE in proposal 005) | Required by RLS policy evaluation as querying user; migration 002 already left default PUBLIC EXECUTE intact |
| `public.is_active_admin()` | DEFINER, `search_path=public` | PUBLIC (default) | PUBLIC (unchanged; no GRANT/REVOKE in proposal 005) | Same reason as above |
| `public.set_updated_at()` | INVOKER trigger function | Trigger-only | Unchanged | No EXECUTE surface needed by clients |

## 3. Table-level privileges and RLS

### 3.1 Public catalogue (read-heavy)

| Table | Operation | Current RLS allow | Proposed RLS allow | Express equivalent |
|---|---|---|---|---|
| `categories` | SELECT | anon/auth active rows or active admin | **unchanged** | Public `/storefront`, `/products` |
| `categories` | INSERT/UPDATE/DELETE | super, cdft, **marketing** | **super, cdft** | `MANAGE_CATEGORIES` = super, cdft |
| `products` | SELECT | anon/auth active rows or active admin | **unchanged** | Public PDP/listing |
| `products` | INSERT/UPDATE/DELETE | super, cdft, **marketing** | **super, cdft** | Core create/edit/pricing/inventory = super, cdft; SEO = super + marketing **via backend only**; media = super + VisCom **via backend only** |
| `product_media` | SELECT | active product media or active admin | **unchanged** | Public PDP |
| `product_media` | INSERT/UPDATE/DELETE | super, VisCom | **unchanged** | `MANAGE_MEDIA` = super, VisCom |
| `product_credits` | SELECT | active products + consented makers or admin | **unchanged** | Public maker credits |
| `product_credits` | writes | super, cdft, VisCom | **unchanged** | No direct Express route; set at product creation |
| `makers` | SELECT | consent_given or active admin | **unchanged** | Public makers page |
| `makers` | writes | super, cdft, VisCom | **super, cdft** | `MANAGE_MAKERS` = super, cdft, VisCom; VisCom photoUrl-only edits remain backend service_role-only |
| `banners` | SELECT | active or super/marketing/VisCom | **unchanged** | Public home |
| `banners` | writes | super, marketing, VisCom | **super, marketing** | `MANAGE_BANNERS` = super, marketing, VisCom; VisCom image/alt-only edits remain backend service_role-only |
| `reviews` | SELECT | approved or super/marketing | **unchanged** | Public reviews |
| `reviews` | writes | super, marketing | **unchanged** | `MODERATE_REVIEWS` = super, marketing |
| `blocked_dates` | SELECT | everyone (`USING true`) | **unchanged** (needed for date picker) | Public booking form |
| `blocked_dates` | writes | super, cdft | **unchanged** | `MANAGE_BLOCKED_DATES` = super, cdft |

### 3.2 Sensitive transactional data

| Table | Operation | Current RLS allow | Proposed RLS allow | Express equivalent |
|---|---|---|---|---|
| `orders` | SELECT | super, cdft, Acc, **marketing** | **super, cdft, Acc** | `VIEW_ORDERS` = super, cdft, Acc; marketing gets anonymised stats only |
| `orders` | UPDATE | super, cdft, Acc | **super, cdft** | Direct writes limited to fulfilment roles; Accounts payment updates remain backend service_role-only |
| `orders` | INSERT/DELETE | none (service_role only) | **unchanged** | Guest checkout via backend service_role |
| `order_items` | SELECT | super, cdft, Acc, **marketing** | **super, cdft, Acc** | Order detail in admin |
| `order_items` | writes | none (service_role only) | **unchanged** | Order creation via backend |
| `customers` | SELECT | super, cdft, Acc | **unchanged** | `/admin/customers`; marketing path returns anonymised stats, no rows |
| `customers` | writes | none (service_role only) | **unchanged** | Guest records created by backend |
| `custom_requests` | writes | super, cdft | **unchanged** | `MANAGE_CUSTOM_REQUESTS` = super, cdft |
| `custom_requests` | SELECT | super, cdft (via FOR ALL) | **super, cdft, Acc (read-only policy added)** | `VIEW_CUSTOM_ADVANCES` = super, cdft, Acc |
| `service_bookings` | all | super, cdft | **unchanged** | `MANAGE_BOOKINGS` = super, cdft |
| `coupons` | writes | super, marketing | **unchanged** | `MANAGE_COUPONS` = super, marketing |
| `coupons` | SELECT | super, marketing | **super, marketing, Acc (read-only policy added)** | `VIEW_COUPON_STATS` = super, marketing, Acc |
| `audit_logs` | SELECT | super, Acc | **unchanged** | `VIEW_AUDIT_LOGS` = super, Acc |
| `audit_logs` | writes | none (service_role only) | **unchanged** | Backend appends only |
| `admin_users` | SELECT | own row or super | **unchanged** | `/admin/users` super only; `/auth/me` self |
| `admin_users` | INSERT/UPDATE/DELETE | super only | **unchanged** | `MANAGE_USERS` = super only; bootstrap script uses service_role |
| `order_counters` | all | no policies; RLS on | **no policies; table grants revoked from anon/auth** | Internal counter, service_role + function only |

### 3.3 Storage

| Bucket | Operation | Current policy | Proposed | Note |
|---|---|---|---|---|
| `product-media` | SELECT | public | unchanged | Public product imagery |
| `product-media` | INSERT/DELETE | super, VisCom | unchanged | Backend/authorized admin only |
| `site-assets` | SELECT | public | unchanged | Public site imagery |
| `site-assets` | INSERT | super, VisCom, marketing, cdft | unchanged | No DELETE policy — gap to review later |
| `custom-references` | SELECT | super, cdft | unchanged | Private; signed URLs required |
| `custom-references` | INSERT | **none** | unchanged (out of scope) | Guest upload path still missing — Phase 3B+ item |

## 4. Explicit anonymous / authenticated / service-role expectations

| Actor | Expected after proposal 005 |
|---|---|
| `anon` | Can SELECT active categories/products/product_media/consented makers/credits/approved reviews/active banners/blocked_dates. Cannot read orders, customers, admin_users, audit_logs, order_counters, custom_requests, coupons, service_bookings. Cannot execute either SECURITY DEFINER helper function. Cannot write any table. |
| `authenticated` (non-admin) | Same public reads as anon. All admin policies evaluate `current_admin_role()` → NULL, so no admin access. No function execution for the two privileged helpers. |
| `authenticated` (marketing_admin) | No product/category row writes via anon key; no order/order-item visibility. SEO, offers, banners, coupons and review moderation happen through the Express service_role path only. Can read coupons; cannot write them via direct client. |
| `authenticated` (accounts_admin) | Can read orders, order items, customers, coupons, custom requests, audit logs. Cannot write any order column directly; payment status updates happen through backend only. |
| `authenticated` (cdft_admin) | Can write products/categories/makers/bookings/custom requests/blocked dates and fulfilment status. No revenue visibility beyond backend-provided aggregates. |
| `authenticated` (VisCom) | Can write product_media directly; maker photoUrl and banner image/alt-text edits happen through backend only. |
| `service_role` | Full API access; RLS bypassed by design. Only holder is the Express backend. Granted EXECUTE on both hardened functions. |

## 5. Consistency decisions

1. **RLS is intentionally stricter than Express for column-scoped writes.** PostgreSQL row policies cannot distinguish "marketing may update only `seo_title`" from "cdft may update `price`". Those paths therefore remain service_role-only, with Express enforcing the role check. This is stricter, not contradictory.
2. **Public read policies are unchanged** so the storefront and booking date picker keep working.
3. **No customer-facing INSERT policies are added.** Guest checkout remains a backend workflow.
4. **Frontend role checks are never relied upon** for any of the above.
