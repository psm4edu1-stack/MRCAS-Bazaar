# Stage 9A verification · 27 December 2026

**Local rehearsal passed. Actual migration is blocked.** No application persistence switch, managed write, email, checkout, migration or deployment occurred. The demo project and UI were left unchanged.

## Evidence

Private root `server/data/stage9/<SNAPSHOT_TIMESTAMP>`. The 267-file pre-change source archive includes environment configuration, lockfiles and uncommitted work. It excludes Git internals, dependencies, old backup folders, build outputs and disposable QA directories. SQLite uses separate online backups. All four SQLite copies passed integrity, relationship, in-memory restore and dump comparison. A second source and primary SQLite restoration succeeded under `<RESTORED_DIR>`. The local manifest uses SHA-256. The private path is Git ignored and protected with a current-user ACL. Encryption and off-device recovery have not been independently verified.

API export `<CLOUD_EXPORT_DIR>` contains 17 application tables read twice, limited metadata for two Auth identities, public auth settings, bucket metadata and 28 independently downloaded and re-read objects. Separate api-schema.json covers 17 REST definitions. The first incomplete Storage attempt must not be used. REST reads were separate requests, not one consistent PostgreSQL snapshot. A native database dump, managed Auth/configuration recovery, live indexes, RLS, triggers and a cloud restore are outstanding.

[Database audit](database-audit.md) covers the architecture, local schema and public table inventory. No shopper email collision against the two exported Auth identities. No verified customer mapping yet. Nine active and eight archived product records, three categories, 173 active units, 22 media links including 14 originals. The five catalogue tables matched the Stage 8 snapshot. The cloud contains one admin record and one audit row, zero public customer, order, order item, custom request and service booking rows. No inventory change. The styling rows are Mehendi, Nail Art, Hair-do and Saree Pre-pleating. None had approved starting prices. Do not invent hours or durations.

## Reconciliation before adding synthetic fixtures

| Source → isolated PostgreSQL | Source | Target | Delta | Result |
|---|---:|---:|---:|---|
| shoppers → members | 1 | 1 | 0 | Simulated verified UUID |
| shopper_profiles → profiles | 0 | 0 | 0 | Match |
| cart_lines → lines | 0 | 0 | 0 | Match |
| wishes → wishes | 0 | 0 | 0 | Match |
| styling → styling | 4 | 4 | 0 | Match |
| appointments → appointments | 1 | 1 | 0 | Match |
| unavailable_dates → unavailable_dates | 0 | 0 | 0 | Match |
| design_requests → design_requests | 0 | 0 | 0 | Match |
| sessions | 1 | 0 | −1 | Never transfer tokens |
| applied | 1 | 0 | −1 | Local bootstrap history only |

A PostgreSQL 18 loopback cluster used restricted local data, simulated identities, a minimal product and administrator schema and simulated auth.uid(). No real credentials were transferred. The importer reconciled transformed fields in SQL and Python including service links, ownership, reference, date, time, notes and status. It ran twice without duplication. Additional fixtures exercised nonempty carts, profiles, wishlists and bookings. The first initdb password input method was incompatible with Windows and was replaced by a short-lived private file. The first race hit a deadlock. After taking the service row lock before confirmation, concurrent overlapping requests produced one confirmation and one exclusion rejection. Schema rollback and an injected transaction abort followed by restart passed. Neither the hosted Supabase environment nor the final reviewed-map packaging branch was rehearsed.

## Tests

- Original backend 73/73, frontend 2/2. Final backend 76/76 including three new tests. Total 78/78. Both React production builds succeeded.
- Edge showed nine products at widths 1440/1024/768/390/320 with 3/3/2/2/1 columns and no horizontal overflow. Extended local checks covered category/sidebar sync, search, price, sorting, details, gallery controls, simulated swipe, registration, wishlist transfer, cart reload, overstock rejection, booking, profile persistence and sign-out.
- Admin Edge fixture returned 200 for login, overview, products and bookings. Live administrator mutations were not attempted. SQL tests covered synthetic role restrictions, foreign keys, stock, wishlist transfer and simultaneous booking status changes. The Auth recovery helper used mocks only.
- The no-flag dry run is offline. The rehearsal tests are separate from the 78 automated JS tests.

## Decision

Complete a managed sandbox recovery and policy matrix, resolve advisories, establish verified claims, finish repository integration and reversal of later writes, then obtain separate authorization before any connected migration. See [operator plan](migration-plan.md), [rollback](rollback-guide.md), [security](security-verification.md) and [Vercel readiness](vercel-readiness.md). Never use this rehearsal as approval for Stage 9B.
