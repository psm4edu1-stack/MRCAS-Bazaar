# Database Migration Review — Proposal 005 (Not Applied)

## 1. Review scope

| Item | Value |
|---|---|
| Proposal file | `supabase/proposals/005_security_remediation.sql` |
| Rollback file | `supabase/proposals/005_security_remediation_rollback.sql` |
| Base schema | `supabase/migrations/001_initial_schema.sql` … `004_functions_triggers.sql`, `003_storage_buckets.sql`, `supabase/seed/001_categories.sql` |
| Status | **Proposal only — not executed against any database** |
| Data impact | None. No rows inserted, updated or deleted; no tables/columns dropped; no type changes |
| Transaction | Single `BEGIN … COMMIT`; any statement failure rolls back the whole set |
| Re-runnability | Functions use `CREATE OR REPLACE`; every `CREATE POLICY` is now preceded by `DROP POLICY IF EXISTS` for the **same policy name**; grants/revokes are idempotent. A second execution no longer fails on existing policies |

## 2. Current security behaviour (baseline)

1. `generate_order_number()` and `decrement_product_stock()` are `SECURITY DEFINER` with `SET search_path = public` and default `EXECUTE` granted to `PUBLIC`.
2. `decrement_product_stock()` accepts zero/negative `qty`; negative values increase stock.
3. RLS `FOR ALL` on `products` and `categories` includes `marketing_admin`.
4. RLS `SELECT` on `orders` and `order_items` includes `marketing_admin`.
5. RLS `UPDATE` on `orders` includes `accounts_admin` (can change any column, including fulfilment status).
6. RLS `FOR ALL` on `banners` and `makers` includes `viscom_admin` (can change fields Express restricts).
7. `accounts_admin` has Express `VIEW_COUPON_STATS` and `VIEW_CUSTOM_ADVANCES`, but no matching RLS SELECT policies.
8. `order_counters` has RLS enabled with no policies; default table grants still exist for `anon`/`authenticated`.
9. Public read policies, storage policies, `admin_users` policies, audit-log policies and guest-write prohibitions are correct and are left unchanged.

## 3. Proposed security behaviour

See `docs/phase3a-security-remediation.md` §1–2 and `docs/rls-permission-matrix.md` for the full role-by-role mapping. In short: the two privileged functions become service-role-only with an empty search_path and a quantity guard; row-level writes/reads that exceed Express RBAC are narrowed; read permissions missing from RLS are added as SELECT-only policies.

## 4. Change log — every grant, revocation and policy change

### 4.1 Functions

| # | Object | Action | Before | After |
|---|---|---|---|---|
| C1 | `public.generate_order_number()` | `CREATE OR REPLACE` | DEFINER, `search_path=public`, unqualified built-ins | DEFINER, `search_path=''`, `pg_catalog.*` qualified; body otherwise unchanged |
| C2 | `public.generate_order_number()` | `REVOKE ALL … FROM PUBLIC`, `FROM anon, authenticated` | PUBLIC EXECUTE | no anon/auth EXECUTE |
| C3 | `public.generate_order_number()` | `GRANT EXECUTE … TO service_role` | implicit via PUBLIC | explicit only |
| C4 | `public.decrement_product_stock(uuid,int)` | `CREATE OR REPLACE` | DEFINER, `search_path=public`, no qty guard | DEFINER, `search_path=''`, returns `false` when `qty IS NULL OR qty <= 0` |
| C5 | `public.decrement_product_stock(uuid,int)` | `REVOKE ALL … FROM PUBLIC`, `FROM anon, authenticated` | PUBLIC EXECUTE | no anon/auth EXECUTE |
| C6 | `public.decrement_product_stock(uuid,int)` | `GRANT EXECUTE … TO service_role` | implicit via PUBLIC | explicit only |
| C7 | `public.current_admin_role()`, `public.is_active_admin()` | No action (no `GRANT`/`REVOKE`) | Default PUBLIC EXECUTE (from migration 002) | unchanged; no unnecessary ACL change because PUBLIC already provides the required effective permission for RLS policy evaluation |

**Rollback ACL correction:** migration 004 created `generate_order_number()` and `decrement_product_stock(UUID, INTEGER)` without any explicit `GRANT`/`REVOKE`; their original ACL was the PostgreSQL default `PUBLIC=EXECUTE` plus implicit owner privileges. Proposal 005 adds an explicit `service_role=EXECUTE` entry. Restoring only `PUBLIC EXECUTE` would leave both entries. The rollback therefore now runs `REVOKE EXECUTE ... FROM service_role` for both functions before `GRANT EXECUTE ... TO PUBLIC`. No owner privilege is revoked, granted, or reassigned. Because proposal 005 revokes `PUBLIC` before revoking `anon`/`authenticated`, no negative ACL entries for those roles are expected; live `pg_proc.proacl` verification is still required in Phase 3B.

### 4.2 Table privileges

| # | Object | Action | Before | After |
|---|---|---|---|---|
| C8 | `public.order_counters` | `REVOKE ALL … FROM anon, authenticated` | Supabase default grants | no client table grants |
| C9 | `public.order_counters` | `GRANT ALL … TO service_role` | default grant | explicit |

No other table-level grant is changed. RLS remains the primary control for the remaining tables.

### 4.3 RLS policies

| # | Table | Dropped policy | New policy | Effective change |
|---|---|---|---|---|
| C10 | `categories` | `Authorized admins manage categories` | `Super Admin and CDFT manage categories` (`ALL`, `TO authenticated`) | marketing_admin removed; anon explicitly excluded |
| C11 | `products` | `Authorized admins manage products` | `Super Admin and CDFT manage products` (`ALL`, `TO authenticated`) | marketing_admin removed; anon excluded |
| C12 | `orders` | `Authorized admins access orders` | same name (`SELECT`, `TO authenticated`) | marketing_admin removed from SELECT |
| C13 | `order_items` | `Authorized admins read order items` | same name (`SELECT`, `TO authenticated`) | marketing_admin removed from SELECT |
| C14 | `orders` | `Authorized admins update orders` | `Super Admin and CDFT update orders` (`UPDATE`, `TO authenticated`) | accounts_admin removed from direct writes |
| C15 | `banners` | `Marketing and Super Admin manage banners` | `Super Admin and Marketing manage banners` (`ALL`, `TO authenticated`) | viscom_admin removed from direct writes |
| C16 | `makers` | `Authorized admins manage makers` | `Super Admin and CDFT manage makers` (`ALL`, `TO authenticated`) | viscom_admin removed from direct writes |
| C17 | `coupons` | — | `Accounts can read coupons` (`SELECT`, `TO authenticated`) | accounts_admin gains read only |
| C18 | `custom_requests` | — | `Accounts can read custom requests` (`SELECT`, `TO authenticated`) | accounts_admin gains read only |

Unchanged and reviewed: all public SELECT policies; `product_media`, `product_credits`, `reviews`, `coupons` writes; `service_bookings`, `blocked_dates`, `custom_requests` writes; `customers`, `audit_logs`, `admin_users` policies; all storage policies.

**Idempotency correction:** each of the nine new policy names (`Super Admin and CDFT manage categories`, `Super Admin and CDFT manage products`, `Authorized admins access orders`, `Authorized admins read order items`, `Super Admin and CDFT update orders`, `Super Admin and Marketing manage banners`, `Super Admin and CDFT manage makers`, `Accounts can read coupons`, `Accounts can read custom requests`) is now dropped with `DROP POLICY IF EXISTS` immediately before its `CREATE POLICY`. For renamed policies, both the old baseline name and the new name are dropped; for same-name replacements, the single exact-name drop covers both roles. No policy body, role set, grant or revocation was changed by this correction.

## 5. Data-preservation argument

- Every policy change is a metadata change in `pg_policy`; no row visibility rule is backed by a data migration.
- `CREATE OR REPLACE FUNCTION` does not touch table data.
- `GRANT`/`REVOKE` change ACLs only.
- The `order_counters` grant removal cannot lose counter values; the hardened function still increments the same table.
- No `DROP TABLE`, `DROP COLUMN`, `ALTER COLUMN TYPE`, `TRUNCATE`, `DELETE`, or `UPDATE` of application rows appears in the proposal. A static test asserts this.

## 6. Rollback plan

1. File: `supabase/proposals/005_security_remediation_rollback.sql` (also NOT applied).
2. Run only after an approved rollback decision, inside a maintenance window, using a superuser/service-role connection.
3. Restores both original function bodies and `search_path = public`; removes the explicit `service_role` EXECUTE grants introduced by proposal 005, then re-grants PUBLIC EXECUTE on the two hardened functions. This restores the pre-005 ACL from migration 004 (`PUBLIC=EXECUTE`, owner implicit) and restores the insecure state by design.
4. Restores `order_counters` grants to anon/authenticated/service_role. Verify the project's actual pre-change grants first with `information_schema.role_table_grants` — Supabase default privileges can vary.
5. Drops all nine post-005 policies on the affected tables and recreates the seven baseline policies with their original role sets. Every baseline `CREATE POLICY` is also preceded by `DROP POLICY IF EXISTS` for that same baseline name, so a second rollback does not fail.
6. Drops the two added SELECT-only policies (`Accounts can read coupons`, `Accounts can read custom requests`) without recreating them.
7. No row restoration is needed. If a hardened function was called between apply and rollback, counter/stock side effects are legitimate business data and are **not** reversed.
8. Post-rollback check: compare `pg_policies`, `has_function_privilege()` and `pg_proc.proacl` output for the objects this script touches against the baseline in §2. For the two hardened functions, expected `proacl` is the migration 004 default `PUBLIC=EXECUTE` (`{=X/<owner>}`) with implicit owner privileges and no `service_role` entry. Because proposal 005 intentionally makes no ACL change to `current_admin_role()` / `is_active_admin()`, rollback does not and should not rewrite them.

## 7. Security tests (to execute in Phase 3B, after approval)

Run on a migrated **staging** database with seeded admin users. Replace `<uuid>` placeholders with real IDs. All tests are read-only except T2/T7, which must use a disposable product/row and be rolled back.

### Positive tests

| ID | Test | SQL | Expected |
|---|---|---|---|
| P1 | service_role can call order-number function | `SELECT public.generate_order_number();` as `service_role` | returns `MB-YYMM-0001`-format text |
| P2 | service_role can decrement valid qty | `SELECT public.decrement_product_stock('<ready-product-uuid>', 1);` | `true`; `stock_qty` decreased by exactly 1 |
| P3 | valid cdft_admin can write products via RLS | `SET ROLE authenticated` + JWT sub = cdft admin; `UPDATE public.products SET name = name WHERE id = '<uuid>';` | 1 row affected |
| P4 | accounts_admin can read orders via RLS | same with accounts admin; `SELECT count(*) FROM public.orders;` | > 0 |
| P5 | accounts_admin can read coupons/custom requests | `SELECT count(*) FROM public.coupons, public.custom_requests;` | > 0 |
| P6 | anon can read public storefront data | `SET ROLE anon; SELECT count(*) FROM public.products WHERE status='active';` | active products visible |
| P7 | marketing_admin can read own SEO scope via backend API | Express test with marketing token: `PATCH /admin/products/:id/seo` | 200 |

### Negative tests

| ID | Test | SQL / call | Expected |
|---|---|---|---|
| N1 | anon cannot execute order-number function | `SELECT has_function_privilege('anon','public.generate_order_number()','EXECUTE');` | `false` |
| N2 | authenticated cannot execute stock function | `SELECT has_function_privilege('authenticated','public.decrement_product_stock(uuid,integer)','EXECUTE');` | `false` |
| N3 | service_role can execute both | `has_function_privilege('service_role', …)` for both | `true` |
| N4 | negative qty rejected | `SELECT public.decrement_product_stock('<uuid>', -1);` as service_role | `false`; stock unchanged |
| N5 | zero / NULL qty rejected | `... (…, 0)`, `... (NULL, 1)` | `false`, `false` |
| N6 | oversell rejected | `... ('<uuid>', 999999)` | `false`; stock unchanged |
| N7 | hardened search_path | `SELECT proconfig FROM pg_proc WHERE oid = 'public.generate_order_number()'::regprocedure;` | contains `search_path=''` |
| N8 | anon cannot read order_counters | `SET ROLE anon; SELECT * FROM public.order_counters;` | permission denied |
| N9 | anon cannot read orders/customers/admin_users/audit_logs | `SET ROLE anon; SELECT count(*) FROM …;` each | 0 rows or permission denied; never admin rows |
| N10 | non-admin authenticated sees no admin data | JWT sub of a user with no `admin_users` row; `SELECT count(*) FROM public.orders;` | 0 |
| N11 | marketing_admin cannot write products/categories | JWT sub = marketing admin; `UPDATE public.products SET price=1 …`, `UPDATE public.categories SET name='x' …` | 0 rows affected / RLS denial |
| N12 | marketing_admin cannot read orders/order_items | same JWT; `SELECT count(*) FROM public.orders;` | 0 |
| N13 | accounts_admin cannot write orders directly | JWT sub = accounts admin; `UPDATE public.orders SET order_status='delivered' …` | 0 rows affected / RLS denial |
| N14 | viscom_admin cannot change maker/banner core fields directly | JWT sub = VisCom; `UPDATE public.makers SET consent_given=true …`, `UPDATE public.banners SET is_active=false …` | 0 rows affected |
| N15 | no PUBLIC EXECUTE remains | `SELECT has_function_privilege('public', …)` check plus `pg_proc.proacl` review | no `=X/...` PUBLIC entry for the two functions |
| N16 | no destructive DDL in proposal | static repository test (see `docs/phase3a-test-results.md`) | passes |
| N17 | policy creation idempotency | static repository test: every `CREATE POLICY` in both SQL files has a preceding `DROP POLICY IF EXISTS` for the same policy name | passes |

Note: in Supabase, `auth.uid()` reads JWT claims. Use `SET LOCAL request.jwt.claim.sub = '<uuid>'` (or the project's `auth.jwt()` mechanism) before each `SET ROLE authenticated` test, and `RESET ROLE` afterwards.

## 8. Review checklist

- [x] No production data modified, no Supabase connection made
- [x] No frontend code changed
- [x] No data-layer implementation started
- [x] Rollback file present and symmetric with the proposal
- [x] Every policy change documented with before/after role sets
- [x] Every grant/revocation documented
- [x] Positive and negative tests specified
- [x] Static verification tests executed (see `docs/phase3a-test-results.md`)
- [x] Policy-name idempotency corrected and statically verified in both proposal and rollback
- [x] Rollback function ACL statically verified against the migration 004 baseline
- [ ] Staging application and live SQL tests — **awaits approval**

## 9. Remaining risks

See `docs/phase3a-security-remediation.md` §5. Chief among them: the live database behaviour is unverified, `service_role` remains an all-powerful key, and private custom-reference uploads still have no sanctioned path.
