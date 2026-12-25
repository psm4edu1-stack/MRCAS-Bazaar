# Phase 3A — Database Security Remediation Plan

## Status

- **Phase:** 3A (planning and proposal only). No migration applied, no Supabase connection, no production data touched.
- **Artifacts:** `supabase/proposals/005_security_remediation.sql` and `..._rollback.sql` are proposals **not executed**.
- **Authority:** addresses the three High findings recorded in `docs/phase2-foundation-hardening.md` before any production data layer is implemented.
- **Companion docs:** `docs/rls-permission-matrix.md`, `docs/database-migration-review.md`, `docs/phase3a-test-results.md`.

---

## 1. Priority 1 — `SECURITY DEFINER` functions

### 1.1 Current security behaviour

| Property | `generate_order_number()` | `decrement_product_stock(uuid,int)` |
|---|---|---|
| Definition | `supabase/migrations/004_functions_triggers.sql` lines 35–55 | same file, lines 58–76 |
| Volatility / ownership | `SECURITY DEFINER`, runs as function owner (`postgres`) | same |
| `search_path` | `SET search_path = public` | same |
| Default EXECUTE | PUBLIC → `anon`, `authenticated`, `service_role`, … | same |
| Input validation | No parameters | **No `qty > 0` check** |
| References | `public.order_counters` is schema-qualified; `to_char`, `now`, `lpad` unqualified | `public.products` qualified; `stock_qty` unqualified |
| exploitable today via anon key | Caller can increment `order_counters`, causing order-number gaps/DoS | Caller can pass negative `qty` and **increase** `stock_qty` on any ready product |

`SET search_path = public` prevents a caller-controlled schema from being searched *before* `public`, but unqualified built-ins and the implicit `$user` entry still leave unnecessary surface. The dominant issue is PUBLIC EXECUTE.

### 1.2 Proposed security behaviour

1. Recreate both functions with `SET search_path = ''` and fully qualified built-ins (`pg_catalog.to_char`, `pg_catalog.now`, `pg_catalog.lpad`) so no caller-writable schema participates in name resolution.
2. `decrement_product_stock` rejects `NULL`, `0` and negative quantities before any write. Valid calls still decrement atomically only when `product_type = 'ready'` and `stock_qty >= p_qty`.
3. `REVOKE ALL ... FROM PUBLIC` and `REVOKE ALL ... FROM anon, authenticated`; `GRANT EXECUTE ... TO service_role` only.
4. `order_counters` table grants revoked from `anon`/`authenticated` (RLS with no policy already denies them; this is defense in depth).
5. `current_admin_role()` and `is_active_admin()` keep their default PUBLIC EXECUTE from migration 002. Proposal 005 does not grant or revoke them because PUBLIC already provides the required effective permission for RLS policy evaluation; adding an explicit grant would be redundant ACL churn.

### 1.3 Privilege-escalation analysis

| Attack | Before | After |
|---|---|---|
| `anon` calls `generate_order_number()` repeatedly | Counter inflated; order IDs skip | Permission denied (no EXECUTE) |
| `anon` calls `decrement_product_stock(id, -100)` | Stock increases by 100 without admin action | Permission denied; and function returns `false` for negative qty even if called |
| `authenticated` non-admin calls stock helper | Same as above | Permission denied |
| Shadowing `lpad`/`to_char` via a writable schema | Possible with `search_path=public` | Not possible with `search_path=''` and qualified built-ins |
| Admin user escalates via direct anon-key write | RLS gaps allowed marketing to write products/categories (see §2) | RLS narrowed; service_role-only for column-scoped actions |

---

## 2. Priority 2 — RLS alignment with Express RBAC

### 2.1 Method

Compared every policy in `002_rls_policies.sql` and `003_storage_buckets.sql` against `PERMISSIONS` in `server/src/config/roles.js` and the `requireRole(...)` guards in `admin.routes.js`. Frontend role gating was **not** considered a security control. Full table-by-table detail is in `docs/rls-permission-matrix.md`.

### 2.2 Findings and disposition

| # | Finding | Severity | Disposition in 005 |
|---|---|---|---|
| F1 | `marketing_admin` has product `FOR ALL` in RLS but only SEO/bestseller (backend-only) in Express | High | RLS product writes narrowed to super_admin + cdft_admin |
| F2 | `marketing_admin` has category `FOR ALL` in RLS but no category permission in Express | High | RLS category writes narrowed to super_admin + cdft_admin |
| F3 | `marketing_admin` can SELECT `orders` and `order_items` via anon key; Express gives only anonymised aggregates | High | Removed from both SELECT policies |
| F4 | `accounts_admin` has `VIEW_COUPON_STATS` in Express but no coupon SELECT policy in RLS | Medium | Added read-only coupon SELECT policy |
| F5 | `accounts_admin` has `VIEW_CUSTOM_ADVANCES` in Express but no read policy beyond super/cdft `FOR ALL` | Medium | Added read-only custom_requests SELECT policy |
| F6 | RLS helper functions are PUBLIC-executable | Accepted | Kept: required by policy evaluation for anon/auth |
| F7 | `blocked_dates` public SELECT `USING (true)` | Accepted | Kept: required by public booking date picker |
| F8 | Storage `custom-references` has no INSERT path | Medium | Out of scope for 3A; needs signed upload URLs before Phase 3B data layer |
| F9 | Storage `site-assets` has no DELETE policy | Low | Out of scope; note only |
| F10 | Guest writes to orders/customers/bookings have no RLS INSERT policy | Accepted | Correct — backend service_role only |
| F11 | `accounts_admin` RLS UPDATE on `orders` allowed changing `order_status`; Express allows payment status only | High | Direct order UPDATE narrowed to super_admin + cdft_admin |
| F12 | `viscom_admin` RLS `FOR ALL` on `banners` allowed changing title/active flags; Express limits to image/alt text | Medium | Direct banner writes narrowed to super_admin + marketing_admin |
| F13 | `viscom_admin` RLS `FOR ALL` on `makers` allowed changing names/consent/status; Express limits to photoUrl | Medium | Direct maker writes narrowed to super_admin + cdft_admin |
| F14 | Public users cannot self-assign admin roles (`admin_users` writes super_admin only) | Positive | Unchanged |

### 2.3 Current vs proposed behaviour summary

| Area | Current | Proposed |
|---|---|---|
| Product/category row writes | super, cdft, marketing | super, cdft |
| Order & order-item visibility | super, cdft, accounts, **marketing** | super, cdft, accounts |
| Direct order UPDATE | super, cdft, accounts | super, cdft |
| Direct banner writes | super, marketing, VisCom | super, marketing |
| Direct maker writes | super, cdft, VisCom | super, cdft |
| Coupon read | super, marketing | super, marketing, accounts |
| Custom request read | super, cdft | super, cdft, accounts |
| Customer data | super, cdft, accounts | unchanged |
| Anonymous writes | none | unchanged |
| Non-admin authenticated access | public reads only | unchanged |
| Service-role | RLS bypass | unchanged (by design) |

### 2.4 Why some differences remain intentional

Express allows VisCom to change only product image/alt-text, banner imagery and maker photo URLs; Marketing to change only SEO fields; Accounts to change only payment/advance status. PostgreSQL RLS cannot express column-level role distinctions within a single `authenticated` role, so making those direct-client writes legal would grant full row writes. The proposal keeps RLS stricter and routes those operations through the backend service_role, where `requireRole(...)` and Zod validation enforce the narrow permission. This is a deliberate "fail closed" design, documented in the matrix.

---

## 3. Migration design summary

- File: `supabase/proposals/005_security_remediation.sql` — proposal, not applied.
- Style: `CREATE OR REPLACE FUNCTION`, `DROP POLICY IF EXISTS` + `CREATE POLICY`, `GRANT`/`REVOKE` only.
- **No** `DROP TABLE`, `TRUNCATE`, `DELETE FROM`, column drops, type changes, or data backfills.
- Wrapped in `BEGIN … COMMIT` so an error rolls back the whole change set.
- Re-runnable after correction: functions use `CREATE OR REPLACE`; every `CREATE POLICY` is preceded by `DROP POLICY IF EXISTS` for the same policy name; grants/revokes are idempotent. No policy body or role set changed in the correction.
- Rollback: `supabase/proposals/005_security_remediation_rollback.sql` restores the pre-005 function bodies, PUBLIC execute for the two hardened functions, order-counter table grants, and the baseline policy definitions. It intentionally restores PUBLIC EXECUTE on the two hardened functions (i.e. the insecure state) — it is a true rollback, not a hardening step. It does not touch the RLS helper functions because proposal 005 leaves their ACL unchanged.
- Detailed review, per-change log and test plan: `docs/database-migration-review.md`.

---

## 4. Verification performed in this phase

- Static proposal verification tests: `server/tests/phase3aProposal.test.js` (13 new tests) plus the existing 15 tests; see `docs/phase3a-test-results.md` (executed locally with Node/Vitest, 28 tests passing).
- **Not executed:** any SQL against Supabase or any other database. No local Postgres/Supabase CLI is installed. Live positive/negative security test SQL is written in `docs/database-migration-review.md` for Phase 3B.

---

## 5. Remaining risks

1. **Live behaviour unverified.** Policy and grant changes must be exercised against a migrated staging database before production.
2. **`service_role` remains an all-powerful key.** If leaked, RLS provides no protection. Keep it server-only; rotate if exposed.
3. **Column-scoped admin actions are backend-only.** A future feature that lets admins write directly with the anon key would bypass the finer rules; it would need a redesigned authorization model (e.g. separate DB roles or RPCs).
4. **Private uploads missing.** `custom-references` needs signed upload URLs before guest reference images can move off the demo store.
5. **`order_counters` grant approximation in rollback.** Supabase default privileges can differ per project; verify the pre-change grant state from `information_schema.role_table_grants` before rollback.
6. **Order ID / status mismatches** between SQL and demo store remain unresolved and belong to the Phase 3B data-layer contract.
7. `PAYMENT_MODE=gateway` and production CORS whitelist remain configuration gaps from Phase 2.

---

## 6. Approval gate

**STOP.** Do not apply `005_security_remediation.sql`, do not connect to Supabase, and do not begin Phase 3B until the migration plan, permission matrix, rollback plan and test plan are approved.
