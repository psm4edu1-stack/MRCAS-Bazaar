# Phase 3A — Test Results

## Status

- **Phase:** 3A — database security remediation plan only.
- **Database access:** none. No `psql`, Supabase CLI, migration execution, or network/database connection was used.
- **Application/data changes:** none. No production database data, frontend code, dependencies, or Git history were modified.
- **Final result:** `npm test` — **5 test files, 28 tests, all passing**.

## Environment

| Item | Value |
|---|---|
| Command | `npm test` |
| Working directory | `C:\Users\ELCOT\Desktop\MRCAS DEMO\server` |
| Runner | Vitest v3.2.7 |
| Final run duration | 2.30 s |
| Files read by the new static tests | `supabase/proposals/005_security_remediation.sql`, `supabase/proposals/005_security_remediation_rollback.sql`, `supabase/migrations/004_functions_triggers.sql` (read-only baseline comparison), `server/src/config/roles.js` |

Final output:

```text
✓ tests/phase3aProposal.test.js (13 tests)
✓ tests/foundation.test.js      ( 3 tests)
✓ tests/rbac.test.js            ( 4 tests)
✓ tests/health.test.js          ( 2 tests)
✓ tests/integration.test.js     ( 6 tests)

Test Files  5 passed (5)
Tests       28 passed (28)
```

## Test inventory

| File | Tests | Purpose |
|---|---:|---|
| `server/tests/phase3aProposal.test.js` | 13 | New static verification of the proposal and rollback SQL, including policy-name idempotency; no database required |
| `server/tests/foundation.test.js` | 3 | Phase 2 environment, demo-token and role-catalog guards |
| `server/tests/rbac.test.js` | 4 | Express authentication/authorization guards |
| `server/tests/health.test.js` | 2 | Health endpoint and security headers |
| `server/tests/integration.test.js` | 6 | RBAC, cross-portal sync, server-side pricing/stock/coupon, admin validation, demo metadata |

## Phase 3A static tests — detail

| # | Test | Verifies | Result |
|---:|---|---|---|
| 1 | Marks both SQL files as unapplied proposals | Proposal and rollback headers state `DO NOT APPLY` / `NOT EXECUTED` | Pass |
| 2 | Wraps changes in one transaction and performs no destructive data operations | `BEGIN`/`COMMIT`; no `DROP TABLE`, `TRUNCATE`, `DELETE FROM`, `DROP COLUMN`, or `ALTER COLUMN … TYPE` | Pass |
| 3 | Hardens both `SECURITY DEFINER` functions and restricts `EXECUTE` to `service_role` | Both functions remain `DEFINER`; `SET search_path = ''`; `REVOKE PUBLIC`; revoke `anon`/`authenticated`; grant `service_role` | Pass |
| 4 | Validates quantity and uses fully qualified built-ins | `p_product_id`/`p_qty` NULL and `qty <= 0` guards; `pg_catalog.to_char`, `pg_catalog.now`, `pg_catalog.lpad`; no unqualified built-in calls | Pass |
| 5 | Does not change RLS helper-function ACLs | No `GRANT`/`REVOKE` for `current_admin_role()` / `is_active_admin()` in proposal or rollback; default PUBLIC EXECUTE from migration 002 remains, so RLS evaluation still works | Pass |
| 6 | Removes client table grants from the internal order counter | `REVOKE ALL` from `anon`/`authenticated`; `GRANT ALL` to `service_role` on `order_counters` | Pass |
| 7 | Drops every replaced policy before recreating it | All seven replaced policy names have matching `DROP POLICY IF EXISTS` + `CREATE POLICY`; each new policy is `TO authenticated` | Pass |
| 8 | Aligns product and category writes with Express RBAC | Proposed role sets equal `PERMISSIONS.MANAGE_CATEGORIES` and `PERMISSIONS.CREATE_PRODUCT`; no `marketing_admin` | Pass |
| 9 | Aligns order visibility and direct order updates with Express RBAC | Order/order-item readers equal `VIEW_ORDERS`; direct UPDATE equals `UPDATE_ORDER_FULFILMENT`; no `marketing_admin` reads, no `accounts_admin` direct writes | Pass |
| 10 | Narrows VisCom direct writes and adds Accounts read-only policies | No `viscom_admin` in direct banner/maker policies; coupon/custom-request policies are `FOR SELECT` with no `WITH CHECK` | Pass |
| 11 | Documents intentional backend-only column-scoped Express permissions | Express still allows VisCom/Marketing/Accounts narrowly scoped actions through service_role; proposal explains why RLS stays stricter | Pass |
| 12 | Provides a symmetric rollback of functions, grants and policies | Rollback restores `search_path = public`, original bodies, exact migration 004 ACL (`service_role` grant removed, `PUBLIC EXECUTE` restored, owner privileges untouched), counter grants and baseline role sets | Pass |
| 13 | Is idempotent for policy names in both proposal and rollback | All nine proposal policy names and seven rollback baseline names have exact-name `DROP POLICY IF EXISTS`; every `CREATE POLICY` in both files has a preceding exact-name drop | Pass |

## Requirement coverage

| Phase 3A requirement | Static evidence | Live evidence |
|---|---|---|
| Revoke unnecessary PUBLIC execution privileges | Tests 3, 5 | Deferred to Phase 3B live `has_function_privilege()` checks N1–N3, N15 |
| Grant execution only to explicitly authorized roles | Tests 3, 6 | Deferred N1–N3 |
| Validate quantity greater than zero | Test 4 | Deferred N4–N6 |
| Prevent unauthorized stock modification | Tests 3, 4, 6 | Deferred N1, N2, N4–N6 |
| Review search_path security | Tests 3, 4, 12 | Deferred N7 |
| Prevent privilege escalation | Tests 7–11 | Deferred N8–N14 |
| Review all RLS policies and align with Express RBAC | Tests 7–11 | Deferred P3–P7, N10–N14 |
| Do not rely on frontend role restrictions | Tests 8–11 compare SQL policy roles to server `PERMISSIONS` | Deferred live anon/authenticated role tests |
| Preserve data; avoid destructive operations | Test 2; manual review log in `docs/database-migration-review.md` | Confirm row counts before/after apply in Phase 3B |
| Include rollback considerations | Test 12; `005_security_remediation_rollback.sql` | Deferred staging rollback rehearsal |
| Document every policy/grant change | `docs/database-migration-review.md` change log C1–C18 | Cross-check `pg_policies` after apply |
| Include positive and negative security tests | Documented in `docs/database-migration-review.md` §7 (P1–P7, N1–N17) | **Not executed** — approval required |
| Policy-name idempotency | Test 13; exact-name drops verified in both SQL files | Deferred second execution on staging |

## Live tests not executed

The following remain **planned only** and must be run on a migrated staging database after approval:

- Positive tests P1–P7 in `docs/database-migration-review.md` §7.
- Negative tests N1–N17 in the same section.
- Pre/post row-count comparison for every affected table.
- `pg_proc.proconfig` and `pg_proc.proacl` inspection for both hardened functions.
- `pg_policies` comparison against the current-behaviour baseline.
- Staging rollback rehearsal using `supabase/proposals/005_security_remediation_rollback.sql`.

Reason not executed: Phase 3A strictly forbids applying migrations or touching Supabase data, and no local PostgreSQL/Supabase CLI is available. In particular, static test 12 compares rollback ACL statements against migration 004; it does not prove live `pg_proc.proacl` restoration.

## Authoring note

During test authoring, two assertions were corrected before the final run: GRANT/REVOKE statements were initially scoped to function bodies instead of the full SQL file, and the unqualified-built-in regex also matched `pg_catalog.*` calls. No SQL proposal was changed to satisfy a test; only the tests were corrected.

## Idempotency correction note

A subsequent review found that replacement policies were created without first dropping their new policy names. Correction: exact-name `DROP POLICY IF EXISTS` statements were added for all nine proposal policy names and for all seven baseline names recreated by the rollback. No policy body, grant, revocation, role set, migration 001–004, frontend file, or dependency was changed. Static test 13 verifies the corrected condition; no SQL was executed.

## Rollback ACL correction note

A final review found that rollback restored `PUBLIC EXECUTE` without removing the explicit `service_role EXECUTE` grants added by proposal 005. Correction: the rollback now runs `REVOKE EXECUTE ... FROM service_role` for both hardened functions before `GRANT EXECUTE ... TO PUBLIC`. Static test 12 verifies that migration 004 has no explicit ACL statements for these functions, that the rollback contains exactly those two revokes and two grants, and that no `ALTER FUNCTION ... OWNER TO` statement exists. Owner privileges are therefore left implicit, matching the migration 004 baseline; live `pg_proc.proacl` verification remains a Phase 3B task.

## Conclusion

The proposal and rollback are internally consistent with the Express RBAC catalog, contain no destructive data operations, and are statically idempotent for policy creation. This is static evidence only. **Live database security behaviour remains unverified** until an approved staging application and execution of P1–P7 / N1–N17.
