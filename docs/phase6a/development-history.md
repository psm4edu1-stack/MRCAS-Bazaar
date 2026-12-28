# Phase 6 integration • 28 December 2026

Continued college-feedback after 1c6901d with all 14 modified files and 15 untracked entries retained. No production operations.

| Finding | Change and evidence |
|---|---|
| Windows denied Vitest worker forks. Two earlier integration tests exceeded five seconds. Combining --dir tests with a root-relative include discovered zero files. | Use two threads, a 30-second test timeout and one Vitest include for tests/**/*.test.js. Final npm test passed 89/89 in 21 files. |
| Checkout queried absent option arrays. | Added inventory sizes and colours. Invalid option rolls back stock and valid variants pass checkout. |
| Restricted backend lacked RLS policies for reset and photo metadata. | Added runtime.sql for the dedicated server role. Native exercise verified access and denied inventory deletion. Ownership remains enforced by Express. |
| Admin and storefront scheduling still used SQLite in cloud mode. | Routed requests, appointments, services and date controls through PostgreSQL. Tested anonymous denial, staff updates and shopper isolation with PGlite and synthetic admin auth. |
| Missing production guard settings permitted writes. Browser guard only recognized Supabase secrets. | Default both production guards to disabled operations. Reject private integration variable names in Vite. Preview and browser guard tests pass. |
| Windows held a temporary PostgreSQL control pipe open. | Stopped the synthetic cluster and removed its files. Ignored inherited start streams. Final node tests/native-postgres.mjs passed on PostgreSQL 18.4 with SCRAM loopback, all five scripts, restricted role, ownership, overlapping bookings and concurrent last-unit checkout. Cluster removed. |

Storefront Node tests passed 2/2. The automated suites simulate provider traffic. No real Razorpay checkout, hosted Storage permissions, managed database TLS or browser session proxy verified.

## Resend verification and team handoff

The isolated recovery check explicitly loaded three mail settings from the ignored MVP file. Resend accepted exactly one authorized message (HTTP 200). Delivery lookup returned HTTP 401, so inbox delivery remains unconfirmed. The test consumed the link, rejected reuse, revoked both sessions and verified the new password. The automated recovery tests also checked expiration. No additional mail was sent during handoff.

Pre-commit rerun passed 89 server tests in 21 files and both storefront tests. See the [Supabase handover](../SUPABASE_HANDOVER.md) for sandbox setup, schema order, private bucket checks and migration gates.

The private bazaar schema requires a fresh target. Migration 008 has incompatible identity assumptions. Preserve legacy shopper IDs, salt and hash, normalize email, convert JSON to JSONB, expire sessions, keep unlinked bookings outside shopper views and reconcile catalogue IDs, options, stock and prices. Rehearse synthetic import and restore before any approved cutover. Remaining gates include inventory synchronization, private backup handling, managed grants, provider tests and restricted test-only payment and email modes. See [configuration](configuration.md).
